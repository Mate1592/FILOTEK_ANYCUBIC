// Shared Electron main and React renderer types.

export const MATERIALS = [
  'PLA',
  'PLA+',
  'PETG',
  'ABS',
  'ASA',
  'TPU',
  'Nylon',
  'PC',
  'HIPS',
  'PVA',
  'PLA-CF',
  'Otro',
] as const;
export type Material = (typeof MATERIALS)[number];

export const FINISHES = ['matte', 'glossy', 'translucent', 'silk', 'glitter'] as const;
export type Finish = (typeof FINISHES)[number];

export const STATUSES = ['sealed', 'in_use', 'dry', 'empty'] as const;
export type RollStatus = (typeof STATUSES)[number];

export type Diameter = 1.75 | 2.85;

export interface TempRange {
  min: number;
  max: number;
}

export interface Roll {
  id: string;
  brand: string;
  material: Material;
  finish: Finish;
  colorName: string;
  colorHex: string;
  diameter: Diameter;
  /** Initial net filament weight in grams. */
  initialWeight: number;
  /** Remaining filament weight in grams. */
  remainingWeight: number;
  price: number; // Defaults to COP.
  /** ISO date (yyyy-mm-dd). */
  purchaseDate: string;
  location: string;
  nozzleTemp: TempRange;
  bedTemp: TempRange;
  notes: string;
  status: RollStatus;
  createdAt: string;
  updatedAt: string;
  /** True for sample data. */
  seed?: boolean;

  // Second-generation fields
  store?: string; // Store or supplier, e.g. Amazon or MercadoLibre.
  productUrl?: string; // Product URL
  shippingCost?: number; // Optional shipping cost in COP
  taxCost?: number; // Optional additional taxes in COP
  deliveryDays?: number; // Estimated delivery time in days (default 6)
}

export interface UsageEntry {
  id: string;
  rollId: string;
  grams: number;
  /** ISO timestamp. */
  at: string;
  note: string;
  /** Manual or G-code usage source. */
  origin?: 'manual' | 'gcode';
  jobName?: string;
}

export interface ShoppingItem {
  id: string;
  label: string;
  material: Material | null;
  brand: string;
  colorHex: string;
  qty: number;
  done: boolean;
  createdAt: string;
  /** Spool that generated the suggestion, if any. */
  sourceRollId: string | null;
  estimatedPrice?: number;
}

/** Restock order in transit. */
export interface ProductOrder {
  id: string;
  productKey: string; // brand:::material:::colorName
  brand: string;
  material: Material;
  colorName: string;
  colorHex: string;
  orderedAt: string;
  expectedArrival: string;
  received: boolean;
}

/** Per-product restock overrides. */
export interface ProductReplenishOverride {
  deliveryDays?: number;
  safetyMarginDays?: number;
  manualWeeklyRate?: number; // Estimated weekly grams when history is insufficient.
}

/** Filament slot detected in the sliced file. */
export interface GcodeFilamentMatch {
  slotIndex: number;
  materialName: string;
  brand: string;
  finish: string;
  colorHex: string;
  gcodeColorHex?: string; // Original color from G-code.
  colorName?: string;
  grams: number;
  lengthMm?: number;
  volumeCm3?: number;
  rollId?: string;
  suggestedRollId?: string;
  confidence?: number;
  insufficientStock?: boolean;
  missingGrams?: number;
}

export type ParsedGcodeFilament = GcodeFilamentMatch;

export type GcodeJobStatus = 'unreviewed' | 'printed' | 'failed' | 'discarded';

export interface GcodeJob {
  id: string;
  filename: string;
  filepath: string;
  fileHash: string;
  pid?: number;
  plateIndex: number;
  sessionKey: string;
  jobName: string; // Editable name
  modelNames: string[];
  slicedAt: string;
  dimensions?: { x: number; y: number; z: number }; // model_size
  printTimeSeconds: number; // Normal mode
  colorChangesCount: number;
  totalLayersCount: number;
  thumbnailSmallPath?: string; // 260x260
  thumbnailLargePath?: string; // 512x512
  status: GcodeJobStatus;
  manualReviewRequired: boolean;
  manualReviewReason?: string;
  printedPercent?: number; // 0–100 for failed or partial prints.
  filaments: GcodeFilamentMatch[];
  totalGrams: number;
  createdAt: string;
  isLatestInSession?: boolean;
  previousVersionsCount?: number;
  versionIds?: string[];
  slicerName?: string;
  slicerVersion?: string;
  printerModel?: string;
  nozzleDiameter?: number;
  layerHeight?: number;
  infillPercent?: number;
  silentTimeSeconds?: number;
  sportTimeSeconds?: number;
  filamentLengthMm?: number;
  filamentVolumeCm3?: number;
  plates?: GcodeJob[];
}

export type ParsedGcodeFile = GcodeJob;

export type ThemePref = 'system' | 'light' | 'dark';
export type Language = 'es' | 'en' | 'pt' | 'it';

export interface WorkshopPrefs {
  electricityRatePerKwh: number;
  printerWattage: number;
  machineHourlyRate: number;
  laborHourlyRate: number;
  defaultFailurePct: number;
  defaultMarginPct: number;
  defaultTaxPct: number;
  defaultPrinterPreset: string;
}

