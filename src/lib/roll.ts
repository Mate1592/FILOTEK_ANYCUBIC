import { t } from '../shared/i18nCatalog';
import type { Finish, Language, Material, Roll, RollStatus, Settings } from '../shared/types';

export const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

export const nowIso = () => new Date().toISOString();
export const todayIso = () => new Date().toISOString().slice(0, 10);

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function pctRemaining(r: Pick<Roll, 'remainingWeight' | 'initialWeight'>): number {
  if (!r.initialWeight || r.initialWeight <= 0) return 0;
  return clamp((r.remainingWeight / r.initialWeight) * 100, 0, 100);
}

export type StockLevel = 'ok' | 'low' | 'critical' | 'empty';

export function stockLevel(r: Roll, s: Pick<Settings, 'lowThreshold' | 'criticalThreshold'>): StockLevel {
  const p = pctRemaining(r);
  if (r.status === 'empty' || r.remainingWeight <= 0.5) return 'empty';
  if (p < s.criticalThreshold) return 'critical';
  if (p < s.lowThreshold) return 'low';
  return 'ok';
}

/**
 * Comprueba si un rollo que está en nivel bajo o crítico cuenta con otro rollo
 * en el inventario que lo supla/respalde (mismo material y color, con stock saludable).
 */
export function hasBackupStock(
  roll: Roll,
  allRolls: Roll[],
  settings: Pick<Settings, 'lowThreshold'>,
): boolean {
  return allRolls.some((other) => {
    if (other.id === roll.id) return false;
    if (other.status === 'empty' || other.remainingWeight <= 0.5) return false;

    // Mismo material (normalizado)
    const sameMat = other.material.toLowerCase().trim() === roll.material.toLowerCase().trim();
    if (!sameMat) return false;

    // Mismo color (por nombre normalizado o por código hexadecimal idéntico)
    const sameColorName = other.colorName.toLowerCase().trim() === roll.colorName.toLowerCase().trim();
    const sameColorHex = other.colorHex.toLowerCase().trim() === roll.colorHex.toLowerCase().trim();
    if (!sameColorName && !sameColorHex) return false;

    // El otro rollo debe tener stock saludable (por encima del umbral de bajo stock)
    const otherPct = pctRemaining(other);
    return otherPct >= settings.lowThreshold && other.remainingWeight >= 150;
  });
}

const MULTI_ROLL = Symbol('multi');

/**
 * Versión O(N) de `hasBackupStock` para grandes inventarios: devuelve el conjunto de IDs
 * de rollos que tienen al menos otro rollo saludable del mismo material y color (nombre o hex).
 *
 * Precondición: cada elemento de `rolls` debe poseer un `id` único (garantizado por la clave
 * primaria de almacenamiento); si se pasan IDs duplicados manualmente, sus entradas se fusionan por `id`.
 */
export function computeBackupRollIds(
  rolls: Roll[],
  settings: Pick<Settings, 'lowThreshold'>,
): Set<string> {
  const byMatThenName = new Map<string, Map<string, string | typeof MULTI_ROLL>>();
  const byMatThenHex = new Map<string, Map<string, string | typeof MULTI_ROLL>>();
  const normMats = new Array<string>(rolls.length);
  const normNames = new Array<string>(rolls.length);
  const normHexes = new Array<string>(rolls.length);

  for (let i = 0; i < rolls.length; i++) {
    const r = rolls[i];
    const mat = r.material.toLowerCase().trim();
    const cName = r.colorName.toLowerCase().trim();
    const cHex = r.colorHex.toLowerCase().trim();
    normMats[i] = mat;
    normNames[i] = cName;
    normHexes[i] = cHex;

    if (r.status === 'empty' || r.remainingWeight <= 0.5) continue;
    if (r.remainingWeight < 150 || pctRemaining(r) < settings.lowThreshold) continue;

    let nameMap = byMatThenName.get(mat);
    if (!nameMap) {
      nameMap = new Map();
      byMatThenName.set(mat, nameMap);
    }
    const prevName = nameMap.get(cName);
    if (prevName === undefined) nameMap.set(cName, r.id);
    else if (prevName !== MULTI_ROLL && prevName !== r.id) nameMap.set(cName, MULTI_ROLL);

    let hexMap = byMatThenHex.get(mat);
    if (!hexMap) {
      hexMap = new Map();
      byMatThenHex.set(mat, hexMap);
    }
    const prevHex = hexMap.get(cHex);
    if (prevHex === undefined) hexMap.set(cHex, r.id);
    else if (prevHex !== MULTI_ROLL && prevHex !== r.id) hexMap.set(cHex, MULTI_ROLL);
  }

  const backedUp = new Set<string>();
  for (let i = 0; i < rolls.length; i++) {
    const id = rolls[i].id;
    const mat = normMats[i];
    const nameEntry = byMatThenName.get(mat)?.get(normNames[i]);
    if (nameEntry !== undefined && (nameEntry === MULTI_ROLL || nameEntry !== id)) {
      backedUp.add(id);
      continue;
    }
    const hexEntry = byMatThenHex.get(mat)?.get(normHexes[i]);
    if (hexEntry !== undefined && (hexEntry === MULTI_ROLL || hexEntry !== id)) {
      backedUp.add(id);
    }
  }
  return backedUp;
}

