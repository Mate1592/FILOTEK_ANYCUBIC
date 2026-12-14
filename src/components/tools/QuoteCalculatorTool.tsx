import React, { useMemo, useRef } from 'react';
import {
  Calculator,
  Plus,
  Trash2,
  Copy,
  Download,
  AlertTriangle,
  AlertCircle,
  Upload,
  Check,
  FileText,
  Zap,
  Wrench,
  Clock,
  Layers,
} from 'lucide-react';
import {
  calculatePrintQuote,
  formatQuoteHtml,
  formatQuoteText,
  type PricingMode,
  type PrintQuoteInput,
  type PrintQuoteMaterialItem,
} from '../../lib/printCalculator';
import { costPerGram, fmtG, decimal, fmtMoney, getMaterialLabel, uid } from '../../lib/roll';
import { jobDisplayName, slicerBrand } from '../../lib/jobDisplayName';
import { api, isDesktop } from '../../lib/api';
import { parseGcodeText } from '../../lib/gcodeParser';
import { useStore } from '../../store/useStore';
import { t, useI18n } from '../../lib/i18n';
import { DEFAULT_WORKSHOP_PREFS, type GcodeJob, type Language, type Roll } from '../../shared/types';
import { MarketplaceQuote, type MarketplaceOptions } from './MarketplaceQuote';

export interface QuoteSpoolRow {
  rowId: string;
  mode: 'inventory' | 'manual';
  rollId: string;
  name: string;
  colorHex: string;
  grams: number | '';
  wasteGrams: number | '';
  wastePct: number | '';
  costPerGram: number | '';
  spoolPrice: number | '';
  spoolWeightGrams: number | '';
}

export interface QuoteState {
  jobName: string;
  clientName: string;
  workshopName: string | null;
  notes: string;
  spools: QuoteSpoolRow[];
  hours: number | '';
  minutes: number | '';
  batchUnits: number | '';
  printerPreset: string;
  printerWattage: number | '';
  electricityRatePerKwh: number | '';
  preferMachineAmortization: boolean;
  machineHourlyRate: number | '';
  machinePrice: number | '';
  machineLifespanHours: number | '';
  maintenancePerHour: number | '';
  laborHourlyRate: number | '';
  setupMinutes: number | '';
  postProcessMinutes: number | '';
  postProcessPerUnit: boolean;
  flatFee: number | '';
  failurePct: number | '';
  pricingMode: PricingMode | 'fixed';
  profitPct: number | '';
  profitPerUnit: number | '';
  taxPct: number | '';
  useTargetPrice: boolean;
  targetTotalPrice: number | '';
  targetPriceIncludesTax: boolean;
  exportFormat: 'txt' | 'html';
  marketplace: MarketplaceOptions;
}

export const PRINTER_WATTAGE_PRESETS: Array<{ id: string; wattage: number }> = [
  { id: 'generic-fdm', wattage: 150 },
  { id: 'bambu-corexy', wattage: 120 },
  { id: 'bed-slinger', wattage: 220 },
  { id: 'enclosed-high-temp', wattage: 300 },
  { id: 'custom', wattage: 150 },
];

export function createEmptySpoolRow(roll?: Roll, lang: Language = 'es'): QuoteSpoolRow {
  if (roll) {
    return {
      rowId: uid(),
      mode: 'inventory',
      rollId: roll.id,
      name: `${roll.brand} ${getMaterialLabel(roll.material, lang)} — ${roll.colorName}`,
      colorHex: roll.colorHex,
      grams: 50,
      wasteGrams: 0,
      wastePct: 0,
      costPerGram: roll.price > 0 ? Number(costPerGram(roll).toFixed(4)) : '',
      spoolPrice: roll.price || '',
      spoolWeightGrams: roll.initialWeight,
    };
  }
  return {
    rowId: uid(),
    mode: 'manual',
    rollId: '',
    name: 'PLA',
    colorHex: '#b9ec4a',
    grams: 50,
    wasteGrams: 0,
    wastePct: 0,
    costPerGram: '',
    spoolPrice: '',
    spoolWeightGrams: 1000,
  };
}

export function createInitialQuoteState(prefs = DEFAULT_WORKSHOP_PREFS, lang: Language = 'es'): QuoteState {
  return {
    jobName: '',
    clientName: '',
    workshopName: null,
    notes: '',
    spools: [createEmptySpoolRow(undefined, lang)],
    hours: 2,
    minutes: 0,
    batchUnits: 1,
    printerPreset: prefs.defaultPrinterPreset || 'generic-fdm',
    printerWattage: prefs.printerWattage ?? 150,
    electricityRatePerKwh: prefs.electricityRatePerKwh ?? 850,
    preferMachineAmortization: false,
    machineHourlyRate: prefs.machineHourlyRate ?? 2500,
    machinePrice: 1800000,
    machineLifespanHours: 2000,
    maintenancePerHour: 200,
    laborHourlyRate: prefs.laborHourlyRate ?? 0,
    setupMinutes: 10,
    postProcessMinutes: 0,
    postProcessPerUnit: false,
    flatFee: 0,
    failurePct: prefs.defaultFailurePct ?? 5,
    pricingMode: 'markup',
    profitPct: prefs.defaultMarginPct ?? 30,
    profitPerUnit: '',
    taxPct: prefs.defaultTaxPct ?? 0,
    useTargetPrice: false,
    targetTotalPrice: '',
    targetPriceIncludesTax: true,
    exportFormat: 'txt',
    marketplace: { price: '', plan: 'standard', parcelGrams: null },
  };
}

