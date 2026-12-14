import { computeProductKey } from '../lib/replenishment';
import { demoRows, type DemoChange } from '../shared/demo';
import { jobDisplayName } from '../lib/jobDisplayName';
import { create } from 'zustand';
import {
  DEFAULT_SETTINGS,
  DEFAULT_CUSTOM_COLORS,
  type CustomColor,
  type DbSnapshot,
  type GcodeJob,
  type Language,
  type Material,
  type ProductOrder,
  type ProductReplenishOverride,
  type Result,
  type Roll,
  type RollStatus,
  type Settings,
  type ShoppingItem,
  type UsageEntry,
} from '../shared/types';
import { api } from '../lib/api';
import { installLanguagePack, t, type TranslationKey } from '../lib/i18n';
import { generatedValue } from '../shared/i18nCatalog';
import { buildSeed } from '../lib/seed';
import { nowIso, pctRemaining, stockLevel, uid, fmtG, todayIso, normHex, MATERIAL_DEFAULTS, getMaterialLabel } from '../lib/roll';
import { getSlotMappingKey, matchSlotToRoll } from '../lib/colorMath';

export type View = 'shelf' | 'stats' | 'replenish' | 'shopping' | 'inbox' | 'tools' | 'settings' | 'opportunities';
export type ToolTab = 'quote' | 'batch' | 'math' | 'slice';

export interface ToolDraftMaterial {
  name: string;
  rollId?: string;
  grams: number;
  costPerGram?: number;
  spoolPrice?: number;
  spoolWeightGrams?: number;
  colorHex?: string;
  materialName?: string;
}

export interface ToolDraft {
  id: string;
  tab: ToolTab;
  source: 'inbox' | 'roll' | 'batch' | 'drop';
  job?: GcodeJob;
  jobs?: GcodeJob[];
  batchJobs?: GcodeJob[];
  filePaths?: string[];
  rollId?: string;
  jobName?: string;
  printTimeSeconds?: number;
  materials?: ToolDraftMaterial[];
}

export type SortKey = 'name' | 'remaining' | 'price' | 'date';
export type LevelFilter = 'all' | 'low' | 'ok';

export interface Filters {
  materials: Material[];
  brands: string[];
  statuses: RollStatus[];
  lowOnly: boolean;
}

export interface Toast {
  id: string;
  kind: 'success' | 'error' | 'info' | 'warn';
  title: string;
  body?: string;
  action?: { label: string; run: () => void };
  duration?: number;
}

interface State {
  loaded: boolean;
  loadError: string | null;
  rolls: Roll[];
  usage: UsageEntry[];
  shopping: ShoppingItem[];
  orders: ProductOrder[];
  gcodeJobs: GcodeJob[];
  settings: Settings;

  view: View;
  toolsTab: ToolTab;
  sliceSelection: import('../shared/slicing').SliceSelection | null;
  toolDraft: ToolDraft | null;
  selectedId: string | null;
  editor: { mode: 'new' } | { mode: 'edit'; id: string } | { mode: 'clone'; id: string } | null;
  query: string;
  filters: Filters;
  sort: { key: SortKey; dir: 'asc' | 'desc' };
  toasts: Toast[];
  searchFocusTick: number;

  // Interfaz
  setView(v: View): void;
  setToolsTab(tab: ToolTab): void;
  setSliceSelection(selection: import('../shared/slicing').SliceSelection): void;
  setToolDraft(draft: ToolDraft | null): void;
  openToolsWithDraft(draft: Omit<ToolDraft, 'id'>): void;
  clearToolDraft(): void;
  select(id: string | null): void;
  openEditor(e: State['editor']): void;
  setQuery(q: string): void;
  setFilters(f: Partial<Filters>): void;
  resetFilters(): void;
  setSort(key: SortKey): void;
  focusSearch(): void;
  toast(t: Omit<Toast, 'id'>): void;
  dismiss(id: string): void;

