import { fmtDate } from '../lib/roll';
import { jobDisplayName } from '../lib/jobDisplayName';
import { message, bindLanguage, translate } from '../shared/messages';
import { create } from 'zustand';
import {
  DEFAULT_SETTINGS,
  type DbSnapshot,
  type GcodeJob,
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
import { buildSeed } from '../lib/seed';
import { nowIso, pctRemaining, stockLevel, uid, fmtG, todayIso } from '../lib/roll';
import { getSlotMappingKey, matchSlotToRoll } from '../lib/colorMath';

export type View = 'shelf' | 'stats' | 'replenish' | 'shopping' | 'inbox' | 'tools' | 'settings';
export type ToolTab = 'quote' | 'batch' | 'math';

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
  toolDraft: ToolDraft | null;
  selectedId: string | null;
  editor: { mode: 'new' } | { mode: 'edit'; id: string } | { mode: 'clone'; id: string } | null;
  query: string;
  filters: Filters;
  sort: { key: SortKey; dir: 'asc' | 'desc' };
  toasts: Toast[];
  searchFocusTick: number;

  // ui
  setView(v: View): void;
  setToolsTab(tab: ToolTab): void;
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
  upsertOrder(order: ProductOrder): Promise<void>;
  deleteOrder(id: string): Promise<void>;
  markOrderReceived(order: ProductOrder): Promise<void>;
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

const USE_QUIPS = [
  () => message('common_that_print_turned_out_great'),
  () => message('common_hope_it_stays_stuck_to_the_build'),
  () => message('common_layer_by_layer_as_it_should_be'),
  () => message('common_logged_your_spool_thanks_you'),
  () => message('common_another_gram_turned_into_something_useful'),
  () => message('common_no_spaghetti_hopefully'),
];
const quip = () => USE_QUIPS[Math.floor(Math.random() * USE_QUIPS.length)]();

/** Ejecuta una llamada al backend; si falla, revierte el estado y avisa. */
async function persist(
  call: Promise<Result<unknown>>,
  rollback: () => void,
  toast: State['toast'],
  what = message('index_save_the_change'),
): Promise<boolean> {
  try {
    const r = await call;
    if (r.ok) return true;
    rollback();
    toast({ kind: 'error', title: message('index_could_not', { v1: what }), body: r.error });
  } catch (e) {
    rollback();
    toast({ kind: 'error', title: message('index_could_not', { v1: what }), body: (e as Error).message });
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

  // ------------------------------------------------------------------ load
  async load() {
    try {
      const r = await api.db.load();
      if (!r.ok) throw new Error(r.error);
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
        await get().loadSeed();
      }
    } catch (e) {
      set({ loaded: true, loadError: (e as Error).message });
    }
  },

  async loadSeed() {
    const seed = buildSeed();
    const prev = get();
    const rolls = [...prev.rolls.filter((r) => !r.seed), ...seed.rolls];
    const usage = [...prev.usage.filter((u) => !u.rollId.startsWith('seed-')), ...seed.usage];
    const gcodeJobs = seed.gcodeJobs ? [...prev.gcodeJobs.filter((j) => !j.id.startsWith('seed-')), ...seed.gcodeJobs] : prev.gcodeJobs;
    set({ rolls, usage, gcodeJobs });
    const ok = await persist(
      api.db.replaceAll({ rolls, usage, shopping: prev.shopping, orders: prev.orders, gcodeJobs }),
      () => set({ rolls: prev.rolls, usage: prev.usage, gcodeJobs: prev.gcodeJobs }),
      get().toast,
      message('index_load_sample_data'),
    );
    if (ok) await get().setSetting('seeded', true);
  },

  async clearSeed() {
    const prev = get();
    const rolls = prev.rolls.filter((r) => !r.seed);
    const ids = new Set(rolls.map((r) => r.id));
    const usage = prev.usage.filter((u) => ids.has(u.rollId));
    set({ rolls, usage, selectedId: null });
    const ok = await persist(
      api.db.replaceAll({ rolls, usage, shopping: prev.shopping, orders: prev.orders, gcodeJobs: prev.gcodeJobs }),
      () => set({ rolls: prev.rolls, usage: prev.usage }),
      get().toast,
      message('index_delete_sample_data'),
    );
    if (ok) {
      get().toast({
        kind: 'success',
        title: message('index_sample_data_deleted'),
        body: message('index_shelf_cleared_it_s_your_turn'),
        action: {
          label: message('index_undo'),
          run: () => {
            set({ rolls: prev.rolls, usage: prev.usage });
            api.db.replaceAll({
              rolls: prev.rolls,
              usage: prev.usage,
              shopping: get().shopping,
              orders: get().orders,
              gcodeJobs: get().gcodeJobs,
            });
          },
        },
      });
    }
  },

  // ----------------------------------------------------------------- rolls
  async saveRoll(roll) {
    const prev = get().rolls;
    const r = { ...roll, updatedAt: nowIso() };
    if (r.remainingWeight <= 0 && r.status !== 'empty') r.status = 'empty';
    const exists = prev.some((x) => x.id === r.id);
    set({ rolls: exists ? prev.map((x) => (x.id === r.id ? r : x)) : [...prev, r] });
    return persist(api.db.upsertRoll(r), () => set({ rolls: prev }), get().toast, message('index_save_the_spool'));
  },

  async logUse(id, grams, note = '') {
    const s = get();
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
      message('index_record_usage'),
    );
    if (!ok) return;
    const after = stockLevel(updated, s.settings);
    const undo = { label: message('index_undo'), run: () => get().undoUse(entry.id) };
    if (after === 'empty') {
      get().toast({ kind: 'warn', title: message('index_empty_spool', { v1: roll.colorName }), body: message('index_a_moment_of_silence_add_it_to'), action: undo });
    } else if (after !== before && (after === 'low' || after === 'critical')) {
      get().toast({
        kind: 'warn',
        title: after === 'critical' ? message('index_reaches_critical_stock', { v1: roll.colorName }) : message('index_reaches_reserve_stock', { v1: roll.colorName }),
        body: message('index_remaining_watch_out_for_long_prints', { v1: fmtG(remainingWeight), v2: Math.round(pctRemaining(updated)) }),
        action: undo,
      });
    } else {
      get().toast({ kind: 'success', title: message('common_of', { v1: fmtG(used), v2: roll.colorName }), body: quip(), action: undo });
    }
  },

  async undoUse(entryId) {
    const s = get();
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
    await persist(api.db.deleteUsage(entryId, updated), () => set({ rolls: prevR, usage: prevU }), get().toast, 'deshacer');
  },

  async markEmpty(id) {
    const roll = get().rolls.find((r) => r.id === id);
    if (!roll) return;
    if (roll.remainingWeight > 0) {
      await get().logUse(id, roll.remainingWeight, message('usageFinished'));
    } else {
      await get().saveRoll({ ...roll, status: 'empty' });
    }
  },

  async setStatus(id, status) {
    const roll = get().rolls.find((r) => r.id === id);
    if (roll) await get().saveRoll({ ...roll, status });
  },

  async moveRoll(id, location) {
    const roll = get().rolls.find((r) => r.id === id);
    if (!roll) return;
    if (await get().saveRoll({ ...roll, location })) {
      get().toast({ kind: 'info', title: message('index_location_updated'), body: message('index_is_now_at', { v1: roll.colorName, v2: location || message('common_no_location') }) });
    }
  },

  async duplicate(id) {
    const roll = get().rolls.find((r) => r.id === id);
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
      get().toast({ kind: 'success', title: message('index_reorder_added'), body: message('index_is_back_on_the_shelf_sealed_and', { v1: roll.colorName }) });
      return copy.id;
    }
    return null;
  },

  async deleteRoll(id) {
    const s = get();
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
      get().toast({ kind: 'error', title: message('index_could_not_delete_the_spool'), body: res.error });
      return;
    }
    const removedUsage = res.data;
    get().toast({
      kind: 'info',
      title: message('index_deleted', { v1: roll.colorName }),
      body: message('index_was_that_accidental_you_have_a_few'),
      action: {
        label: message('index_undo'),
        run: async () => {
          set((st) => ({ rolls: [...st.rolls, roll], usage: [...st.usage, ...removedUsage].sort((a, b) => a.at.localeCompare(b.at)) }));
          const r = await api.db.restoreRoll(roll, removedUsage);
          if (!r.ok) get().toast({ kind: 'error', title: message('index_could_not_restore_it'), body: r.error });
        },
      },
    });
  },

  async setSetting(k, v) {
    const prev = get().settings;
    set({ settings: { ...prev, [k]: v } });
    await persist(api.db.setSetting(k, v), () => set({ settings: prev }), get().toast, message('index_save_the_setting'));
  },

  async replaceAll(d) {
    const prev = get();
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
      message('index_import_data'),
    );
  },

  async mergeRolls(rolls, usage) {
    const prev = get();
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
      message('index_import_data'),
    );
  },

  async upsertShopping(item) {
    const prev = get().shopping;
    set({ shopping: [...prev.filter((x) => x.id !== item.id), item] });
    await persist(api.db.upsertShopping(item), () => set({ shopping: prev }), get().toast, message('updateList'));
  },

  async deleteShopping(id) {
    const prev = get().shopping;
    set({ shopping: prev.filter((x) => x.id !== id) });
    await persist(api.db.deleteShopping(id), () => set({ shopping: prev }), get().toast, message('updateList'));
  },

  async upsertOrder(order) {
    const prev = get().orders;
    set({ orders: [...prev.filter((o) => o.id !== order.id), order] });
    await persist(api.db.upsertOrder(order), () => set({ orders: prev }), get().toast, message('index_save_the_order'));
  },

  async deleteOrder(id) {
    const prev = get().orders;
    set({ orders: prev.filter((o) => o.id !== id) });
    await persist(api.db.deleteOrder(id), () => set({ orders: prev }), get().toast, message('index_delete_the_order'));
  },

  async markOrderReceived(order) {
    const updatedOrder: ProductOrder = { ...order, received: true };
    await get().upsertOrder(updatedOrder);

    // Crea automáticamente un nuevo rollo sellado
    const newRoll: Roll = {
      id: uid(),
      brand: order.brand,
      material: order.material,
      finish: 'glossy',
      colorName: order.colorName,
      colorHex: order.colorHex,
      diameter: 1.75,
      initialWeight: 1000,
      remainingWeight: 1000,
      price: 89900,
      purchaseDate: todayIso(),
      location: 'Estante A · 1',
      nozzleTemp: { min: 200, max: 220 },
      bedTemp: { min: 50, max: 60 },
      notes: message('restockReceived', { date: fmtDate(order.orderedAt) }),
      status: 'sealed',
      createdAt: nowIso(),
      updatedAt: nowIso(),
      deliveryDays: 6,
    };
    await get().saveRoll(newRoll);
    get().toast({
      kind: 'success',
      title: message('index_spool_received_and_added_to_inventory'),
      body: message('index_created_as_a_sealed_spool', { v1: newRoll.brand, v2: newRoll.material, v3: newRoll.colorName }),
    });
  },

  async upsertGcodeJob(job) {
    const prev = get().gcodeJobs;
    set({ gcodeJobs: [...prev.filter((j) => j.id !== job.id), job] });
    await persist(api.db.upsertGcodeJob(job), () => set({ gcodeJobs: prev }), get().toast, message('index_save_the_job'));
  },

  async upsertGcodeJobs(jobs) {
    if (!jobs.length) return;
    const prev = get().gcodeJobs;
    const byId = new Map<string, GcodeJob>();
    for (const j of prev) byId.set(j.id, j);
    for (const j of jobs) byId.set(j.id, j);
    set({ gcodeJobs: Array.from(byId.values()) });

    for (const job of jobs) {
      const ok = await persist(
        api.db.upsertGcodeJob(job),
        () => set({ gcodeJobs: prev }),
        get().toast,
        message('index_save_the_jobs'),
      );
      if (!ok) return;
    }
  },

  async deleteGcodeJob(id) {
    const prev = get().gcodeJobs;
    set({ gcodeJobs: prev.filter((j) => j.id !== id) });
    await persist(api.db.deleteGcodeJob(id), () => set({ gcodeJobs: prev }), get().toast, message('index_delete_the_job'));
  },

  async applyGcodeJob(jobId, printedPercent = 100) {
    await get().markJobPrinted(jobId);
  },

  async markJobPrinted(jobId, filamentRollOverrides) {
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
        note: translate('usagePrint', 'es', { name: job.jobName || job.filename }),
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
      title: message('index_print_recorded'),
      body: message('index_deducted_grams_for', { v1: jobDisplayName(job) || job.filename }),
    });
    api.companion?.closeIfFinished();
  },

  async markJobsPrinted(jobIds) {
    if (!jobIds.length) return;
    for (const id of jobIds) {
      await get().markJobPrinted(id);
    }
    get().toast({
      kind: 'success',
      title: message('index_prints_recorded'),
      body: message('index_recorded_jobs_and_deducted_filament_from_their', { v1: jobIds.length }),
    });
  },

  async markJobFailed(jobId, percent, customGrams) {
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
        note: translate('usagePartial', 'es', { percent, name: job.jobName || job.filename }),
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
      title: message('index_failed_print_recorded'),
      body: message('index_deducted_proportional_grams_for', { v1: percent, v2: job.jobName || job.filename }),
    });
    api.companion?.closeIfFinished();
  },

  async discardJob(jobId) {
    const job = get().gcodeJobs.find((j) => j.id === jobId);
    if (!job) return;
    const updatedJob: GcodeJob = { ...job, status: 'discarded' };
    await get().upsertGcodeJob(updatedJob);
    get().toast({
      kind: 'info',
      title: message('index_job_discarded'),
      body: message('index_marked_as_not_printed', { v1: jobDisplayName(job) || job.filename }),
    });
    api.companion?.closeIfFinished();
  },

  async discardJobs(jobIds) {
    for (const id of jobIds) {
      const job = get().gcodeJobs.find((j) => j.id === id);
      if (job) {
        await get().upsertGcodeJob({ ...job, status: 'discarded' });
      }
    }
    get().toast({
      kind: 'info',
      title: message('index_jobs_discarded'),
      body: message('index_discarded_jobs', { v1: jobIds.length }),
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

bindLanguage(() => useStore.getState().settings.language);
export const useSelectedRoll = () => useStore((s) => s.rolls.find((r) => r.id === s.selectedId) ?? null);
export const useUnreviewedGcodeCount = () => useStore((s) => s.gcodeJobs.filter((j) => j.status === 'unreviewed').length);