function levelLabels(lang: Language) {
  return {
    get ok() { return t('stockWell', lang); },
    get low() { return t('stockLow', lang); },
    get critical() { return t('stockCritical', lang); },
    get empty() { return t('index_empty', lang); },
  };
}

export const LEVEL_LABELS: Record<Language, Record<StockLevel, string>> = {
  es: levelLabels('es'),
  en: levelLabels('en'),
  pt: levelLabels('pt'),
  it: levelLabels('it'),
  de: levelLabels('de'),
  fr: levelLabels('fr'),
};

function statusLabels(lang: Language) {
  return {
    get sealed() { return t('common_sealed', lang); },
    get in_use() { return t('common_in_use', lang); },
    get dry() { return t('common_dry', lang); },
    get empty() { return t('index_empty', lang); },
  };
}

export const STATUS_LABELS: Record<Language, Record<RollStatus, string>> = {
  es: statusLabels('es'),
  en: statusLabels('en'),
  pt: statusLabels('pt'),
  it: statusLabels('it'),
  de: statusLabels('de'),
  fr: statusLabels('fr'),
};

function finishLabels(lang: Language) {
  return {
    get matte() { return t('common_matte', lang); },
    get glossy() { return t('common_glossy', lang); },
    get translucent() { return t('common_translucent', lang); },
    get silk() { return t('common_silk', lang); },
    get glitter() { return t('common_glitter', lang); },
  };
}

export const FINISH_LABELS: Record<Language, Record<Finish, string>> = {
  es: finishLabels('es'),
  en: finishLabels('en'),
  pt: finishLabels('pt'),
  it: finishLabels('it'),
  de: finishLabels('de'),
  fr: finishLabels('fr'),
};

export const LEVEL_LABEL: Record<StockLevel, string> = LEVEL_LABELS.es;
export const STATUS_LABEL: Record<RollStatus, string> = STATUS_LABELS.es;
export const FINISH_LABEL: Record<Finish, string> = FINISH_LABELS.es;

export function getLevelLabel(level: StockLevel, lang: Language = 'es'): string {
  return (LEVEL_LABELS[lang] ?? LEVEL_LABELS.es)[level] ?? LEVEL_LABELS.es[level];
}

export function getStatusLabel(status: RollStatus, lang: Language = 'es'): string {
  return (STATUS_LABELS[lang] ?? STATUS_LABELS.es)[status] ?? STATUS_LABELS.es[status];
}

export function getFinishLabel(finish: Finish, lang: Language = 'es'): string {
  return (FINISH_LABELS[lang] ?? FINISH_LABELS.es)[finish] ?? FINISH_LABELS.es[finish];
}

export function getMaterialLabel(material: Material | string, lang: Language = 'es'): string {
  if (material === 'Otro') return t('materialOther', lang);
  return material;
}

// ------------------------------------------------------------------ formato
const LOCALE_BY_LANG: Record<Language, string> = {
  es: 'es',
  en: 'en-US',
  pt: 'pt-BR',
  it: 'it-IT',
  de: 'de-DE',
  fr: 'fr-FR',
};