  // datos
  load(): Promise<void>;
  saveRoll(r: Roll): Promise<boolean>;
  logUse(id: string, grams: number, note?: string): Promise<void>;
  undoUse(entryId: string): Promise<void>;
  markEmpty(id: string): Promise<void>;
  setStatus(id: string, status: RollStatus): Promise<void>;
  moveRoll(id: string, location: string): Promise<void>;
  duplicate(id: string): Promise<string | null>;
  deleteRoll(id: string): Promise<void>;
  setSetting<K extends keyof Settings>(k: K, v: Settings[K]): Promise<void>;
  clearSeed(): Promise<void>;
  loadSeed(): Promise<void>;
  replaceAll(d: Omit<DbSnapshot, 'settings'>): Promise<boolean>;
  mergeRolls(rolls: Roll[], usage: UsageEntry[]): Promise<boolean>;
  upsertShopping(s: ShoppingItem): Promise<void>;
  deleteShopping(id: string): Promise<void>;
  convertShoppingToRoll(item: ShoppingItem): Promise<string | null>;
  upsertOrder(order: ProductOrder): Promise<void>;
  deleteOrder(id: string): Promise<void>;
  markOrderReceived(order: ProductOrder): Promise<void>;
  addCustomColor(color: { name: string; hex: string }): Promise<void>;
  deleteCustomColor(id: string): Promise<void>;
  resetCustomColors(): Promise<void>;
  upsertGcodeJob(job: GcodeJob): Promise<void>;
  upsertGcodeJobs(jobs: GcodeJob[]): Promise<void>;
  deleteGcodeJob(id: string): Promise<void>;
  applyGcodeJob(jobId: string, printedPercent?: number): Promise<void>;
  markJobPrinted(jobId: string, filamentRollOverrides?: Record<number, string>): Promise<void>;
  markJobsPrinted(jobIds: string[]): Promise<void>;
  markJobFailed(jobId: string, percent: number, customGrams?: Record<number, number>): Promise<void>;
  discardJob(jobId: string): Promise<void>;
  discardJobs(jobIds: string[]): Promise<void>;
  updateJobFilamentRoll(jobId: string, slotIndex: number, rollId: string): Promise<void>;
  updateJobFilamentColor(jobId: string, slotIndex: number, colorHex: string): Promise<void>;
  updateJobFilamentGrams(jobId: string, slotIndex: number, grams: number): Promise<void>;
  setProductOverride(productKey: string, override: Partial<ProductReplenishOverride>): Promise<void>;
}

const EMPTY_FILTERS: Filters = { materials: [], brands: [], statuses: [], lowOnly: false };

const USE_QUIP_KEYS: readonly TranslationKey[] = [
  'useQuip1',
  'useQuip2',
  'useQuip3',
  'useQuip4',
  'useQuip5',
  'useQuip6',
];
const quip = (lang: Language) => t(USE_QUIP_KEYS[Math.floor(Math.random() * USE_QUIP_KEYS.length)], lang);

/** Ejecuta una llamada al backend; si falla, revierte el estado y avisa. */
function identifyProduct(roll: Roll, rolls: Roll[]): string {
  if (roll.productId) return roll.productId;
  const key = computeProductKey(roll.brand, roll.material, roll.colorName);
  const matches = new Set(rolls.filter(x => x.productId &&
    computeProductKey(x.brand, x.material, x.colorName) === key).map(x => x.productId!));
  return matches.size === 1 ? [...matches][0] : uid();
}

async function changeExamples(change: DemoChange): Promise<boolean> {
  const store = useStore.getState();
  const lang = store.settings.language || 'es';
  try {
    const result = await api.db.changeDemo(change);
    if (!result.ok) throw new Error(result.error);
    const { rolls, usage, gcodeJobs } = result.data;
    useStore.setState(s => ({
      rolls, usage, gcodeJobs,
      settings: { ...s.settings, seeded: true },
      selectedId: rolls.some(r => r.id === s.selectedId) ? s.selectedId : null,
    }));
    return true;
  } catch (error) {
    const key = change.action === 'clear' ? 'errActClearSeed' : 'errActLoadSeed';
    store.toast({ kind: 'error', title: t('errCannotAction', lang, { action: t(key, lang) }), body: String(error) });
    return false;
  }
}

async function persist(
  call: Promise<Result<unknown>>,
  rollback: () => void,
  toast: State['toast'],
  lang: Language,
  actionKey: TranslationKey = 'errActSaveChange',
): Promise<boolean> {
  try {
    const r = await call;
    if (r.ok) return true;
    rollback();
    toast({ kind: 'error', title: t('errCannotAction', lang, { action: t(actionKey, lang) }), body: r.error });
  } catch (e) {
    rollback();
    toast({ kind: 'error', title: t('errCannotAction', lang, { action: t(actionKey, lang) }), body: (e as Error).message });
  }
  return false;
}

