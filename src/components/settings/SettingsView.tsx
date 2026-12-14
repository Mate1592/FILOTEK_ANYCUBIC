import { paletteColorName } from '../../lib/palette';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Moon,
  Sun,
  Monitor,
  Database,
  Download,
  Upload,
  FolderOpen,
  RefreshCw,
  Trash2,
  Check,
  AlertTriangle,
  Info,
  Sliders,
  DollarSign,
  ShieldCheck,
  Truck,
  Clock,
  Printer,
  Terminal,
  Copy,
  Globe,
  Sparkles,
  Heart,
  CreditCard,
  ExternalLink,
  Palette,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  DEFAULT_CUSTOM_COLORS,
  type AccentPalette,
  type ExportBundle,
  type Language,
  type ThemePref,
} from '../../shared/types';
import { useStore } from '../../store/useStore';
import { useI18n } from '../../lib/i18n';
import { api, isDesktop } from '../../lib/api';
import { rollsToCsv, parseRollsCsv } from '../../lib/export';
import { todayIso } from '../../lib/roll';

function renderInterpolated(
  text: string,
  nodes: Record<string, React.ReactNode>,
): React.ReactNode[] {
  return text.split(/(\[\[[A-Z0-9_]+\]\])/g).map((part, idx) =>
    part in nodes ? <React.Fragment key={idx}>{nodes[part]}</React.Fragment> : part,
  );
}