const CURRENCY_LOCALE_BY_LANG: Record<Language, string> = {
  es: 'es-CO',
  en: 'en-US',
  pt: 'pt-BR',
  it: 'it-IT',
  de: 'de-DE',
  fr: 'fr-FR',
};

const numberFmtCache = new Map<string, Intl.NumberFormat>();
const dateFmtCache = new Map<Language, Intl.DateTimeFormat>();
const timeFmtCache = new Map<Language, Intl.DateTimeFormat>();
const currencyFmtCache = new Map<string, Intl.NumberFormat | null>();

function resolveLang(lang: Language | undefined): Language {
  return lang === 'en' || lang === 'pt' || lang === 'it' || lang === 'de' || lang === 'fr' ? lang : 'es';
}

function getNumberFormatter(
  lang: Language,
  minDigits: number | undefined,
  maxDigits: number,
): Intl.NumberFormat {
  const locale = LOCALE_BY_LANG[resolveLang(lang)];
  const key = `${locale}:${minDigits ?? 'd'}:${maxDigits}`;
  let fmt = numberFmtCache.get(key);
  if (!fmt) {
    const opts: Intl.NumberFormatOptions = { maximumFractionDigits: maxDigits };
    if (minDigits !== undefined) opts.minimumFractionDigits = minDigits;
    fmt = new Intl.NumberFormat(locale, opts);
    numberFmtCache.set(key, fmt);
  }
  return fmt;
}

function getDateFormatter(lang: Language): Intl.DateTimeFormat {
  const resolved = resolveLang(lang);
  let fmt = dateFmtCache.get(resolved);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(LOCALE_BY_LANG[resolved], {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    dateFmtCache.set(resolved, fmt);
  }
  return fmt;
}

function getTimeFormatter(lang: Language): Intl.DateTimeFormat {
  const resolved = resolveLang(lang);
  let fmt = timeFmtCache.get(resolved);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(LOCALE_BY_LANG[resolved], {
      timeStyle: 'short',
    });
    timeFmtCache.set(resolved, fmt);
  }
  return fmt;
}

function getCurrencyFormatter(
  currency: string,
  minDigits: number | undefined,
  maxDigits: number,
  lang: Language = 'es',
): Intl.NumberFormat | null {
  const locale = currency === 'COP' ? 'es-CO' : CURRENCY_LOCALE_BY_LANG[resolveLang(lang)];
  const key = `${locale}:${currency}:${minDigits ?? 'd'}:${maxDigits}`;
  if (currencyFmtCache.has(key)) {
    return currencyFmtCache.get(key) ?? null;
  }
  try {
    const opts: Intl.NumberFormatOptions = {
      style: 'currency',
      currency,
      maximumFractionDigits: maxDigits,
    };
    if (minDigits !== undefined) opts.minimumFractionDigits = minDigits;
    const fmt = new Intl.NumberFormat(locale, opts);
    currencyFmtCache.set(key, fmt);
    return fmt;
  } catch {
    currencyFmtCache.set(key, null);
    return null;
  }
}

export const fmtG = (g: number, lang: Language = 'es') =>
  Math.abs(g) >= 1000
    ? `${getNumberFormatter(lang, undefined, 1).format(g / 1000)} kg`
    : `${getNumberFormatter(lang, undefined, 0).format(g)} g`;

export const fmtGRaw = (g: number, lang: Language = 'es') =>
  getNumberFormatter(lang, undefined, 0).format(g);

export function fmtNum(n: number, decimalsOrLang?: number | Language, lang: Language = 'es'): string {
  if (typeof decimalsOrLang === 'string') {
    return getNumberFormatter(decimalsOrLang, undefined, 0).format(n);
  }
  const decimals = decimalsOrLang ?? 0;
  return getNumberFormatter(lang, decimals > 0 ? decimals : undefined, decimals).format(n);
}

// Formato de presentación con precisión fija, sin agrupación de miles.
const decimalFmtCache = new Map<string, Intl.NumberFormat>();
export function decimal(value: number, digits: number, lang: Language): string {
  const locale = LOCALE_BY_LANG[resolveLang(lang)];
  const key = `${locale}:${digits}`;
  let formatter = decimalFmtCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      useGrouping: false,
    });
    decimalFmtCache.set(key, formatter);
  }
  return formatter.format(value);
}