export const useStore = create<State>((set, get) => ({
  loaded: false,
  loadError: null,
  rolls: [],
  usage: [],
  shopping: [],
  orders: [],
  gcodeJobs: [],
  settings: DEFAULT_SETTINGS,

  view: 'shelf',
  toolsTab: 'quote',
  sliceSelection: null,
  setSliceSelection: (sliceSelection) => set({ sliceSelection }),
  toolDraft: null,
  selectedId: null,
  editor: null,
  query: '',
  filters: EMPTY_FILTERS,
  sort: { key: 'remaining', dir: 'desc' },
  toasts: [],
  searchFocusTick: 0,

  setView: (view) => set({ view, selectedId: null }),
  setToolsTab: (toolsTab) => set({ toolsTab }),
  setToolDraft: (toolDraft) => set({ toolDraft }),
  openToolsWithDraft: (draft) =>
    set({
      view: 'tools',
      selectedId: null,
      toolsTab: draft.tab,
      toolDraft: { ...draft, id: uid() },
    }),
  clearToolDraft: () => set({ toolDraft: null }),
  select: (selectedId) => set({ selectedId }),
  openEditor: (editor) => set({ editor }),
  setQuery: (query) => set({ query }),
  setFilters: (f) => set((s) => ({ filters: { ...s.filters, ...f } })),
  resetFilters: () => set({ filters: EMPTY_FILTERS, query: '' }),
  setSort: (key) =>
    set((s) => ({
      sort: s.sort.key === key ? { key, dir: s.sort.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' ? 'asc' : 'desc' },
    })),
  focusSearch: () => set((s) => ({ view: 'shelf', searchFocusTick: s.searchFocusTick + 1 })),
  toast: (t) => {
    const id = uid();
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }));
    setTimeout(() => get().dismiss(id), t.duration ?? (t.action ? 6500 : 3800));
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  // ------------------------------------------------------------------ carga
  async load() {
    try {
      const r = await api.db.load();
      if (!r.ok) throw new Error(r.error);
      if (r.data.languagePack) {
        installLanguagePack(r.data.languagePack);
      }
      const settings = { ...DEFAULT_SETTINGS, ...r.data.settings };
      set({
        rolls: r.data.rolls,
        usage: r.data.usage,
        shopping: r.data.shopping,
        orders: r.data.orders || [],
        gcodeJobs: r.data.gcodeJobs || [],
        settings,
        loaded: true,
        loadError: null,
      });
      if (!settings.seeded && r.data.rolls.length === 0) {
        await changeExamples({ action: 'auto', rows: buildSeed() });
      }
    } catch (e) {
      set({ loaded: true, loadError: (e as Error).message });
    }
  },

  async loadSeed() {
    await changeExamples({ action: 'add', rows: buildSeed() });
  },

  async clearSeed() {
    const rows = demoRows(get());
    const lang = get().settings.language || 'es';
    if (await changeExamples({ action: 'clear' })) {
      get().toast({
        kind: 'success',
        title: t('toastSeedClearedTitle', lang),
        body: t('toastSeedClearedBody', lang),
        action: {
          label: t('commonUndo', lang),
          run: () => { void changeExamples({ action: 'undo', rows }); },
        },
      });
    }
  },

  // ----------------------------------------------------------------- rollos
  async saveRoll(roll) {
    const lang: Language = get().settings.language || 'es';
    const prev = get().rolls;
    const r = { ...roll, updatedAt: nowIso() };
    r.productId = identifyProduct(r, prev);
    if (r.remainingWeight <= 0 && r.status !== 'empty') r.status = 'empty';
    const exists = prev.some((x) => x.id === r.id);
    set({ rolls: exists ? prev.map((x) => (x.id === r.id ? r : x)) : [...prev, r] });
    return persist(api.db.upsertRoll(r), () => set({ rolls: prev }), get().toast, lang, 'errActSaveRoll');
  },

  async logUse(id, grams, note = '') {
    const s = get();
    const lang: Language = s.settings.language || 'es';
    const roll = s.rolls.find((r) => r.id === id);
    if (!roll || !(grams > 0)) return;
    const used = Math.min(grams, roll.remainingWeight);
    const before = stockLevel(roll, s.settings);
    const remainingWeight = Math.max(0, +(roll.remainingWeight - used).toFixed(1));
    const updated: Roll = {
      ...roll,
      remainingWeight,
      status: remainingWeight <= 0 ? 'empty' : roll.status === 'sealed' ? 'in_use' : roll.status,
      updatedAt: nowIso(),
    };
    const entry: UsageEntry = { id: uid(), rollId: id, grams: used, at: nowIso(), note };
    const prevRolls = s.rolls;
    const prevUsage = s.usage;
    set({ rolls: prevRolls.map((r) => (r.id === id ? updated : r)), usage: [...prevUsage, entry] });
    const ok = await persist(
      api.db.logUsage(entry, updated),
      () => set({ rolls: prevRolls, usage: prevUsage }),
      get().toast,
      lang,
      'errActLogUse',
    );
    if (!ok) return;
    const after = stockLevel(updated, s.settings);
    const undo = { label: t('commonUndo', lang), run: () => get().undoUse(entry.id) };
    if (after === 'empty') {
      get().toast({
        kind: 'warn',
        title: t('toastSpoolEmptyTitle', lang, { color: roll.colorName }),
        body: t('toastSpoolEmptyBody', lang),
        action: undo,
      });
    } else if (after !== before && (after === 'low' || after === 'critical')) {
      get().toast({
        kind: 'warn',
        title:
          after === 'critical'
            ? t('toastSpoolCriticalTitle', lang, { color: roll.colorName })
            : t('toastSpoolLowTitle', lang, { color: roll.colorName }),
        body: t('toastSpoolLowBody', lang, {
          grams: fmtG(remainingWeight, lang),
          pct: Math.round(pctRemaining(updated)),
        }),
        action: undo,
      });
    } else {
      get().toast({
        kind: 'success',
        title: t('toastUsedGramsTitle', lang, { grams: fmtG(used, lang), color: roll.colorName }),
        body: quip(lang),
        action: undo,
      });
    }
  },

  async undoUse(entryId) {
    const s = get();
    const lang: Language = s.settings.language || 'es';
    const entry = s.usage.find((u) => u.id === entryId);
    if (!entry) return;
    const roll = s.rolls.find((r) => r.id === entry.rollId);
    if (!roll) return;
    const updated: Roll = {
      ...roll,
      remainingWeight: Math.min(roll.initialWeight, +(roll.remainingWeight + entry.grams).toFixed(1)),
      status: roll.status === 'empty' ? 'in_use' : roll.status,
      updatedAt: nowIso(),
    };
    const prevR = s.rolls;
    const prevU = s.usage;
    set({ rolls: prevR.map((r) => (r.id === roll.id ? updated : r)), usage: prevU.filter((u) => u.id !== entryId) });
    await persist(api.db.deleteUsage(entryId, updated), () => set({ rolls: prevR, usage: prevU }), get().toast, lang, 'errActUndo');
  },

  async markEmpty(id) {
    const s = get();
    const lang: Language = s.settings.language || 'es';
    const roll = s.rolls.find((r) => r.id === id);
    if (!roll) return;
    if (roll.remainingWeight > 0) {
      await get().logUse(id, roll.remainingWeight, generatedValue('noteMarkedFinished', lang));
    } else {
      await get().saveRoll({ ...roll, status: 'empty' });
    }
  },

  async setStatus(id, status) {
    const roll = get().rolls.find((r) => r.id === id);
    if (roll) await get().saveRoll({ ...roll, status });
  },

  async moveRoll(id, location) {
    const s = get();
    const lang: Language = s.settings.language || 'es';
    const roll = s.rolls.find((r) => r.id === id);
    if (!roll) return;
    if (await get().saveRoll({ ...roll, location })) {
      get().toast({
        kind: 'info',
        title: t('toastRollMovedTitle', lang),
        body: t('toastRollMovedBody', lang, {
          color: roll.colorName,
          location: location || t('commonNoLocation', lang),
        }),
      });
    }
  },

  async duplicate(id) {
    const s = get();
    const lang: Language = s.settings.language || 'es';
    const roll = s.rolls.find((r) => r.id === id);
    if (!roll) return null;
    const now = nowIso();
    const copy: Roll = {
      ...roll,
      id: uid(),
      remainingWeight: roll.initialWeight,
      status: 'sealed',
      purchaseDate: todayIso(),
      createdAt: now,
      updatedAt: now,
      seed: undefined,
    };
    if (await get().saveRoll(copy)) {
      get().toast({
        kind: 'success',
        title: t('toastRestockAddedTitle', lang),
        body: t('toastRestockAddedBody', lang, { color: roll.colorName }),
      });
      return copy.id;
    }
    return null;
  },

  async deleteRoll(id) {
    const s = get();
    const lang: Language = s.settings.language || 'es';
    const roll = s.rolls.find((r) => r.id === id);
    if (!roll) return;
    const prevR = s.rolls;
    const prevU = s.usage;
    set({
      rolls: prevR.filter((r) => r.id !== id),
      usage: prevU.filter((u) => u.rollId !== id),
      selectedId: s.selectedId === id ? null : s.selectedId,
    });
    const res = await api.db.deleteRoll(id).catch((e: Error) => ({ ok: false as const, error: e.message }));
    if (!res.ok) {
      set({ rolls: prevR, usage: prevU });
      get().toast({ kind: 'error', title: t('errDeleteRollTitle', lang), body: res.error });
      return;
    }
    const removedUsage = res.data;
    get().toast({
      kind: 'info',
      title: t('toastRollDeletedTitle', lang, { color: roll.colorName }),
      body: t('toastRollDeletedBody', lang),
      action: {
        label: t('commonUndo', lang),
        run: async () => {
          set((st) => ({ rolls: [...st.rolls, roll], usage: [...st.usage, ...removedUsage].sort((a, b) => a.at.localeCompare(b.at)) }));
          const r = await api.db.restoreRoll(roll, removedUsage);
          const currentLang: Language = get().settings.language || 'es';
          if (!r.ok) get().toast({ kind: 'error', title: t('errRestoreRollTitle', currentLang), body: r.error });
        },
      },
    });
  },

  async setSetting(k, v) {
    const prev = get().settings;
    const nextSettings = { ...prev, [k]: v };
    const lang: Language = nextSettings.language || 'es';
    set({ settings: nextSettings });
    await persist(api.db.setSetting(k, v), () => set({ settings: prev }), get().toast, lang, 'errActSaveSetting');
  },

  async replaceAll(d) {
    const prev = get();
    const lang: Language = prev.settings.language || 'es';
    set({
      rolls: d.rolls,
      usage: d.usage,
      shopping: d.shopping,
      orders: d.orders || [],
      gcodeJobs: d.gcodeJobs || [],
      selectedId: null,
    });
    return persist(
      api.db.replaceAll(d),
      () =>
        set({
          rolls: prev.rolls,
          usage: prev.usage,
          shopping: prev.shopping,
          orders: prev.orders,
          gcodeJobs: prev.gcodeJobs,
        }),
      get().toast,
      lang,
      'errActImportData',
    );
  },

  async mergeRolls(rolls, usage) {
    const prev = get();
    const lang: Language = prev.settings.language || 'es';
    const ids = new Set(rolls.map((r) => r.id));
    const uids = new Set(usage.map((u) => u.id));
    const nextR = [...prev.rolls.filter((r) => !ids.has(r.id)), ...rolls];
    const nextU = [...prev.usage.filter((u) => !uids.has(u.id)), ...usage].sort((a, b) => a.at.localeCompare(b.at));
    set({ rolls: nextR, usage: nextU });
    return persist(
      api.db.replaceAll({
        rolls: nextR,
        usage: nextU,
        shopping: prev.shopping,
        orders: prev.orders,
        gcodeJobs: prev.gcodeJobs,
      }),
      () => set({ rolls: prev.rolls, usage: prev.usage }),
      get().toast,
      lang,
      'errActImportData',
    );
  },

  async upsertShopping(item) {
    const s = get();
    const lang: Language = s.settings.language || 'es';
    const prev = s.shopping;
    set({ shopping: [...prev.filter((x) => x.id !== item.id), item] });
    await persist(api.db.upsertShopping(item), () => set({ shopping: prev }), get().toast, lang, 'errActUpdateList');
  },

  async deleteShopping(id) {
    const s = get();
    const lang: Language = s.settings.language || 'es';
    const prev = s.shopping;
    set({ shopping: prev.filter((x) => x.id !== id) });
    await persist(api.db.deleteShopping(id), () => set({ shopping: prev }), get().toast, lang, 'errActUpdateList');
  },

  async upsertOrder(order) {
    const s = get();
    const lang: Language = s.settings.language || 'es';
    const prev = s.orders;
    set({ orders: [...prev.filter((o) => o.id !== order.id), order] });
    await persist(api.db.upsertOrder(order), () => set({ orders: prev }), get().toast, lang, 'errActSaveOrder');
  },

  async deleteOrder(id) {
    const s = get();
    const lang: Language = s.settings.language || 'es';
    const prev = s.orders;
    set({ orders: prev.filter((o) => o.id !== id) });
    await persist(api.db.deleteOrder(id), () => set({ orders: prev }), get().toast, lang, 'errActDeleteOrder');
  },

  async markOrderReceived(order) {
    const lang: Language = get().settings.language || 'es';
    const updatedOrder: ProductOrder = { ...order, received: true };
    if (order.received || get().orders.some(o => o.id === order.id && o.received)) return;

    // Crea automáticamente un nuevo rollo sellado
    const newRoll: Roll = {
      id: uid(),
      brand: order.brand,
      material: order.material,
      finish: 'glossy',
      colorName: order.colorName,
      colorHex: order.colorHex,
      diameter: 1.75,
      productId: order.productId,
      initialWeight: order.spoolWeight || 1000,
      remainingWeight: order.spoolWeight || 1000,
      price: order.unitPrice ?? 0,
      purchaseDate: todayIso(),
      location: generatedValue('defaultShelfLocation', lang),
      nozzleTemp: { min: 200, max: 220 },
      bedTemp: { min: 50, max: 60 },
      notes: generatedValue('noteArrivedFromRestock', lang, { date: order.orderedAt.slice(0, 10) }),
      status: 'sealed',
      createdAt: nowIso(),
      updatedAt: nowIso(),
      deliveryDays: 6,
    };
    newRoll.productId = identifyProduct(newRoll, get().rolls);
    try {
      const result = await api.db.receiveOrder(order.id, newRoll);
      if (!result.ok) throw new Error(result.error);
      if (!result.data) return;
    } catch (error) {
      get().toast({ kind: 'error', title: t('errCannotAction', lang, { action: t('errActSaveOrder', lang) }), body: String(error) });
      return;
    }
    set(s => ({
      orders: s.orders.map(o => o.id === order.id ? updatedOrder : o),
      rolls: [...s.rolls, newRoll],
    }));
    get().toast({
      kind: 'success',
      title: t('toastOrderReceivedTitle', lang),
      body: t('toastOrderReceivedBody', lang, {
        brand: newRoll.brand,
        material: getMaterialLabel(newRoll.material, lang),
        color: newRoll.colorName,
      }),
    });
  },

  async convertShoppingToRoll(item) {
    const lang: Language = get().settings.language || 'es';
    if (item.sourceRollId && get().rolls.some(r => r.id === item.sourceRollId)) {
      const copyId = await get().duplicate(item.sourceRollId);
      if (copyId) await get().deleteShopping(item.id);
      return copyId;
    }
    const temps = (item.material && MATERIAL_DEFAULTS[item.material]) || { nozzle: [200, 220], bed: [50, 60] };
    const newRoll: Roll = {
      id: uid(),
      brand: item.brand || generatedValue('commonGenericBrand', lang),
      material: item.material || 'PLA',
      finish: 'glossy',
      productId: item.productId,
      colorName: item.colorName || item.label || generatedValue('commonFilamentFallback', lang),
      colorHex: item.colorHex ? normHex(item.colorHex) : '#1f2023',
      diameter: 1.75,
      initialWeight: 1000,
      remainingWeight: 1000,
      price: item.estimatedPrice ?? 0,
      purchaseDate: todayIso(),
      location: generatedValue('defaultShelfLocation', lang),
      nozzleTemp: { min: temps.nozzle[0], max: temps.nozzle[1] },
      bedTemp: { min: temps.bed[0], max: temps.bed[1] },
      notes: generatedValue('noteAddedFromShopping', lang),
      status: 'sealed',
      createdAt: nowIso(),
      updatedAt: nowIso(),
      deliveryDays: 6,
    };
    if (!await get().saveRoll(newRoll)) return null;
    await get().deleteShopping(item.id);
    get().toast({
      kind: 'success',
      title: t('toastShoppingConvertedTitle', lang),
      body: t('toastShoppingConvertedBody', lang, {
        brand: newRoll.brand,
        material: getMaterialLabel(newRoll.material, lang),
        color: newRoll.colorName,
      }),
    });
    return newRoll.id;
  },

  async addCustomColor(color) {
    const lang: Language = get().settings.language || 'es';
    const prev = get().settings.customColors || DEFAULT_CUSTOM_COLORS;
    const norm = normHex(color.hex);
    const existing = prev.find((c) => normHex(c.hex).toLowerCase() === norm.toLowerCase());
    if (existing) {
      get().toast({
        kind: 'info',
        title: t('toastColorExistsTitle', lang),
        body: t('toastColorExistsBody', lang, { name: existing.name }),
      });
      return;
    }
    const colorName = color.name.trim() || generatedValue('commonCustomColorName', lang);
    const next = [...prev, { id: uid(), name: colorName, hex: norm }];
    await get().setSetting('customColors', next);
    get().toast({
      kind: 'success',
      title: t('toastColorSavedTitle', lang),
      body: t('toastColorSavedBody', lang, { name: colorName }),
    });
  },

  async deleteCustomColor(id) {
    const lang: Language = get().settings.language || 'es';
    const prev = get().settings.customColors || DEFAULT_CUSTOM_COLORS;
    const next = prev.filter((c) => c.id !== id);
    await get().setSetting('customColors', next);
    get().toast({ kind: 'info', title: t('toastColorDeletedTitle', lang) });
  },

  async resetCustomColors() {
    const lang: Language = get().settings.language || 'es';
    await get().setSetting('customColors', DEFAULT_CUSTOM_COLORS);
    get().toast({ kind: 'success', title: t('toastPaletteResetTitle', lang) });
  },

  async upsertGcodeJob(job) {
    const s = get();
    const lang: Language = s.settings.language || 'es';
    const prev = s.gcodeJobs;
    set({ gcodeJobs: [...prev.filter((j) => j.id !== job.id), job] });
    await persist(api.db.upsertGcodeJob(job), () => set({ gcodeJobs: prev }), get().toast, lang, 'errActSaveJob');
  },

  async upsertGcodeJobs(jobs) {
    if (!jobs.length) return;
    const s = get();
    const lang: Language = s.settings.language || 'es';
    const prev = s.gcodeJobs;
    const byId = new Map<string, GcodeJob>();
    for (const j of prev) byId.set(j.id, j);
    for (const j of jobs) byId.set(j.id, j);
    set({ gcodeJobs: Array.from(byId.values()) });

    for (const job of jobs) {
      const ok = await persist(
        api.db.upsertGcodeJob(job),
        () => set({ gcodeJobs: prev }),
        get().toast,
        lang,
        'errActSaveJobs',
      );
      if (!ok) return;
    }
  },

  async deleteGcodeJob(id) {
    const s = get();
    const lang: Language = s.settings.language || 'es';
    const prev = s.gcodeJobs;
    set({ gcodeJobs: prev.filter((j) => j.id !== id) });
    await persist(api.db.deleteGcodeJob(id), () => set({ gcodeJobs: prev }), get().toast, lang, 'errActDeleteJob');
  },

  async applyGcodeJob(jobId, printedPercent = 100) {
    await get().markJobPrinted(jobId);
  },

  async markJobPrinted(jobId, filamentRollOverrides) {
    const lang: Language = get().settings.language || 'es';
    const job = get().gcodeJobs.find((j) => j.id === jobId);
    if (!job) return;

    const nextRolls = [...get().rolls];
    const newUsageEntries: UsageEntry[] = [];
    const nextMappings = { ...(get().settings.rememberedMappings || {}) };
    let mappingChanged = false;

    for (const fil of job.filaments) {
      const chosenRollId = filamentRollOverrides?.[fil.slotIndex] ?? fil.rollId ?? fil.suggestedRollId;
      if (!chosenRollId) continue;
      const rollIdx = nextRolls.findIndex((r) => r.id === chosenRollId);
      if (rollIdx === -1) continue;

      const roll = nextRolls[rollIdx];
      const gramsToDeduct = Math.round(fil.grams * 10) / 10;
      if (gramsToDeduct <= 0) continue;

      const entryId = uid();
      const entry: UsageEntry = {
        id: entryId,
        rollId: roll.id,
        grams: gramsToDeduct,
        at: nowIso(),
        note: generatedValue('notePrintPrefix', lang, { name: job.jobName || job.filename }),
        origin: 'gcode',
        jobName: job.jobName || job.filename,
      };

      const updatedRemaining = Math.max(0, roll.remainingWeight - gramsToDeduct);
      const updatedRoll: Roll = {
        ...roll,
        remainingWeight: updatedRemaining,
        status: updatedRemaining <= 0 ? 'empty' : roll.status === 'sealed' ? 'in_use' : roll.status,
        updatedAt: nowIso(),
      };

      await api.db.logUsage(entry, updatedRoll);
      nextRolls[rollIdx] = updatedRoll;
      newUsageEntries.push(entry);

      // Recordar mapeo si el usuario lo confirmó
      if (fil.brand || fil.materialName || fil.colorHex) {
        const key = getSlotMappingKey(fil.brand, fil.materialName, fil.colorHex);
        nextMappings[key] = roll.id;
        mappingChanged = true;
      }
    }

    set((s) => ({
      rolls: nextRolls,
      usage: [...s.usage, ...newUsageEntries],
    }));

    if (mappingChanged) {
      await get().setSetting('rememberedMappings', nextMappings);
    }

    const updatedJob: GcodeJob = {
      ...job,
      status: 'printed',
      printedPercent: 100,
    };
    await get().upsertGcodeJob(updatedJob);
    get().toast({
      kind: 'success',
      title: t('toastJobPrintedTitle', lang),
      body: t('toastJobPrintedBody', lang, { name: jobDisplayName(job, lang) || job.filename }),
    });
    api.companion?.closeIfFinished();
  },

  async markJobsPrinted(jobIds) {
    if (!jobIds.length) return;
    const lang: Language = get().settings.language || 'es';
    for (const id of jobIds) {
      await get().markJobPrinted(id);
    }
    get().toast({
      kind: 'success',
      title: t('toastJobsPrintedTitle', lang),
      body: t('toastJobsPrintedBody', lang, { count: jobIds.length }),
    });
  },

  async markJobFailed(jobId, percent, customGrams) {
    const lang: Language = get().settings.language || 'es';
    const job = get().gcodeJobs.find((j) => j.id === jobId);
    if (!job) return;
    const factor = Math.max(0, Math.min(100, percent)) / 100;

    const nextRolls = [...get().rolls];
    const newUsageEntries: UsageEntry[] = [];

    for (const fil of job.filaments) {
      const chosenRollId = fil.rollId ?? fil.suggestedRollId;
      if (!chosenRollId) continue;
      const rollIdx = nextRolls.findIndex((r) => r.id === chosenRollId);
      if (rollIdx === -1) continue;

      const roll = nextRolls[rollIdx];
      const gramsToDeduct = customGrams?.[fil.slotIndex] ?? Math.round(fil.grams * factor * 10) / 10;
      if (gramsToDeduct <= 0) continue;

      const entryId = uid();
      const entry: UsageEntry = {
        id: entryId,
        rollId: roll.id,
        grams: gramsToDeduct,
        at: nowIso(),
        note: generatedValue('noteFailedPrintPrefix', lang, { pct: percent, name: job.jobName || job.filename }),
        origin: 'gcode',
        jobName: job.jobName || job.filename,
      };

      const updatedRemaining = Math.max(0, roll.remainingWeight - gramsToDeduct);
      const updatedRoll: Roll = {
        ...roll,
        remainingWeight: updatedRemaining,
        status: updatedRemaining <= 0 ? 'empty' : roll.status === 'sealed' ? 'in_use' : roll.status,
        updatedAt: nowIso(),
      };

      await api.db.logUsage(entry, updatedRoll);
      nextRolls[rollIdx] = updatedRoll;
      newUsageEntries.push(entry);
    }

    set((s) => ({
      rolls: nextRolls,
      usage: [...s.usage, ...newUsageEntries],
    }));

    const updatedJob: GcodeJob = {
      ...job,
      status: 'failed',
      printedPercent: percent,
    };
    await get().upsertGcodeJob(updatedJob);
    get().toast({
      kind: 'warn',
      title: t('toastJobFailedTitle', lang),
      body: t('toastJobFailedBody', lang, { pct: percent, name: jobDisplayName(job, lang) || job.filename }),
    });
    api.companion?.closeIfFinished();
  },

  async discardJob(jobId) {
    const lang: Language = get().settings.language || 'es';
    const job = get().gcodeJobs.find((j) => j.id === jobId);
    if (!job) return;
    const updatedJob: GcodeJob = { ...job, status: 'discarded' };
    await get().upsertGcodeJob(updatedJob);
    get().toast({
      kind: 'info',
      title: t('toastJobDiscardedTitle', lang),
      body: t('toastJobDiscardedBody', lang, { name: jobDisplayName(job, lang) || job.filename }),
    });
    api.companion?.closeIfFinished();
  },

  async discardJobs(jobIds) {
    const lang: Language = get().settings.language || 'es';
    for (const id of jobIds) {
      const job = get().gcodeJobs.find((j) => j.id === id);
      if (job) {
        await get().upsertGcodeJob({ ...job, status: 'discarded' });
      }
    }
    get().toast({
      kind: 'info',
      title: t('toastJobsDiscardedTitle', lang),
      body: t('toastJobsDiscardedBody', lang, { count: jobIds.length }),
    });
    api.companion?.closeIfFinished();
  },

  async updateJobFilamentRoll(jobId, slotIndex, rollId) {
    const job = get().gcodeJobs.find((j) => j.id === jobId);
    if (!job) return;
    const updatedFilaments = job.filaments.map((f) => (f.slotIndex === slotIndex ? { ...f, rollId } : f));
    const targetSlot = job.filaments.find((f) => f.slotIndex === slotIndex);
    if (targetSlot) {
      const key = getSlotMappingKey(targetSlot.brand, targetSlot.materialName, targetSlot.colorHex);
      const nextMappings = { ...(get().settings.rememberedMappings || {}), [key]: rollId };
      await get().setSetting('rememberedMappings', nextMappings);
    }
    await get().upsertGcodeJob({ ...job, filaments: updatedFilaments });
  },

  async updateJobFilamentColor(jobId, slotIndex, colorHex) {
    const job = get().gcodeJobs.find((j) => j.id === jobId);
    if (!job) return;
    const rolls = get().rolls;
    const mappings = get().settings.rememberedMappings;

    const updatedFilaments = job.filaments.map((f) => {
      if (f.slotIndex !== slotIndex) return f;
      const match = matchSlotToRoll(
        {
          materialName: f.materialName,
          brand: f.brand,
          finish: f.finish,
          colorHex,
          grams: f.grams,
        },
        rolls,
        mappings,
      );
      return {
        ...f,
        colorHex,
        suggestedRollId: match.suggestedRollId,
        rollId: match.suggestedRollId ?? f.rollId,
        confidence: match.confidence,
        insufficientStock: match.insufficientStock,
        missingGrams: match.missingGrams,
      };
    });

    await get().upsertGcodeJob({ ...job, filaments: updatedFilaments });
  },

  async updateJobFilamentGrams(jobId, slotIndex, grams) {
    const job = get().gcodeJobs.find((j) => j.id === jobId);
    if (!job) return;
    const updatedFilaments = job.filaments.map((f) => (f.slotIndex === slotIndex ? { ...f, grams } : f));
    const totalGrams = Math.round(updatedFilaments.reduce((acc, f) => acc + f.grams, 0) * 10) / 10;
    await get().upsertGcodeJob({ ...job, filaments: updatedFilaments, totalGrams });
  },

  async setProductOverride(productKey, override) {
    const prev = get().settings;
    const existing = prev.productOverrides?.[productKey] || {};
    const nextOverrides = {
      ...prev.productOverrides,
      [productKey]: { ...existing, ...override },
    };
    await get().setSetting('productOverrides', nextOverrides);
  },
}));

export const useSelectedRoll = () => useStore((s) => s.rolls.find((r) => r.id === s.selectedId) ?? null);
export const useUnreviewedGcodeCount = () => useStore((s) => s.gcodeJobs.filter((j) => j.status === 'unreviewed').length);