export function SettingsView() {
  const { t, lang } = useI18n();
  const settings = useStore((s) => s.settings);
  const setSetting = useStore((s) => s.setSetting);
  const toast = useStore((s) => s.toast);
  const clearSeed = useStore((s) => s.clearSeed);
  const loadSeed = useStore((s) => s.loadSeed);
  const mergeRolls = useStore((s) => s.mergeRolls);
  const addCustomColor = useStore((s) => s.addCustomColor);
  const deleteCustomColor = useStore((s) => s.deleteCustomColor);
  const resetCustomColors = useStore((s) => s.resetCustomColors);

  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#2255b4');

  const [dbPath, setDbPath] = useState<string>('');
  const [detectedProcesses, setDetectedProcesses] = useState<string[]>([]);
  const [scanningProcesses, setScanningProcesses] = useState<boolean>(false);

  const defaultSlicerExe = settings.companionSlicerExe || 'AnycubicSlicerNext.exe';
  const [slicerExeDraft, setSlicerExeDraft] = useState<string>(defaultSlicerExe);
  const slicerExeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slicerExeLatestRef = useRef<string>(defaultSlicerExe);
  const slicerExeDirtyRef = useRef<boolean>(false);

  const flushSlicerExe = useCallback(() => {
    if (slicerExeTimerRef.current) {
      clearTimeout(slicerExeTimerRef.current);
      slicerExeTimerRef.current = null;
    }
    if (!slicerExeDirtyRef.current) return;
    slicerExeDirtyRef.current = false;
    void useStore.getState().setSetting('companionSlicerExe', slicerExeLatestRef.current);
  }, []);

  useEffect(() => {
    if (!slicerExeDirtyRef.current) {
      const next = settings.companionSlicerExe || 'AnycubicSlicerNext.exe';
      setSlicerExeDraft(next);
      slicerExeLatestRef.current = next;
    }
  }, [settings.companionSlicerExe]);

  useEffect(() => {
    return () => {
      flushSlicerExe();
    };
  }, [flushSlicerExe]);

  React.useEffect(() => {
    api.db.path().then(setDbPath);
  }, []);

  const handleBackup = async () => {
    const res = await api.backup.create();
    if (res.ok && res.data) {
      toast({
        kind: 'success',
        title: t('settingsBackupSavedTitle'),
        body: t('settingsBackupSavedBody', { path: res.data }),
      });
    }
  };

  const handleRestore = async () => {
    const res = await api.backup.restore();
    if (res.ok && res.data) {
      toast({
        kind: 'success',
        title: t('settingsBackupRestoredTitle'),
        body: t('settingsBackupRestoredBody'),
      });
      useStore.getState().load();
    } else if (!res.ok) {
      toast({
        kind: 'error',
        title: t('settingsBackupRestoreErrTitle'),
        body: res.error,
      });
    }
  };

  const handleExportJson = async () => {
    const { rolls, usage, shopping, orders, gcodeJobs } = useStore.getState();
    const bundle: ExportBundle = {
      app: 'filoteca',
      version: 2,
      exportedAt: new Date().toISOString(),
      rolls,
      usage,
      shopping,
      orders,
      gcodeJobs,
    };
    const jsonStr = JSON.stringify(bundle, null, 2);
    const dateStr = todayIso();
    const res = await api.file.save(jsonStr, `filoteca-export-${dateStr}.json`, [
      { name: 'Filoteca JSON', extensions: ['json'] },
    ]);
    if (res.ok && res.data) {
      toast({ kind: 'success', title: t('settingsExportJsonOkTitle'), body: res.data });
    }
  };

  const handleExportCsv = async () => {
    const { rolls } = useStore.getState();
    const csvStr = rollsToCsv(rolls);
    const dateStr = todayIso();
    const res = await api.file.save(csvStr, `filoteca-rollos-${dateStr}.csv`, [
      { name: t('settingsFilterFilamentCsv'), extensions: ['csv'] },
    ]);
    if (res.ok && res.data) {
      toast({ kind: 'success', title: t('settingsExportCsvOkTitle'), body: res.data });
    }
  };

  const handleImportFile = async () => {
    const res = await api.file.open([
      { name: t('settingsFilterImportFiles'), extensions: ['json', 'csv'] },
    ]);
    if (!res.ok || !res.data) return;

    const { name, content } = res.data;
    try {
      if (name.endsWith('.json')) {
        const parsed = JSON.parse(content);
        if (parsed.rolls && Array.isArray(parsed.rolls)) {
          await mergeRolls(parsed.rolls, parsed.usage || []);
          toast({
            kind: 'success',
            title: t('settingsImportJsonOkTitle'),
            body: t('settingsImportJsonOkBody', { count: parsed.rolls.length }),
          });
        } else {
          throw new Error(t('settingsImportJsonBadErr'));
        }
      } else if (name.endsWith('.csv')) {
        const parsed = parseRollsCsv(content);
        if (parsed.length > 0) {
          await mergeRolls(parsed, []);
          toast({
            kind: 'success',
            title: t('settingsImportCsvOkTitle'),
            body: t('settingsImportCsvOkBody', { count: parsed.length }),
          });
        } else {
          throw new Error(t('settingsImportCsvBadErr'));
        }
      }
    } catch (e) {
      toast({
        kind: 'error',
        title: t('settingsImportErrTitle'),
        body: (e as Error).message,
      });
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 max-w-4xl mx-auto workbench-bg">
      {/* Cabecera */}
      <div>
        <span className="text-xs font-mono text-muted uppercase tracking-wider block">
          {t('settingsGeneralSub')}
        </span>
        <h2 className="font-display font-bold text-2xl text-text">
          {t('settingsWorkshopTitle')}
        </h2>
      </div>

      {/* Selección de tema */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-3">
        <label className="label">{t('settingsThemeSection')}</label>
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              ['system', t('tourThemeSystem'), Monitor],
              ['dark', t('tourThemeDark'), Moon],
              ['light', t('tourThemeLight'), Sun],
            ] as [ThemePref, string, React.ComponentType<{ size?: number }>][]
          ).map(([themeKey, label, Icon]) => (
            <button
              key={themeKey}
              type="button"
              onClick={() => setSetting('theme', themeKey)}
              className={`p-3.5 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                settings.theme === themeKey
                  ? 'bg-accent/15 border-accent text-accent-text font-bold shadow-xs'
                  : 'bg-surface-2 border-line text-muted hover:text-text'
              }`}
            >
              <Icon size={18} />
              <span className="text-xs">{label}</span>
            </button>
          ))}
        </div>

        <div className="pt-3 border-t border-line/60 space-y-2.5">
          <div>
            <label className="label flex items-center gap-1.5 mb-0.5">
              <Palette size={14} className="text-accent-text" />
              <span>{t('settingsAccentTitle')}</span>
            </label>
            <p className="text-xs text-muted">{t('settingsAccentDesc')}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {(
              [
                ['lime', t('accentLime'), '#c6f45e'],
                ['cyan', t('accentCyan'), '#38bdf8'],
                ['orange', t('accentOrange'), '#fb923c'],
                ['emerald', t('accentEmerald'), '#34d399'],
                ['violet', t('accentViolet'), '#a78bfa'],
                ['amber', t('accentAmber'), '#fbbf24'],
              ] as [AccentPalette, string, string][]
            ).map(([paletteKey, label, swatchHex]) => {
              const active = (settings.accentPalette || 'lime') === paletteKey;
              return (
                <button
                  key={paletteKey}
                  type="button"
                  data-testid={`settings-accent-${paletteKey}`}
                  onClick={() => setSetting('accentPalette', paletteKey)}
                  className={`px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-accent/15 border-accent text-accent-text font-bold shadow-xs'
                      : 'bg-surface-2 border-line text-muted hover:text-text'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0 shadow-xs"
                      style={{ backgroundColor: swatchHex }}
                    />
                    <span className="text-xs truncate">{label}</span>
                  </span>
                  {active && <Check size={14} className="shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Idioma y Tour de bienvenida */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
        <div>
          <label className="label flex items-center gap-1.5">
            <Globe size={16} className="text-accent-text" />
            <span>{t('settingsLanguageSection')}</span>
          </label>
          <p className="text-xs text-muted mt-0.5">
            {t('settingsLanguageSectionDesc')}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {(
            [
              { code: 'es', label: 'Español', flag: '🇨🇴' },
              { code: 'en', label: 'English', flag: '🇺🇸' },
              { code: 'pt', label: 'Português', flag: '🇧🇷' },
              { code: 'it', label: 'Italiano', flag: '🇮🇹' },
              { code: 'de', label: 'Deutsch', flag: '🇩🇪' },
              { code: 'fr', label: 'Français', flag: '🇫🇷' },
            ] as { code: Language; label: string; flag: string }[]
          ).map((l) => (
            <button
              key={l.code}
              type="button"
              data-testid={`settings-language-${l.code}`}
              onClick={() => setSetting('language', l.code as Language)}
              className={`p-3 rounded-xl border flex items-center justify-center gap-2 transition-all cursor-pointer ${
                (settings.language || 'es') === l.code
                  ? 'bg-accent/15 border-accent text-accent-text font-bold shadow-xs'
                  : 'bg-surface-2 border-line text-muted hover:text-text'
              }`}
            >
              <span>{l.flag}</span>
              <span className="text-xs">{l.label}</span>
            </button>
          ))}
        </div>

        <div className="pt-3 border-t border-line/60 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-text block">{t('settingsTourTitle')}</span>
            <span className="text-[11px] text-faint">
              {t('settingsTourDesc')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSetting('onboardingCompleted', false);
              toast({ kind: 'info', title: t('settingsTourResetToastTitle'), body: t('settingsTourResetToastBody') });
            }}
            className="px-3.5 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-xs font-medium text-text border border-line transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles size={14} className="text-accent-text" />
            <span>{t('settingsRepeatTourBtn')}</span>
          </button>
        </div>
      </div>

      {/* Paleta de Colores del Taller */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-text font-bold text-sm">
            <Palette size={16} className="text-accent-text" />
            <span>{t('settingsPaletteTitle')}</span>
          </div>
          <button
            type="button"
            onClick={() => resetCustomColors()}
            className="text-[11px] text-faint hover:text-crit-text flex items-center gap-1 transition-colors cursor-pointer"
            title={t('settingsPaletteResetTitle')}
          >
            <RotateCcw size={12} />
            <span>{t('settingsPaletteResetBtn')}</span>
          </button>
        </div>

        <p className="text-xs text-muted leading-relaxed">
          {t('settingsPaletteDesc')}
        </p>

        {/* Formulario para añadir color */}
        <div className="p-3.5 rounded-xl bg-surface-2/60 border border-line flex flex-wrap sm:flex-nowrap items-center gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <input
              type="color"
              value={newColorHex}
              onChange={(e) => setNewColorHex(e.target.value)}
              className="swatch"
              title={t('settingsPalettePickColor')}
            />
            <input
              type="text"
              value={newColorHex}
              onChange={(e) => setNewColorHex(e.target.value)}
              className="field font-mono text-xs uppercase w-24 shrink-0"
              placeholder="#RRGGBB"
            />
          </div>

          <input
            type="text"
            value={newColorName}
            onChange={(e) => setNewColorName(e.target.value)}
            placeholder={t('settingsPaletteNamePlaceholder')}
            className="field flex-1"
            onKeyDown={async (e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (!newColorName.trim()) return;
                await addCustomColor({ name: newColorName.trim(), hex: newColorHex });
                setNewColorName('');
              }
            }}
          />

          <button
            type="button"
            onClick={async () => {
              if (!newColorName.trim()) {
                toast({ kind: 'warn', title: t('settingsPaletteMissingNameTitle'), body: t('settingsPaletteMissingNameBody') });
                return;
              }
              await addCustomColor({ name: newColorName.trim(), hex: newColorHex });
              setNewColorName('');
            }}
            className="px-4 py-2 rounded-xl bg-accent text-accent-ink hover:bg-accent-strong text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs shrink-0 cursor-pointer"
          >
            <Plus size={14} />
            <span>{t('settingsPaletteAddBtn')}</span>
          </button>
        </div>

        {/* Grilla de colores */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 pt-1">
          {((settings.customColors && settings.customColors.length > 0) ? settings.customColors : DEFAULT_CUSTOM_COLORS).map((c) => (
            <div
              key={c.id || c.hex}
              className="flex items-center justify-between p-2.5 rounded-xl bg-surface-2 border border-line hover:border-line-strong transition-all group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-5 h-5 rounded-lg border border-line shrink-0 shadow-2xs"
                  style={{ backgroundColor: c.hex }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-text truncate" title={paletteColorName(c, lang)}>
                    {paletteColorName(c, lang)}
                  </div>
                  <div className="font-mono text-[10px] text-faint uppercase">
                    {c.hex}
                  </div>
                </div>
              </div>

              {((settings.customColors && settings.customColors.length > 0) ? settings.customColors : DEFAULT_CUSTOM_COLORS).length > 1 && (
                <button
                  type="button"
                  onClick={() => c.id && deleteCustomColor(c.id)}
                  className="p-1 rounded-md text-faint hover:text-crit-text hover:bg-crit/10 transition-colors opacity-0 group-hover:opacity-100 cursor-pointer"
                  title={t('settingsPaletteDeleteTitle', { name: paletteColorName(c, lang) })}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Umbrales de existencias */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-text font-bold text-sm">
          <Sliders size={16} className="text-accent-text" />
          <span>{t('settingsThresholdsTitle')}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl bg-surface-2/60 border border-line">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-warn-text flex items-center gap-1.5">
                <AlertTriangle size={14} />
                <span>{t('settingsThresholdLowTitle')}</span>
              </span>
              <span className="font-mono text-xs font-bold text-text">
                {settings.lowThreshold}%
              </span>
            </div>
            <input
              type="range"
              min="10"
              max="40"
              step="5"
              value={settings.lowThreshold}
              onChange={(e) => setSetting('lowThreshold', parseInt(e.target.value))}
              className="w-full accent-warn cursor-pointer"
            />
            <span className="text-[11px] text-faint block mt-1">
              {t('settingsThresholdLowDesc')}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-2/60 border border-line">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-crit-text flex items-center gap-1.5">
                <AlertTriangle size={14} />
                <span>{t('settingsThresholdCritTitle')}</span>
              </span>
              <span className="font-mono text-xs font-bold text-text">
                {settings.criticalThreshold}%
              </span>
            </div>
            <input
              type="range"
              min="5"
              max="20"
              step="1"
              value={settings.criticalThreshold}
              onChange={(e) => setSetting('criticalThreshold', parseInt(e.target.value))}
              className="w-full accent-crit cursor-pointer"
            />
            <span className="text-[11px] text-faint block mt-1">
              {t('settingsThresholdCritDesc')}
            </span>
          </div>
        </div>
      </div>

      {/* Reabastecimiento */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-text font-bold text-sm">
          <Truck size={16} className="text-accent-text" />
          <span>{t('settingsReplenishTitle')}</span>
        </div>

        <p className="text-xs text-muted leading-relaxed">
          {t('settingsReplenishDesc')}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl bg-surface-2/60 border border-line space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text flex items-center gap-1.5">
                <Clock size={14} className="text-muted" />
                <span>{t('settingsDeliveryDaysLabel')}</span>
              </span>
              <span className="font-mono text-xs font-bold text-accent-text">
                {(settings.defaultDeliveryDays ?? 6) === 1
                  ? t('daysCountOne', { count: 1 })
                  : t('settingsDaysCount', { days: settings.defaultDeliveryDays ?? 6 })}
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="30"
              step="1"
              value={settings.defaultDeliveryDays ?? 6}
              onChange={(e) => setSetting('defaultDeliveryDays', parseInt(e.target.value))}
              className="w-full accent-accent cursor-pointer"
            />
            <span className="text-[11px] text-faint block">
              {t('settingsDeliveryDaysDesc')}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-2/60 border border-line space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-ok" />
                <span>{t('settingsSafetyMarginLabel')}</span>
              </span>
              <span className="font-mono text-xs font-bold text-ok">
                {(settings.defaultSafetyMarginDays ?? 2) === 1
                  ? t('daysCountOne', { count: 1 })
                  : t('settingsDaysCount', { days: settings.defaultSafetyMarginDays ?? 2 })}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="15"
              step="1"
              value={settings.defaultSafetyMarginDays ?? 2}
              onChange={(e) => setSetting('defaultSafetyMarginDays', parseInt(e.target.value))}
              className="w-full accent-ok cursor-pointer"
            />
            <span className="text-[11px] text-faint block">
              {t('settingsSafetyMarginDesc')}
            </span>
          </div>
        </div>
      </div>

      {/* Integración con Anycubic Slicer Next y otros laminadores */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-text font-bold text-sm">
            <Printer size={16} className="text-accent-text" />
            <span>{t('settingsSlicerTitle')}</span>
          </div>
          <span className="px-2 py-0.5 rounded-md bg-accent/15 border border-accent/30 text-accent-text text-[10px] font-mono uppercase tracking-wider font-bold">
            {t('settingsSlicerBadgeAuto')}
          </span>
        </div>

        <p className="text-xs text-muted leading-relaxed">
          {t('settingsSlicerDesc')}
        </p>

        {/* Modo Acompañante */}
        <div className="p-4 rounded-xl bg-surface-2/60 border border-line space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-accent" />
              <span className="text-xs font-bold text-text">{t('settingsCompanionTitle')}</span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.companionModeEnabled !== false}
                onChange={(e) => setSetting('companionModeEnabled', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-surface-3 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent"></div>
            </label>
          </div>

          <p className="text-xs text-muted leading-relaxed">
            {t('settingsCompanionDesc')}
          </p>

          <div className="space-y-3 pt-2 border-t border-line/60">
            <div>
              <span className="text-xs font-medium text-text block mb-1">{t('settingsCompanionExeLabel')}</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={slicerExeDraft}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSlicerExeDraft(val);
                    slicerExeLatestRef.current = val;
                    slicerExeDirtyRef.current = true;
                    if (slicerExeTimerRef.current) clearTimeout(slicerExeTimerRef.current);
                    slicerExeTimerRef.current = setTimeout(() => {
                      flushSlicerExe();
                    }, 350);
                  }}
                  onBlur={() => flushSlicerExe()}
                  placeholder="AnycubicSlicerNext.exe"
                  className="field flex-1 font-mono text-xs text-text bg-surface-1"
                />
                <button
                  type="button"
                  onClick={async () => {
                    setScanningProcesses(true);
                    try {
                      const res = await api.companion.listProcesses();
                      if (res.ok && res.data.length > 0) {
                        setDetectedProcesses(res.data);
                        toast({
                          kind: 'success',
                          title: t('settingsCompanionFoundTitle'),
                          body: t('settingsCompanionFoundBody', { list: res.data.join(', ') }),
                        });
                      } else {
                        toast({
                          kind: 'info',
                          title: t('settingsCompanionNoneTitle'),
                          body: t('settingsCompanionNoneBody'),
                        });
                      }
                    } finally {
                      setScanningProcesses(false);
                    }
                  }}
                  disabled={scanningProcesses}
                  className="px-3 py-2 rounded-xl bg-surface-3 hover:bg-surface-2 border border-line text-xs font-semibold text-text shrink-0 cursor-pointer transition-colors"
                >
                  {scanningProcesses ? t('settingsCompanionScanningBtn') : t('settingsCompanionDetectBtn')}
                </button>
              </div>

              {detectedProcesses.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="text-[11px] text-faint">{t('settingsCompanionDetectedLabel')}</span>
                  {detectedProcesses.map((proc) => (
                    <button
                      key={proc}
                      type="button"
                      onClick={() => {
                        if (slicerExeTimerRef.current) {
                          clearTimeout(slicerExeTimerRef.current);
                          slicerExeTimerRef.current = null;
                        }
                        slicerExeDirtyRef.current = false;
                        slicerExeLatestRef.current = proc;
                        setSlicerExeDraft(proc);
                        void setSetting('companionSlicerExe', proc);
                      }}
                      className="px-2 py-0.5 rounded-lg bg-accent/15 text-accent-text border border-accent/30 text-[11px] font-mono hover:bg-accent/25 transition-all cursor-pointer"
                    >
                      {proc}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Opciones del modo acompañante */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={settings.companionAutoOpen !== false}
                  onChange={(e) => setSetting('companionAutoOpen', e.target.checked)}
                  className="mt-0.5 rounded border-line text-accent focus:ring-accent"
                />
                <div>
                  <span className="font-semibold text-text block">{t('settingsCompanionAutoOpenTitle')}</span>
                  <span className="text-faint text-[11px]">{t('settingsCompanionAutoOpenDesc')}</span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={settings.companionPromptOnExit !== false}
                  onChange={(e) => setSetting('companionPromptOnExit', e.target.checked)}
                  className="mt-0.5 rounded border-line text-accent focus:ring-accent"
                />
                <div>
                  <span className="font-semibold text-text block">{t('settingsCompanionPromptTitle')}</span>
                  <span className="text-faint text-[11px]">{t('settingsCompanionPromptDesc')}</span>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Ingestión nativa y carpeta vigilada */}
        <div className="p-4 rounded-xl bg-surface-2/60 border border-line space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-text flex items-center gap-1.5">
              <FolderOpen size={14} className="text-accent-text" />
              <span>{t('settingsWatchTitle')}</span>
            </span>
            <span className="text-[10px] font-mono text-ok flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              <Check size={12} /> {t('settingsWatchBadgeActive')}
            </span>
          </div>
          <p className="text-xs text-muted">
            {renderInterpolated(
              t('settingsWatchDesc', { slicer1: '[[S1]]', slicer2: '[[S2]]' }),
              {
                '[[S1]]': <code className="text-accent-text font-mono text-[11px]">Anycubic Slicer Next</code>,
                '[[S2]]': <code className="text-accent-text font-mono text-[11px]">OrcaSlicer</code>,
              },
            )}
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              readOnly
              value={settings.watchedGcodeFolder || ''}
              placeholder={t('settingsWatchPlaceholder')}
              className="field flex-1 font-mono text-xs text-muted bg-surface-1 select-all"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  const res = await api.file.selectFolder();
                  if (res && res.ok && res.data) {
                    await setSetting('watchedGcodeFolder', res.data);
                    toast({
                      kind: 'success',
                      title: t('settingsWatchSetTitle'),
                      body: t('settingsWatchSetBody', { path: res.data }),
                    });
                  }
                }}
                className="px-3.5 py-2 rounded-xl bg-surface-3 hover:bg-surface-2 border border-line text-xs font-semibold text-text flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                <FolderOpen size={14} className="text-muted" />
                <span>{t('settingsWatchBrowseBtn')}</span>
              </button>
              {settings.watchedGcodeFolder && (
                <button
                  type="button"
                  onClick={async () => {
                    await setSetting('watchedGcodeFolder', '');
                    toast({
                      kind: 'info',
                      title: t('settingsWatchDisabledTitle'),
                      body: t('settingsWatchDisabledBody'),
                    });
                  }}
                  className="px-3 py-2 rounded-xl bg-surface-3 hover:bg-crit-soft hover:text-crit-text border border-line text-xs text-muted transition-colors cursor-pointer"
                  title={t('settingsWatchDisableTitle')}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Opción 2: script de posprocesado */}
        <div className="p-4 rounded-xl bg-surface-2/60 border border-line space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-text flex items-center gap-1.5">
              <Terminal size={14} className="text-accent-text" />
              <span>{t('settingsPostProcTitle')}</span>
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-accent/20 text-accent-text font-bold">
              {t('settingsPostProcBadge')}
            </span>
          </div>

          <p className="text-xs text-muted leading-relaxed">
            {renderInterpolated(
              t('settingsPostProcDesc', { s1: '[[S1]]', s2: '[[S2]]', s3: '[[S3]]', s4: '[[S4]]' }),
              {
                '[[S1]]': <strong>Anycubic Slicer Next</strong>,
                '[[S2]]': <strong>OrcaSlicer</strong>,
                '[[S3]]': <strong>Bambu Studio</strong>,
                '[[S4]]': <strong>PrusaSlicer</strong>,
              },
            )}
          </p>

          <ol className="text-xs text-muted space-y-1.5 list-decimal list-inside pl-1">
            <li>
              {renderInterpolated(t('settingsPostProcStep1', { bold: '[[BOLD]]' }), {
                '[[BOLD]]': <strong>{t('settingsPostProcStep1Bold')}</strong>,
              })}
            </li>
            <li>
              {renderInterpolated(
                t('settingsPostProcStep2', { bold1: '[[BOLD1]]', bold2: '[[BOLD2]]' }),
                {
                  '[[BOLD1]]': <strong>{t('settingsPostProcStep2Bold1')}</strong>,
                  '[[BOLD2]]': <strong>{t('settingsPostProcStep2Bold2')}</strong>,
                },
              )}
            </li>
            <li>{t('settingsPostProcStep3')}</li>
          </ol>

          <div className="relative group">
            <pre className="p-3 rounded-xl bg-surface-1 border border-line font-mono text-[11px] text-accent-text overflow-x-auto whitespace-pre-wrap select-all">
              filoteca.exe --importar-gcode "[output_filepath]"
            </pre>
            <button
              type="button"
              onClick={() => {
                const cmd = `filoteca.exe --importar-gcode "[output_filepath]"`;
                navigator.clipboard.writeText(cmd);
                toast({
                  kind: 'success',
                  title: t('settingsPostProcCopiedTitle'),
                  body: t('settingsPostProcCopiedBody'),
                });
              }}
              className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-surface-2 hover:bg-accent hover:text-accent-ink border border-line text-[11px] font-medium flex items-center gap-1 text-muted transition-all cursor-pointer shadow-xs"
            >
              <Copy size={12} />
              <span>{t('settingsCopyBtn')}</span>
            </button>
          </div>
          <span className="text-[11px] text-faint block">
            {t('settingsPostProcWinNote')} <code className="font-mono text-muted">%LOCALAPPDATA%\Programs\filoteca\Filoteca.exe --importar-gcode "[output_filepath]"</code>
          </span>
        </div>

        {/* Opción 3: arrastrar y soltar */}
        <div className="p-3.5 rounded-xl bg-surface-2/40 border border-line flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="text-base">🎯</span>
            <span className="text-muted">
              <strong>{t('settingsDragDropTitle')}</strong> {t('settingsDragDropBodyPre')}
              <code className="font-mono text-text">.gcode</code>
              {t('dropOverlayDescMid')}
              <code className="font-mono text-text">.3mf</code>
              {t('settingsDragDropBodyPost')}
            </span>
          </div>
        </div>

        {/* Activación del registro automático */}
        <div className="flex items-center justify-between pt-1">
          <div>
            <span className="text-xs font-bold text-text block">{t('settingsAutoLogTitle')}</span>
            <span className="text-[11px] text-faint block">
              {t('settingsAutoLogDesc')}
            </span>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={!!settings.autoLogGcode}
              onChange={(e) => setSetting('autoLogGcode', e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-surface-3 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent"></div>
          </label>
        </div>
      </div>

      {/* Bandeja del sistema */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-text font-bold text-sm">
            <Monitor size={16} className="text-accent-text" />
            <span>{t('settingsTrayTitle')}</span>
          </div>
          {!isDesktop && (
            <span className="text-[11px] text-faint font-mono">{t('settingsTrayBrowserNote')}</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="p-3.5 rounded-xl bg-surface-2/60 border border-line flex items-start justify-between gap-3 cursor-pointer">
            <div>
              <span className="text-xs font-semibold text-text block">{t('settingsTrayEnabledLabel')}</span>
              <span className="text-[11px] text-faint block mt-0.5">{t('settingsTrayEnabledDesc')}</span>
            </div>
            <input
              type="checkbox"
              data-testid="settings-tray-enabled"
              checked={!!settings.trayEnabled}
              onChange={(e) => {
                const enabled = e.target.checked;
                const nextCloseToTray = enabled ? !!settings.closeToTray : false;
                void setSetting('trayEnabled', enabled);
                if (!enabled && settings.closeToTray) {
                  void setSetting('closeToTray', false);
                }
                api.win.setTray(enabled, nextCloseToTray);
              }}
              className="mt-0.5 rounded border-line text-accent focus:ring-accent cursor-pointer"
            />
          </label>

          <label
            className={`p-3.5 rounded-xl bg-surface-2/60 border border-line flex items-start justify-between gap-3 ${
              settings.trayEnabled ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
            }`}
          >
            <div>
              <span className="text-xs font-semibold text-text block">{t('settingsCloseToTrayLabel')}</span>
              <span className="text-[11px] text-faint block mt-0.5">{t('settingsCloseToTrayDesc')}</span>
            </div>
            <input
              type="checkbox"
              data-testid="settings-close-to-tray"
              disabled={!settings.trayEnabled}
              checked={!!settings.trayEnabled && !!settings.closeToTray}
              onChange={(e) => {
                const closeToTray = e.target.checked;
                void setSetting('closeToTray', closeToTray);
                api.win.setTray(!!settings.trayEnabled, closeToTray);
              }}
              className="mt-0.5 rounded border-line text-accent focus:ring-accent cursor-pointer disabled:cursor-not-allowed"
            />
          </label>
        </div>
      </div>

      {/* Moneda */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-text font-bold text-sm">
          <DollarSign size={16} className="text-ok" />
          <span>{t('settingsCurrencySectionTitle')}</span>
        </div>

        <p className="text-xs text-muted">
          {t('settingsCurrencyDesc')}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {['COP', 'USD', 'EUR', 'BRL', 'MXN', 'ARS', '$'].map((curr) => (
            <button
              key={curr}
              type="button"
              data-testid={`settings-currency-${curr}`}
              onClick={() => setSetting('currency', curr)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer ${
                settings.currency === curr
                  ? 'bg-accent text-accent-ink border-accent-strong shadow-xs'
                  : 'bg-surface-2 text-muted border-line hover:text-text'
              }`}
            >
              {curr === 'COP' ? t('settingsCurrencyCop') : curr === 'BRL' ? t('settingsCurrencyBrl') : curr}
            </button>
          ))}
          <input
            type="text"
            maxLength={6}
            value={settings.currency}
            onChange={(e) => setSetting('currency', e.target.value.toUpperCase())}
            className="field font-mono text-xs max-w-[90px] text-center"
            placeholder={t('settingsCurrencyOtherPlaceholder')}
          />
        </div>
      </div>

      {/* Copia y restauración de la base de datos */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-text font-bold text-sm">
          <Database size={16} className="text-accent-text" />
          <span>{t('settingsDbTitle')}</span>
        </div>

        <p className="text-xs text-muted leading-relaxed">
          {t('settingsDbDesc')}
        </p>

        {dbPath && (
          <div className="p-3 rounded-xl bg-surface-2/60 border border-line flex items-center justify-between text-xs">
            <div className="truncate mr-2">
              <span className="text-faint block text-[10px] uppercase font-mono">{t('settingsDbPathLabel')}</span>
              <span className="font-mono text-text select-all">{dbPath}</span>
            </div>
            {isDesktop && (
              <button
                type="button"
                onClick={() => api.win.openDataFolder()}
                className="p-1.5 rounded-lg text-muted hover:text-text hover:bg-surface-3 transition-colors shrink-0"
                title={t('settingsDbOpenFolderTitle')}
              >
                <FolderOpen size={16} />
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleBackup}
            className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text border border-line font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <Download size={14} className="text-muted" />
            <span>{t('settingsDbBackupBtn')}</span>
          </button>

          <button
            type="button"
            onClick={handleRestore}
            className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text border border-line font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <Upload size={14} className="text-muted" />
            <span>{t('settingsDbRestoreBtn')}</span>
          </button>
        </div>
      </div>

      {/* Importación y exportación JSON / CSV */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-text font-bold text-sm">
          <Download size={16} className="text-accent-text" />
          <span>{t('settingsDataSectionTitle')}</span>
        </div>

        <p className="text-xs text-muted">
          {t('settingsDataSectionDesc')}
        </p>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleExportJson}
            className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text border border-line font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <Download size={14} className="text-muted" />
            <span>{t('settingsExportJsonBtn')}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text border border-line font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <Download size={14} className="text-muted" />
            <span>{t('settingsExportCsvBtn')}</span>
          </button>

          <button
            type="button"
            onClick={handleImportFile}
            className="px-4 py-2 rounded-xl bg-accent text-accent-ink hover:bg-accent-strong font-semibold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-xs"
          >
            <Upload size={14} />
            <span>{t('settingsImportFileBtn')}</span>
          </button>
        </div>
      </div>

      {/* Gestión de los datos de ejemplo */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-text font-bold text-sm">
          <RefreshCw size={16} className="text-muted" />
          <span>{t('settingsSeedTitle')}</span>
        </div>

        <p className="text-xs text-muted">
          {t('settingsSeedDesc')}
        </p>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => loadSeed()}
            className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text border border-line font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <RefreshCw size={14} className="text-muted" />
            <span>{t('settingsSeedReloadBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => clearSeed()}
            className="px-4 py-2 rounded-xl bg-crit-soft text-crit-text hover:bg-crit/20 border border-crit/20 font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <Trash2 size={14} />
            <span>{t('settingsSeedClearBtn')}</span>
          </button>
        </div>
      </div>

      {/* Ayuda y donaciones */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-crit/15 text-crit-text flex items-center justify-center shrink-0">
            <Heart size={16} className="fill-crit/20 text-crit" />
          </div>
          <div>
            <span className="text-sm font-bold text-text block">
              {t('settingsSupportTitle')}
            </span>
            <span className="text-xs text-muted">
              {t('settingsSupportDesc')}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => api.win.openExternal('https://checkout.wompi.co/l/miKi8F')}
            className="p-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-line hover:border-line-strong transition-all flex items-center justify-between text-left group cursor-pointer shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-accent/15 text-accent-text flex items-center justify-center shrink-0">
                <CreditCard size={16} />
              </div>
              <div>
                <div className="text-xs font-semibold text-text group-hover:text-accent-text transition-colors">
                  {t('donateWompi')}
                </div>
                <div className="text-[11px] text-faint">
                  {t('donateWompiMethods')}
                </div>
              </div>
            </div>
            <ExternalLink size={14} className="text-muted group-hover:text-text transition-colors shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => api.win.openExternal('https://paypal.me/matec15')}
            className="p-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-line hover:border-line-strong transition-all flex items-center justify-between text-left group cursor-pointer shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-500/15 text-blue-400 flex items-center justify-center shrink-0">
                <Globe size={16} />
              </div>
              <div>
                <div className="text-xs font-semibold text-text group-hover:text-accent-text transition-colors">
                  {t('donatePayPal')}
                </div>
                <div className="text-[11px] text-faint">
                  {t('donatePayPalMethods')}
                </div>
              </div>
            </div>
            <ExternalLink size={14} className="text-muted group-hover:text-text transition-colors shrink-0" />
          </button>
        </div>
      </div>

      {/* Información al pie */}
      <div
        data-testid="settings-version-footer"
        className="pt-2 text-center text-xs text-faint font-mono"
      >
        Filoteca v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.0.0'} · {t('developedBy')} · {t('settingsVersionOffline')}
        <p className="mt-1 font-sans text-muted">{t('contributorThanks')}</p>
      </div>
    </div>
  );
}