/** Formatea dinero con soporte especial para COP ($ 89.900) y monedas configuradas */
export function fmtMoney(v: number, cur = 'COP', lang: Language = 'es') {
  const isCOP = cur === 'COP' || cur === '$';
  if (isCOP) {
    const fmt = getCurrencyFormatter('COP', undefined, 0, 'es');
    return fmt ? fmt.format(v) : `$ ${getNumberFormatter('es', undefined, 0).format(v)}`;
  }
  if (/^[A-Z]{3}$/.test(cur)) {
    const fmt = getCurrencyFormatter(cur, undefined, 2, lang);
    if (fmt) return fmt.format(v);
  }
  return `${cur} ${getNumberFormatter(lang, 2, 2).format(v)}`;
}

/** Formatea costo por gramo con 1 decimal en COP ($ 89,9/g) */
export function fmtCostPerGram(v: number, cur = 'COP', lang: Language = 'es') {
  const isCOP = cur === 'COP' || cur === '$';
  if (isCOP) {
    const fmt = getCurrencyFormatter('COP', 1, 1, 'es');
    return fmt ? `${fmt.format(v)}/g` : `$ ${getNumberFormatter('es', undefined, 1).format(v)}/g`;
  }
  if (/^[A-Z]{3}$/.test(cur)) {
    const fmt = getCurrencyFormatter(cur, 3, 3, lang);
    if (fmt) return `${fmt.format(v)}/g`;
  }
  return `${cur} ${getNumberFormatter(lang, 3, 3).format(v)}/g`;
}

export const fmtMoney4 = fmtCostPerGram;

/** Tolera entradas como '89900', '89.900', '$ 89.900', '89.900,50' y '12,345.50' (en) */
export function parsePriceInput(val: string | number | undefined | null, localeOrLang?: string): number {
  if (typeof val === 'number') return Number.isFinite(val) ? Math.max(0, val) : 0;
  if (!val) return 0;
  let str = String(val).trim().replace(/[$ \s\u00a0]/g, '');
  if (localeOrLang?.toLowerCase().startsWith('en') && /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(str)) {
    const amount = Number(str.replace(/,/g, ''));
    return Number.isFinite(amount) ? Math.max(0, amount) : 0;
  }
  if (str.includes(',')) {
    str = str.replace(/\./g, '').replace(',', '.');
  } else if ((str.match(/\./g) || []).length === 1) {
    const parts = str.split('.');
    if (parts[1].length === 3) {
      str = parts[0] + parts[1];
    }
  } else if ((str.match(/\./g) || []).length > 1) {
    str = str.replace(/\./g, '');
  }
  const n = parseFloat(str);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

export function fmtDate(iso: string | undefined, lang: Language = 'es') {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return '—';
  return getDateFormatter(lang).format(d);
}

export function fmtTime(iso: string | undefined, lang: Language = 'es') {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return getTimeFormatter(lang).format(d);
}

export function fmtRelative(iso: string, lang: Language = 'es') {
  const d = new Date(iso).getTime();
  const diff = Date.now() - d;
  const day = 86400000;
  if (diff < 60000) return t('common_just_now', lang);
  if (diff < 3600000) return t('common_min_ago', lang, { v1: fmtNum(Math.round(diff / 60000), 0, lang) });
  if (diff < day) return t('common_h_ago', lang, { v1: fmtNum(Math.round(diff / 3600000), 0, lang) });
  if (diff < day * 2) return t('common_yesterday', lang);
  if (diff < day * 30) return t('common_days_ago', lang, { v1: fmtNum(Math.round(diff / day), 0, lang) });
  return fmtDate(iso, lang);
}

// -------------------------------------------------------------------- color
export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [128, 128, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('')}`;
}

/** Mezcla un color con blanco (amt>0) o negro (amt<0). */
export function shade(hex: string, amt: number) {
  const [r, g, b] = hexToRgb(hex);
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  return rgbToHex(r + (t - r) * p, g + (t - g) * p, b + (t - b) * p);
}

export function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const isValidHex = (h: string) => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(h.trim());
export const normHex = (h: string) => {
  let x = h.trim().replace('#', '');
  if (x.length === 3) x = x.split('').map((c) => c + c).join('');
  return `#${x.toLowerCase()}`;
};