export const DEFAULT_WORKSHOP_PREFS: WorkshopPrefs = {
  electricityRatePerKwh: 850,
  printerWattage: 150,
  machineHourlyRate: 2500,
  laborHourlyRate: 0,
  defaultFailurePct: 5,
  defaultMarginPct: 30,
  defaultTaxPct: 0,
  defaultPrinterPreset: 'generic-fdm',
};

export interface Settings {
  theme: ThemePref;
  language: Language;
  onboardingCompleted: boolean;
  lowThreshold: number; // %
  criticalThreshold: number; // %
  currency: string; // Defaults to COP.
  trayEnabled: boolean;
  closeToTray: boolean;
  seeded: boolean;

  // Restock
  defaultDeliveryDays: number; // Default: 6
  defaultSafetyMarginDays: number; // Default: 2
  productOverrides: Record<string, ProductReplenishOverride>;

  // Anycubic Slicer Next, G-code and companion mode.
  watchedGcodeFolder?: string;
  autoLogGcode?: boolean; // Defaults to false.
  companionModeEnabled?: boolean;
  companionSlicerExe?: string;
  companionAutoOpen?: boolean;
  companionPromptOnExit?: boolean;
  companionAutoClose?: boolean;
  rememberedMappings?: Record<string, string>;
  slotRollMappings?: Record<string, string>;

  // Workshop tools
  workshopPrefs?: WorkshopPrefs;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  language: 'es',
  onboardingCompleted: false,
  lowThreshold: 20,
  criticalThreshold: 10,
  currency: 'COP',
  trayEnabled: false,
  closeToTray: false,
  seeded: false,
  defaultDeliveryDays: 6,
  defaultSafetyMarginDays: 2,
  productOverrides: {},
  watchedGcodeFolder: '',
  autoLogGcode: false,
  companionModeEnabled: true,
  companionSlicerExe: 'AnycubicSlicerNext.exe',
  companionAutoOpen: true,
  companionPromptOnExit: true,
  companionAutoClose: true,
  rememberedMappings: {},
  slotRollMappings: {},
  workshopPrefs: DEFAULT_WORKSHOP_PREFS,
};

export interface DbSnapshot {
  rolls: Roll[];
  usage: UsageEntry[];
  shopping: ShoppingItem[];
  orders: ProductOrder[];
  gcodeJobs: GcodeJob[];
  settings: Partial<Settings>;
}

export interface ExportBundle {
  app: 'filoteca';
  version: 2;
  exportedAt: string;
  rolls: Roll[];
  usage: UsageEntry[];
  shopping: ShoppingItem[];
  orders: ProductOrder[];
  gcodeJobs: GcodeJob[];
}

export type Result<T = void> = { ok: true; data: T } | { ok: false; error: string };

export interface FileFilter {
  name: string;
  extensions: string[];
}

/** Preload API exposed as window.filoteca. */
export interface FilotecaApi {
  isElectron: true;
  platform: string;
  db: {
    load(): Promise<Result<DbSnapshot>>;
    upsertRoll(roll: Roll): Promise<Result>;
    upsertRolls(rolls: Roll[]): Promise<Result>;
    deleteRoll(id: string): Promise<Result<UsageEntry[]>>;
    restoreRoll(roll: Roll, usage: UsageEntry[]): Promise<Result>;
    logUsage(entry: UsageEntry, roll: Roll): Promise<Result>;
    deleteUsage(id: string, roll: Roll): Promise<Result>;
    upsertShopping(item: ShoppingItem): Promise<Result>;
    deleteShopping(id: string): Promise<Result>;
    upsertOrder(order: ProductOrder): Promise<Result>;
    deleteOrder(id: string): Promise<Result>;
    upsertGcodeJob(job: GcodeJob): Promise<Result>;
    deleteGcodeJob(id: string): Promise<Result>;
    setSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<Result>;
    replaceAll(data: Omit<DbSnapshot, 'settings'>): Promise<Result>;
    path(): Promise<string>;
  };
  backup: {
    create(): Promise<Result<string | null>>;
    restore(): Promise<Result<boolean>>;
  };
  file: {
    save(content: string, defaultName: string, filters: FileFilter[]): Promise<Result<string | null>>;
    open(filters: FileFilter[]): Promise<Result<{ name: string; content: string } | null>>;
    openMultiple(filters?: FileFilter[]): Promise<string[]>;
    saveTextFile(opts: {
      defaultName: string;
      content: string;
      filters?: FileFilter[];
    }): Promise<{ ok: boolean; path?: string; error?: string }>;
    getPathForFile(file: File): string;
    selectFolder(): Promise<Result<string | null>>;
    parseGcodePath(filepath: string): Promise<Result<GcodeJob | null>>;
  };
  win: {
    setTheme(dark: boolean): void;
    onMenuAction(cb: (action: string) => void): () => void;
    onGcodeImported(cb: (job: GcodeJob) => void): () => void;
    setTray(enabled: boolean, closeToTray: boolean): void;
    openDataFolder(): void;
    showNotification(title: string, body: string): void;
    openExternal(url: string): void;
  };
  companion: {
    listProcesses(): Promise<Result<string[]>>;
    closeIfFinished(): Promise<Result<void>>;
    onSlicerClosedPrompt(cb: (data: { unreviewedCount: number; sessionJobsCount: number }) => void): () => void;
  };
}