function numVal(v: number | '', fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.max(0, v);
  return fallback;
}

function parseNumInput(raw: string): number | '' {
  if (raw === '') return '';
  const n = parseFloat(raw);
  return Number.isFinite(n) ? Math.max(0, n) : '';
}

interface QuoteCalculatorToolProps {
  state: QuoteState;
  setState: React.Dispatch<React.SetStateAction<QuoteState>>;
}

export function QuoteCalculatorTool({ state, setState }: QuoteCalculatorToolProps) {
  const { lang, t } = useI18n();
  const rolls = useStore((s) => s.rolls);
  const gcodeJobs = useStore((s) => s.gcodeJobs);
  const settings = useStore((s) => s.settings);
  const setSetting = useStore((s) => s.setSetting);
  const toast = useStore((s) => s.toast);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const workshopName = state.workshopName ?? t('quoteDefaultWorkshopName');

  const rollsById = useMemo(() => {
    const map = new Map<string, Roll>();
    for (const r of rolls) map.set(r.id, r);
    return map;
  }, [rolls]);

  const applyJobToQuote = (job: GcodeJob) => {
    const totalSecs = Math.max(0, Math.round(job.printTimeSeconds || 0));
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.round((totalSecs % 3600) / 60);
    const rows: QuoteSpoolRow[] =
      job.filaments.length > 0
        ? job.filaments.map((slot) => {
            const matchedId = slot.rollId ?? slot.suggestedRollId;
            const roll = matchedId ? rollsById.get(matchedId) : undefined;
            if (roll) {
              return {
                rowId: uid(),
                mode: 'inventory',
                rollId: roll.id,
                name: `${roll.brand} ${getMaterialLabel(roll.material, lang)} — ${roll.colorName}`,
                colorHex: roll.colorHex,
                grams: Math.max(0, Number(slot.grams.toFixed(1))),
                wasteGrams: 0,
                wastePct: 0,
                costPerGram: roll.price > 0 ? Number(costPerGram(roll).toFixed(4)) : '',
                spoolPrice: roll.price || '',
                spoolWeightGrams: roll.initialWeight,
              };
            }
            return {
              rowId: uid(),
              mode: 'manual',
              rollId: '',
              name: `${slot.materialName || 'PLA'}${slot.brand ? ` (${slicerBrand(slot.brand, lang)})` : ''}`,
              colorHex: slot.colorHex || '#888888',
              grams: Math.max(0, Number(slot.grams.toFixed(1))),
              wasteGrams: 0,
              wastePct: 0,
              costPerGram: '',
              spoolPrice: '',
              spoolWeightGrams: 1000,
            };
          })
        : [createEmptySpoolRow(undefined, lang)];

    setState((prev) => ({
      ...prev,
      jobName: jobDisplayName(job, lang) || job.filename || prev.jobName,
      hours: hrs,
      minutes: mins,
      spools: rows,
    }));
  };

  const handleOpenSlicerFile = async () => {
    if (isDesktop) {
      const paths = await api.file.openMultiple([
        { name: t('quoteFilterSlicer'), extensions: ['gcode', '3mf', 'metadata'] },
      ]);
      if (!paths.length) return;
      const res = await api.file.parseGcodePath(paths[0]);
      if (res.ok && res.data) {
        applyJobToQuote(res.data);
      } else {
        toast({ kind: 'error', title: t('batchParseError', { name: paths[0] }) });
      }
      return;
    }
    fileInputRef.current?.click();
  };

  const handleBrowserFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.gcode')) {
      toast({ kind: 'warn', title: t('batchParseError', { name: file.name }) });
      return;
    }
    const text = await file.text();
    const parsed = parseGcodeText(text, file.name, '', rolls, settings.rememberedMappings, lang);
    if (parsed) {
      applyJobToQuote(parsed);
    } else {
      toast({ kind: 'error', title: t('batchParseError', { name: file.name }) });
    }
  };

  const updateSpool = (rowId: string, patch: Partial<QuoteSpoolRow>) => {
    setState((prev) => ({
      ...prev,
      spools: prev.spools.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row)),
    }));
  };

  const handleSelectInventoryRoll = (rowId: string, rollId: string) => {
    const roll = rollsById.get(rollId);
    if (!roll) {
      updateSpool(rowId, { rollId: '' });
      return;
    }
    updateSpool(rowId, {
      mode: 'inventory',
      rollId: roll.id,
      name: `${roll.brand} ${getMaterialLabel(roll.material, lang)} — ${roll.colorName}`,
      colorHex: roll.colorHex,
      costPerGram: roll.price > 0 ? Number(costPerGram(roll).toFixed(4)) : '',
      spoolPrice: roll.price || '',
      spoolWeightGrams: roll.initialWeight,
    });
  };

  const quoteInput: PrintQuoteInput = useMemo(() => {
    const totalSeconds = Math.round((numVal(state.hours) * 3600) + (numVal(state.minutes) * 60));
    const materials: PrintQuoteMaterialItem[] = state.spools.map((sp) => {
      const hasDirectCpg = sp.costPerGram !== '' && Number.isFinite(sp.costPerGram);
      return {
        id: sp.rowId,
        name: sp.name.trim() || t('quoteDefaultFilamentName'),
        rollId: sp.mode === 'inventory' && sp.rollId ? sp.rollId : undefined,
        grams: numVal(sp.grams),
        wasteGrams: numVal(sp.wasteGrams),
        wastePct: numVal(sp.wastePct),
        costPerGram: hasDirectCpg ? Number(sp.costPerGram) : undefined,
        spoolPrice: numVal(sp.spoolPrice),
        spoolWeightGrams: numVal(sp.spoolWeightGrams, 1000),
      };
    });

    return {
      jobName: state.jobName.trim() || undefined,
      materials,
      printTimeSeconds: totalSeconds,
      printerWattage: numVal(state.printerWattage),
      electricityRatePerKwh: numVal(state.electricityRatePerKwh),
      preferMachineAmortization: state.preferMachineAmortization,
      machineHourlyRate: numVal(state.machineHourlyRate),
      machinePrice: numVal(state.machinePrice),
      machineLifespanHours: numVal(state.machineLifespanHours),
      maintenancePerHour: numVal(state.maintenancePerHour),
      laborHourlyRate: numVal(state.laborHourlyRate),
      setupMinutes: numVal(state.setupMinutes),
      postProcessMinutes: numVal(state.postProcessMinutes),
      postProcessPerUnit: state.postProcessPerUnit,
      flatFee: numVal(state.flatFee),
      failurePct: numVal(state.failurePct),
      pricingMode: state.pricingMode === 'fixed' ? undefined : state.pricingMode,
      profitPct: numVal(state.profitPct),
      profitPerUnit: state.pricingMode === 'fixed' ? numVal(state.profitPerUnit) : undefined,
      taxPct: numVal(state.taxPct),
      batchUnits: Math.max(1, Math.round(numVal(state.batchUnits, 1))),
      targetTotalPrice:
        state.useTargetPrice && state.targetTotalPrice !== '' && Number.isFinite(state.targetTotalPrice)
          ? Math.max(0, state.targetTotalPrice)
          : undefined,
      targetPriceIncludesTax: state.targetPriceIncludesTax,
    };
  }, [state, t]);

  const result = useMemo(() => calculatePrintQuote(quoteInput), [quoteInput]);
  const profitTarget = result.isPriceOverridden
    ? calculatePrintQuote({ ...quoteInput, targetTotalPrice: undefined }).profitAmount / result.batchUnits
    : result.profitAmount / result.batchUnits;

  const handleSaveDefaults = async () => {
    await setSetting('workshopPrefs', {
      electricityRatePerKwh: numVal(state.electricityRatePerKwh, DEFAULT_WORKSHOP_PREFS.electricityRatePerKwh),
      printerWattage: numVal(state.printerWattage, DEFAULT_WORKSHOP_PREFS.printerWattage),
      machineHourlyRate: numVal(state.machineHourlyRate, DEFAULT_WORKSHOP_PREFS.machineHourlyRate),
      laborHourlyRate: numVal(state.laborHourlyRate, DEFAULT_WORKSHOP_PREFS.laborHourlyRate),
      defaultFailurePct: numVal(state.failurePct, DEFAULT_WORKSHOP_PREFS.defaultFailurePct),
      defaultMarginPct: numVal(state.profitPct, DEFAULT_WORKSHOP_PREFS.defaultMarginPct),
      defaultTaxPct: numVal(state.taxPct, DEFAULT_WORKSHOP_PREFS.defaultTaxPct),
      defaultPrinterPreset: state.printerPreset || DEFAULT_WORKSHOP_PREFS.defaultPrinterPreset,
    });
    toast({ kind: 'success', title: t('quoteSavedDefaultsToast') });
  };

  const formatOpts = useMemo(
    () => ({
      lang,
      currency: settings.currency || 'COP',
      formatMoney: (n: number) => fmtMoney(n, settings.currency, lang),
      workshopName: workshopName.trim() || undefined,
      clientName: state.clientName.trim() || undefined,
      notes: state.notes.trim() || undefined,
    }),
    [lang, settings.currency, workshopName, state.clientName, state.notes],
  );

  // A blank price is unknown. A user can still explicitly enter zero for free material.
  const pendingPrice = state.spools.some(sp =>
    (numVal(sp.grams) + numVal(sp.wasteGrams)) > 0 && sp.costPerGram === '' && sp.spoolPrice === '');
  const confirmMissingPrices = () => !pendingPrice || window.confirm(t('quoteMissingPrice'));

  const handleCopyQuote = async () => {
    if (!confirmMissingPrices()) return;
    const txt = formatQuoteText(quoteInput, result, formatOpts);
    try {
      await navigator.clipboard.writeText(txt);
      toast({ kind: 'success', title: t('quoteCopiedToast') });
    } catch {
      toast({ kind: 'error', title: t('quoteClipboardError') });
    }
  };

  const handleSaveQuoteFile = async () => {
    if (!confirmMissingPrices()) return;
    const slug = (state.jobName || 'filoteca-estimate')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/^-|-$/g, '') || 'filoteca-estimate';
    const isHtml = state.exportFormat === 'html';
    const content = isHtml
      ? formatQuoteHtml(quoteInput, result, formatOpts)
      : formatQuoteText(quoteInput, result, formatOpts);
    const ext = isHtml ? 'html' : 'txt';
    const res = await api.file.saveTextFile({
      defaultName: `${slug}.${ext}`,
      content,
      filters: [{ name: isHtml ? 'HTML' : t('quoteFilterText'), extensions: [ext] }],
    });
    if (res.ok && res.path) {
      toast({ kind: 'success', title: t('quoteSavedFileToast', { path: res.path }) });
    }
  };

  const presetLabels: Record<string, string> = {
    'generic-fdm': t('quotePresetGeneric'),
    'bambu-corexy': t('quotePresetCoreXy'),
    'bed-slinger': t('quotePresetBedLarge'),
    'enclosed-high-temp': t('quotePresetEnclosed'),
    custom: t('quotePresetCustom'),
  };

  const showMarketplace =
    typeof __APP_VERSION__ !== 'undefined' &&
    __APP_VERSION__.toLowerCase().includes('experimental') &&
    !!api.opportunities;

  const profitControls = (
    <>
      <label className="block text-xs font-medium text-muted">
        <span className="mb-1 block">{t('quoteProfitTargetMode')}</span>
        <select
          className="field"
          value={state.pricingMode}
          onChange={(e) => {
            const mode = e.currentTarget.value as QuoteState['pricingMode'];
            setState((p) => ({
              ...p,
              pricingMode: mode,
              profitPerUnit: mode === 'fixed' && p.profitPerUnit === '' ? Math.max(0, Math.round(profitTarget)) : p.profitPerUnit,
            }));
          }}
        >
          <option value="markup">{t('quotePricingModeMarkup')}</option>
          <option value="margin">{t('quotePricingModeMargin')}</option>
          <option value="fixed">{t('quoteProfitFixed')}</option>
        </select>
      </label>
      <label className="block text-xs font-medium text-muted">
        <span className="mb-1 block">{t(state.pricingMode === 'fixed' ? 'quoteProfitFixed' : 'quoteProfitPct')}</span>
        <input
          className="field font-mono"
          type="number"
          min={0}
          step="any"
          max={state.pricingMode === 'margin' ? 99.9 : undefined}
          value={state.pricingMode === 'fixed' ? state.profitPerUnit : state.profitPct}
          onChange={(e) => {
            const amount = parseNumInput(e.currentTarget.value);
            setState((p) =>
              p.pricingMode === 'fixed'
                ? { ...p, profitPerUnit: amount }
                : { ...p, profitPct: p.pricingMode === 'margin' && typeof amount === 'number' ? Math.min(amount, 99.9) : amount },
            );
          }}
        />
      </label>
    </>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {showMarketplace && (
        <MarketplaceQuote
          result={result}
          desiredProfit={profitTarget}
          taxPct={numVal(state.taxPct)}
          currency={settings.currency || 'COP'}
          value={state.marketplace}
          onChange={(marketplace) => setState((prev) => ({ ...prev, marketplace }))}
          profitControls={profitControls}
        />
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept=".gcode"
        onChange={handleBrowserFileChange}
        className="hidden"
      />

      {/* Columna izquierda: datos de entrada */}
      <div className="lg:col-span-7 space-y-5">
        {/* Proyecto e importación rápida */}
        <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-text">
                <FileText size={16} className="shrink-0 text-accent-text" />
                <span>{t('quoteImportTitle')}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleOpenSlicerFile()}
                className="h-8 px-3 rounded-xl bg-surface-2 hover:bg-surface-3 border border-line text-text font-medium text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Upload size={13} className="text-accent-text" />
                <span>{t('quoteImportFromFile')}</span>
              </button>
            </div>
            {/* Selector de ancho completo; el menú adaptable conserva la selección nativa. */}
            <style>{`
              @supports (appearance: base-select) and selector(::picker(select)) {
                select.quote-inbox-select,
                select.quote-inbox-select::picker(select) {
                  appearance: base-select;
                }
                select.quote-inbox-select {
                  background-image: none;
                  padding-right: 12px;
                }
                select.quote-inbox-select::picker(select) {
                  width: anchor-size(width);
                  min-width: 0;
                  max-width: anchor-size(width);
                  background: var(--elevated);
                  color: var(--text);
                  border: 1px solid var(--line);
                  border-radius: var(--radius-md);
                }
                select.quote-inbox-select option {
                  white-space: normal;
                  overflow-wrap: anywhere;
                  min-width: 0;
                }
              }
            `}</style>
            <select
              value=""
              onChange={(e) => {
                const job = gcodeJobs.find((j) => j.id === e.target.value);
                if (job) applyJobToQuote(job);
              }}
              className="field quote-inbox-select h-8 text-xs w-full min-w-0"
              aria-label={t('quoteImportFromInbox')}
            >
              <option value="">
                {gcodeJobs.length > 0 ? t('quoteSelectInboxJob') : t('quoteNoInboxJobs')}
              </option>
              {gcodeJobs.slice(0, 40).map((j) => {
                const label = `${jobDisplayName(j, lang) || j.filename} (${fmtG(j.totalGrams, lang)})`;
                return (
                  <option key={j.id} value={j.id} title={label}>
                    {label}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="label">{t('quoteProjectName')}</label>
              <input
                type="text"
                value={state.jobName}
                onChange={(e) => setState((p) => ({ ...p, jobName: e.target.value }))}
                placeholder={t('quoteProjectPlaceholder')}
                className="field text-xs"
              />
            </div>
            <div>
              <label className="label">{t('quoteClientName')}</label>
              <input
                type="text"
                value={state.clientName}
                onChange={(e) => setState((p) => ({ ...p, clientName: e.target.value }))}
                placeholder={t('quoteClientPlaceholder')}
                className="field text-xs"
              />
            </div>
            <div>
              <label className="label">{t('quoteWorkshopName')}</label>
              <input
                type="text"
                value={workshopName}
                onChange={(e) => setState((p) => ({ ...p, workshopName: e.target.value }))}
                placeholder={t('quoteWorkshopPlaceholder')}
                className="field text-xs"
              />
            </div>
          </div>
        </div>

        {/* Rollos y materiales */}
        <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-text">
              <Layers size={16} className="text-accent-text" />
              <span>{t('quoteMaterialsSection')}</span>
            </div>
            <button
              type="button"
              data-testid="quote-add-spool"
              onClick={() =>
                setState((p) => ({
                  ...p,
                  spools: [...p.spools, createEmptySpoolRow(undefined, lang)],
                }))
              }
              className="px-3 py-1.5 rounded-xl bg-accent text-accent-ink hover:bg-accent-strong font-semibold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
            >
              <Plus size={13} />
              <span>{t('quoteAddSpool')}</span>
            </button>
          </div>

          <div className="space-y-3">
            {state.spools.map((sp) => {
              const selectedRoll = sp.rollId ? rollsById.get(sp.rollId) : undefined;
              const effectiveGrams =
                numVal(sp.grams) + numVal(sp.wasteGrams) + numVal(sp.grams) * (numVal(sp.wastePct) / 100);
              const missingGrams =
                selectedRoll && effectiveGrams > selectedRoll.remainingWeight
                  ? effectiveGrams - selectedRoll.remainingWeight
                  : 0;

              return (
                <div
                  key={sp.rowId}
                  className="p-3.5 rounded-xl bg-surface-2/60 border border-line space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-line shrink-0"
                        style={{ backgroundColor: sp.colorHex || '#888888' }}
                      />
                      <div className="inline-flex bg-surface-1 p-0.5 rounded-lg border border-line text-[11px]">
                        <button
                          type="button"
                          onClick={() => updateSpool(sp.rowId, { mode: 'inventory' })}
                          className={`px-2 py-0.5 rounded-md cursor-pointer ${
                            sp.mode === 'inventory'
                              ? 'bg-accent text-accent-ink font-semibold'
                              : 'text-muted hover:text-text'
                          }`}
                        >
                          {t('quoteModeInventory')}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateSpool(sp.rowId, { mode: 'manual', rollId: '' })}
                          className={`px-2 py-0.5 rounded-md cursor-pointer ${
                            sp.mode === 'manual'
                              ? 'bg-accent text-accent-ink font-semibold'
                              : 'text-muted hover:text-text'
                          }`}
                        >
                          {t('quoteModeManual')}
                        </button>
                      </div>
                    </div>

                    {state.spools.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setState((p) => ({
                            ...p,
                            spools: p.spools.filter((r) => r.rowId !== sp.rowId),
                          }))
                        }
                        className="p-1 rounded-lg text-faint hover:text-crit-text hover:bg-crit-soft transition-colors cursor-pointer"
                        title={t('quoteRemoveSpool')}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    {sp.mode === 'inventory' ? (
                      <div className="sm:col-span-6">
                        <label className="label">{t('quoteSelectRoll')}</label>
                        <select
                          value={sp.rollId}
                          onChange={(e) => handleSelectInventoryRoll(sp.rowId, e.target.value)}
                          className="field text-xs"
                        >
                          <option value="">{t('quoteSelectRoll')}</option>
                          {rolls.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.brand} {getMaterialLabel(r.material, lang)} — {r.colorName} ({fmtG(r.remainingWeight, lang)})
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="sm:col-span-6">
                        <label className="label">{t('quoteMaterialName')}</label>
                        <input
                          type="text"
                          value={sp.name}
                          onChange={(e) => updateSpool(sp.rowId, { name: e.target.value })}
                          className="field text-xs"
                        />
                      </div>
                    )}

                    <div className="sm:col-span-3">
                      <label className="label">{t('quoteGrams')}</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={sp.grams}
                        onChange={(e) => updateSpool(sp.rowId, { grams: parseNumInput(e.target.value) })}
                        className="field font-mono text-xs"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="label">{t('quoteWastePct')}</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={sp.wastePct}
                        onChange={(e) => updateSpool(sp.rowId, { wastePct: parseNumInput(e.target.value) })}
                        className="field font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="label">{t('quoteCostPerGram')}</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={sp.costPerGram}
                        onChange={(e) => updateSpool(sp.rowId, { costPerGram: parseNumInput(e.target.value) })}
                        placeholder="auto"
                        className="field font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="label">{t('quoteSpoolPrice')}</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={sp.spoolPrice}
                        onChange={(e) =>
                          updateSpool(sp.rowId, {
                            spoolPrice: parseNumInput(e.target.value),
                            costPerGram: '',
                          })
                        }
                        className="field font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="label">{t('quoteSpoolWeight')}</label>
                      <input
                        type="number"
                        step="any"
                        min="1"
                        value={sp.spoolWeightGrams}
                        onChange={(e) =>
                          updateSpool(sp.rowId, {
                            spoolWeightGrams: parseNumInput(e.target.value),
                            costPerGram: '',
                          })
                        }
                        className="field font-mono text-xs"
                      />
                    </div>
                  </div>

                  {selectedRoll && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-muted">
                        {t('quoteStockAvailable', { grams: decimal(selectedRoll.remainingWeight, 1, lang) })}
                      </span>
                      {missingGrams > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-warn-soft text-warn-text border border-warn/30 flex items-center gap-1 font-medium">
                          <AlertTriangle size={12} />
                          <span>{t('quoteStockShortWarn', { grams: decimal(missingGrams, 1, lang) })}</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Tiempo, energía y máquina */}
        <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-text">
              <Zap size={16} className="text-accent-text" />
              <span>{t('quoteTimeAndEnergy')}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleSaveDefaults()}
              className="px-2.5 py-1 rounded-lg bg-surface-2 hover:bg-surface-3 border border-line text-[11px] font-medium text-text flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Check size={12} className="text-ok" />
              <span>{t('quoteSaveDefaults')}</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">{t('quoteHours')}</label>
              <input
                type="number"
                step="1"
                min="0"
                value={state.hours}
                onChange={(e) => setState((p) => ({ ...p, hours: parseNumInput(e.target.value) }))}
                className="field font-mono text-xs"
              />
            </div>
            <div>
              <label className="label">{t('quoteMinutes')}</label>
              <input
                type="number"
                step="1"
                min="0"
                max="59"
                value={state.minutes}
                onChange={(e) => setState((p) => ({ ...p, minutes: parseNumInput(e.target.value) }))}
                className="field font-mono text-xs"
              />
            </div>
            <div>
              <label className="label">{t('quoteUnits')}</label>
              <input
                type="number"
                step="1"
                min="1"
                value={state.batchUnits}
                onChange={(e) => setState((p) => ({ ...p, batchUnits: parseNumInput(e.target.value) }))}
                className="field font-mono text-xs"
              />
            </div>
          </div>

          {numVal(state.hours) === 0 && numVal(state.minutes) === 0 && (
            <div className="p-2.5 rounded-xl bg-warn-soft border border-warn/30 text-warn-text text-xs flex items-center gap-2">
              <Clock size={14} className="shrink-0" />
              <span>{t('quoteZeroTimeHint')}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="label">{t('quotePrinterPreset')}</label>
              <select
                value={state.printerPreset}
                onChange={(e) => {
                  const id = e.target.value;
                  const found = PRINTER_WATTAGE_PRESETS.find((pr) => pr.id === id);
                  setState((p) => ({
                    ...p,
                    printerPreset: id,
                    printerWattage: found && id !== 'custom' ? found.wattage : p.printerWattage,
                  }));
                }}
                className="field text-xs"
              >
                {PRINTER_WATTAGE_PRESETS.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {presetLabels[pr.id]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">{t('quotePrinterWattage')}</label>
              <input
                type="number"
                step="any"
                min="0"
                value={state.printerWattage}
                onChange={(e) =>
                  setState((p) => ({
                    ...p,
                    printerPreset: 'custom',
                    printerWattage: parseNumInput(e.target.value),
                  }))
                }
                className="field font-mono text-xs"
              />
            </div>
            <div>
              <label className="label">{t('quoteElectricityRate', { currency: settings.currency })}</label>
              <input
                type="number"
                step="any"
                min="0"
                value={state.electricityRatePerKwh}
                onChange={(e) => setState((p) => ({ ...p, electricityRatePerKwh: parseNumInput(e.target.value) }))}
                className="field font-mono text-xs"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-line/60 space-y-3">
            <label className="flex items-center gap-2 text-xs text-text font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={state.preferMachineAmortization}
                onChange={(e) => setState((p) => ({ ...p, preferMachineAmortization: e.target.checked }))}
                className="rounded border-line text-accent focus:ring-accent"
              />
              <span>{t('quoteMachineAmortizationToggle')}</span>
            </label>

            {!state.preferMachineAmortization ? (
              <div className="max-w-xs">
                <label className="label">{t('quoteMachineHourlyRate', { currency: settings.currency })}</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={state.machineHourlyRate}
                  onChange={(e) => setState((p) => ({ ...p, machineHourlyRate: parseNumInput(e.target.value) }))}
                  className="field font-mono text-xs"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="label">{t('quoteMachinePrice')}</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={state.machinePrice}
                    onChange={(e) => setState((p) => ({ ...p, machinePrice: parseNumInput(e.target.value) }))}
                    className="field font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="label">{t('quoteMachineLifespan')}</label>
                  <input
                    type="number"
                    step="any"
                    min="1"
                    value={state.machineLifespanHours}
                    onChange={(e) => setState((p) => ({ ...p, machineLifespanHours: parseNumInput(e.target.value) }))}
                    className="field font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="label">{t('quoteMaintenancePerHour')}</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={state.maintenancePerHour}
                    onChange={(e) => setState((p) => ({ ...p, maintenancePerHour: parseNumInput(e.target.value) }))}
                    className="field font-mono text-xs"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mano de obra, cargos, riesgo y precio */}
        <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-text">
            <Wrench size={16} className="text-accent-text" />
            <span>{t('quoteLaborAndFees')}</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="label">{t('quoteLaborHourlyRate', { currency: settings.currency })}</label>
              <input
                type="number"
                step="any"
                min="0"
                value={state.laborHourlyRate}
                onChange={(e) => setState((p) => ({ ...p, laborHourlyRate: parseNumInput(e.target.value) }))}
                className="field font-mono text-xs"
              />
            </div>
            <div>
              <label className="label">{t('quoteSetupMinutes')}</label>
              <input
                type="number"
                step="any"
                min="0"
                value={state.setupMinutes}
                onChange={(e) => setState((p) => ({ ...p, setupMinutes: parseNumInput(e.target.value) }))}
                className="field font-mono text-xs"
              />
            </div>
            <div>
              <label className="label">{t('quotePostProcessMinutes')}</label>
              <input
                type="number"
                step="any"
                min="0"
                value={state.postProcessMinutes}
                onChange={(e) => setState((p) => ({ ...p, postProcessMinutes: parseNumInput(e.target.value) }))}
                className="field font-mono text-xs"
              />
            </div>
            <div>
              <label className="label">{t('quoteFlatFee')}</label>
              <input
                type="number"
                step="any"
                min="0"
                value={state.flatFee}
                onChange={(e) => setState((p) => ({ ...p, flatFee: parseNumInput(e.target.value) }))}
                className="field font-mono text-xs"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={state.postProcessPerUnit}
              onChange={(e) => setState((p) => ({ ...p, postProcessPerUnit: e.target.checked }))}
              className="rounded border-line text-accent focus:ring-accent"
            />
            <span>{t('quotePostProcessPerUnit')}</span>
          </label>

          <div className="pt-3 border-t border-line/60 space-y-3">
            <div className="text-xs font-bold text-text">{t('quotePricingSection')}</div>

            {!showMarketplace && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {profitControls}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label">{t('quoteFailurePct')}</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={state.failurePct}
                  onChange={(e) => setState((p) => ({ ...p, failurePct: parseNumInput(e.target.value) }))}
                  className="field font-mono text-xs"
                />
              </div>
              <div>
                <label className="label">{t('quoteTaxPct')}</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={state.taxPct}
                  onChange={(e) => setState((p) => ({ ...p, taxPct: parseNumInput(e.target.value) }))}
                  className="field font-mono text-xs"
                />
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <label className="flex items-center gap-2 text-xs text-text font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.useTargetPrice}
                  onChange={(e) => setState((p) => ({ ...p, useTargetPrice: e.target.checked }))}
                  className="rounded border-line text-accent focus:ring-accent"
                />
                <span>{t('quoteTargetPriceToggle')}</span>
              </label>

              {state.useTargetPrice && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="label">{t('quoteTargetTotalPrice')}</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={state.targetTotalPrice}
                      onChange={(e) => setState((p) => ({ ...p, targetTotalPrice: parseNumInput(e.target.value) }))}
                      className="field font-mono text-xs"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-muted h-9 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={state.targetPriceIncludesTax}
                      onChange={(e) => setState((p) => ({ ...p, targetPriceIncludesTax: e.target.checked }))}
                      className="rounded border-line text-accent focus:ring-accent"
                    />
                    <span>{t('quoteTargetIncludesTax')}</span>
                  </label>
                </div>
              )}
            </div>

            <div>
              <label className="label">{t('quoteNotes')}</label>
              <textarea
                rows={2}
                value={state.notes}
                onChange={(e) => setState((p) => ({ ...p, notes: e.target.value }))}
                placeholder={t('quoteNotesPlaceholder')}
                className="field text-xs"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Columna derecha: resumen y exportación */}
      <div className="lg:col-span-5 min-w-0">
        <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-text">
              <Calculator size={16} className="text-accent-text" />
              <span>{t('quoteSummaryTitle')}</span>
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-surface-2 border border-line text-muted">
              {settings.currency}
            </span>
          </div>

          {pendingPrice && <p role="alert" className="text-xs text-warn">{t('quotePriceIncomplete')}</p>}
          {/* Total dla cotización */}
          <div className="p-4 rounded-xl bg-surface-2/80 border border-line space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-wider text-muted block">
              {t('quoteTotalLabel')}
            </span>
            <div
              data-testid="quote-total-output"
              className="text-3xl font-mono font-extrabold text-accent-text tabular"
            >
              {fmtMoney(result.totalWithTax, settings.currency, lang)}
            </div>
            {result.batchUnits > 1 && (
              <div className="text-xs font-mono text-muted">
                {t('quoteUnitPrice', { units: result.batchUnits })}:{' '}
                <span className="font-bold text-text">{fmtMoney(result.unitTotalWithTax, settings.currency, lang)}</span>
              </div>
            )}
          </div>

          {result.isBelowCost && (
            <div className="p-3 rounded-xl bg-crit-soft border border-crit/30 text-crit-text text-xs flex items-start gap-2 font-medium">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{t('quoteBelowCostWarn')}</span>
            </div>
          )}

          {/* Barra apilada de distribución de costos */}
          {result.productionCost > 0 && (
            <div className="space-y-1.5">
              <div className="h-2.5 w-full rounded-full overflow-hidden bg-surface-3 flex">
                <div
                  style={{ width: `${result.shares.materialPct}%` }}
                  className="bg-accent h-full"
                  title={t('quoteBreakdownMaterial', { grams: decimal(result.totalMaterialGrams, 1, lang) })}
                />
                <div
                  style={{ width: `${result.shares.machinePct}%` }}
                  className="bg-sky-400 h-full"
                  title={t('quoteBreakdownMachine')}
                />
                <div
                  style={{ width: `${result.shares.electricityPct}%` }}
                  className="bg-amber-400 h-full"
                  title={t('quoteBreakdownElectricity', { kwh: decimal(result.energyKwh, 2, lang) })}
                />
                <div
                  style={{ width: `${result.shares.laborPct}%` }}
                  className="bg-emerald-400 h-full"
                  title={t('quoteBreakdownLabor')}
                />
                <div
                  style={{ width: `${result.shares.flatFeePct}%` }}
                  className="bg-purple-400 h-full"
                  title={t('quoteBreakdownFlatFee')}
                />
                <div
                  style={{ width: `${result.shares.failurePct}%` }}
                  className="bg-rose-400 h-full"
                  title={t('quoteBreakdownFailure')}
                />
              </div>
            </div>
          )}

          {/* Desglose de costos */}
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between text-muted">
              <span>{t('quoteBreakdownMaterial', { grams: decimal(result.totalMaterialGrams, 1, lang) })}</span>
              <span className="font-mono text-text font-medium">{fmtMoney(result.materialCost, settings.currency, lang)}</span>
            </div>
            <div className="flex items-center justify-between text-muted">
              <span>{t('quoteBreakdownElectricity', { kwh: decimal(result.energyKwh, 2, lang) })}</span>
              <span className="font-mono text-text font-medium">{fmtMoney(result.electricityCost, settings.currency, lang)}</span>
            </div>
            <div className="flex items-center justify-between text-muted">
              <span>{t('quoteBreakdownMachine')}</span>
              <span className="font-mono text-text font-medium">{fmtMoney(result.machineCost, settings.currency, lang)}</span>
            </div>
            {result.laborCost > 0 && (
              <div className="flex items-center justify-between text-muted">
                <span>{t('quoteBreakdownLabor')}</span>
                <span className="font-mono text-text font-medium">{fmtMoney(result.laborCost, settings.currency, lang)}</span>
              </div>
            )}
            {result.flatFeeCost > 0 && (
              <div className="flex items-center justify-between text-muted">
                <span>{t('quoteBreakdownFlatFee')}</span>
                <span className="font-mono text-text font-medium">{fmtMoney(result.flatFeeCost, settings.currency, lang)}</span>
              </div>
            )}
            {result.failureBufferCost > 0 && (
              <div className="flex items-center justify-between text-muted">
                <span>{t('quoteBreakdownFailure')}</span>
                <span className="font-mono text-text font-medium">{fmtMoney(result.failureBufferCost, settings.currency, lang)}</span>
              </div>
            )}

            <div className="pt-2 border-t border-line flex items-center justify-between font-semibold text-text">
              <span>{t('quoteProductionCost')}</span>
              <span className="font-mono">{fmtMoney(result.productionCost, settings.currency, lang)}</span>
            </div>

            <div className="flex items-center justify-between text-muted">
              <div>
                <span className="block text-ok font-medium">{t('quoteProfitAmount')}</span>
                <span className="text-[10px] font-mono text-faint">
                  {t('quoteEffectiveMargin', {
                    markup: decimal(result.effectiveMarkupPct, 1, lang),
                    margin: decimal(result.effectiveMarginPct, 1, lang),
                  })}
                </span>
              </div>
              <span className={`font-mono font-semibold ${result.isBelowCost ? 'text-crit-text' : 'text-ok'}`}>
                {fmtMoney(result.profitAmount, settings.currency, lang)}
              </span>
            </div>

            {result.taxAmount > 0 && (
              <>
                <div className="flex items-center justify-between text-muted">
                  <span>{t('quoteSubtotal')}</span>
                  <span className="font-mono text-text">{fmtMoney(result.subtotalBeforeTax, settings.currency, lang)}</span>
                </div>
                <div className="flex items-center justify-between text-muted">
                  <span>{t('quoteTaxAmount')}</span>
                  <span className="font-mono text-text">{fmtMoney(result.taxAmount, settings.currency, lang)}</span>
                </div>
              </>
            )}
          </div>

          {/* Acciones */}
          <div className="pt-2 border-t border-line space-y-2.5">
            <button
              type="button"
              data-testid="quote-copy-btn"
              onClick={() => void handleCopyQuote()}
              className="w-full py-2 px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-line text-text font-medium text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Copy size={14} className="text-accent-text" />
              <span>{t('quoteCopyBtn')}</span>
            </button>

            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              <select
                value={state.exportFormat}
                onChange={(e) =>
                  setState((p) => ({ ...p, exportFormat: e.target.value === 'html' ? 'html' : 'txt' }))
                }
                className="field min-w-0 text-xs"
                aria-label={t('quoteExportFormatAria')}
              >
                <option value="txt">{t('quoteFormatTxt')}</option>
                <option value="html">{t('quoteFormatHtml')}</option>
              </select>

              <button
                type="button"
                data-testid="quote-save-btn"
                onClick={() => void handleSaveQuoteFile()}
                className="min-h-9 px-3.5 py-2 rounded-xl bg-accent text-accent-ink hover:bg-accent-strong font-semibold text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-all"
              >
                <Download size={14} />
                <span>{t('quoteSaveBtn')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