/** Generador pseudoaleatorio determinista (para glitter estable por rollo). */
export function seeded(seedStr: string) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function costPerGram(r: Roll) {
  if (!r.initialWeight || r.initialWeight <= 0) return 0;
  const totalCost = (r.price || 0) + (r.shippingCost || 0) + (r.taxCost || 0);
  return totalCost / r.initialWeight;
}

/** Normaliza/valida un rollo (import, formularios). Lanza Error con mensaje legible. */
export function sanitizeRoll(raw: Partial<Roll>, fallbackId = uid()): Roll {
  const n = (v: unknown, d = 0) => {
    const x = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : Number(v);
    return Number.isFinite(x) ? x : d;
  };
  const initialWeight = Math.max(0, n(raw.initialWeight, 1000));
  const remainingWeight = clamp(n(raw.remainingWeight, initialWeight), 0, Math.max(initialWeight, 0));
  const hex = typeof raw.colorHex === 'string' && isValidHex(raw.colorHex) ? normHex(raw.colorHex) : '#888888';
  const now = nowIso();
  const status: RollStatus = (['sealed', 'in_use', 'dry', 'empty'] as const).includes(raw.status as RollStatus)
    ? (raw.status as RollStatus)
    : 'in_use';
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : fallbackId,
    productId: typeof raw.productId === 'string' && raw.productId.trim() ? raw.productId.trim() : undefined,
    brand: String(raw.brand ?? '').trim() || 'Sin marca',
    material: (raw.material as Roll['material']) || 'PLA',
    finish: (['matte', 'glossy', 'translucent', 'silk', 'glitter'] as const).includes(raw.finish as Finish)
      ? (raw.finish as Finish)
      : 'glossy',
    colorName: String(raw.colorName ?? '').trim() || 'Sin nombre',
    colorHex: hex,
    diameter: n(raw.diameter, 1.75) >= 2.5 ? 2.85 : 1.75,
    initialWeight,
    remainingWeight,
    price: Math.max(0, parsePriceInput(raw.price ?? 0)),
    purchaseDate: typeof raw.purchaseDate === 'string' && raw.purchaseDate ? raw.purchaseDate.slice(0, 10) : todayIso(),
    location: String(raw.location ?? '').trim(),
    nozzleTemp: { min: n(raw.nozzleTemp?.min, 200), max: n(raw.nozzleTemp?.max, 220) },
    bedTemp: { min: n(raw.bedTemp?.min, 55), max: n(raw.bedTemp?.max, 65) },
    notes: String(raw.notes ?? ''),
    status,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
    seed: raw.seed ? true : undefined,
    store: typeof raw.store === 'string' && raw.store.trim() ? raw.store.trim() : undefined,
    productUrl: typeof raw.productUrl === 'string' && raw.productUrl.trim() ? raw.productUrl.trim() : undefined,
    shippingCost: n(raw.shippingCost, 0) > 0 ? n(raw.shippingCost, 0) : undefined,
    taxCost: n(raw.taxCost, 0) > 0 ? n(raw.taxCost, 0) : undefined,
    deliveryDays: n(raw.deliveryDays, 6) > 0 ? Math.round(n(raw.deliveryDays, 6)) : 6,
  };
}

/** Temperaturas típicas por material para autocompletar el formulario. */
export const MATERIAL_DEFAULTS: Record<string, { nozzle: [number, number]; bed: [number, number] }> = {
  PLA: { nozzle: [195, 220], bed: [50, 65] },
  'PLA+': { nozzle: [205, 230], bed: [55, 65] },
  PETG: { nozzle: [230, 250], bed: [70, 85] },
  ABS: { nozzle: [240, 260], bed: [95, 110] },
  ASA: { nozzle: [240, 260], bed: [90, 110] },
  TPU: { nozzle: [210, 230], bed: [40, 60] },
  Nylon: { nozzle: [250, 270], bed: [70, 90] },
  PC: { nozzle: [260, 290], bed: [100, 120] },
  HIPS: { nozzle: [230, 250], bed: [90, 110] },
  PVA: { nozzle: [185, 205], bed: [45, 60] },
  'PLA-CF': { nozzle: [210, 230], bed: [50, 65] },
  Otro: { nozzle: [200, 230], bed: [50, 70] },
};
