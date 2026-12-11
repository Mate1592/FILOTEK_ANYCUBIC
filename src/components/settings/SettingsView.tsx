import { message } from '../../shared/messages';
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
} from 'lucide-react';
import type { ExportBundle, ThemePref } from '../../shared/types';
import { useStore } from '../../store/useStore';
import { useI18n } from '../../lib/i18n';
import { api, isDesktop } from '../../lib/api';
import { rollsToCsv, parseRollsCsv } from '../../lib/export';
import { sanitizeRoll, todayIso } from '../../lib/roll';

export function SettingsView() {
  const { t } = useI18n();
  const settings = useStore((s) => s.settings);
  const setSetting = useStore((s) => s.setSetting);
  const rolls = useStore((s) => s.rolls);
  const usage = useStore((s) => s.usage);
  const shopping = useStore((s) => s.shopping);
  const toast = useStore((s) => s.toast);
  const clearSeed = useStore((s) => s.clearSeed);
  const loadSeed = useStore((s) => s.loadSeed);
  const replaceAll = useStore((s) => s.replaceAll);
  const mergeRolls = useStore((s) => s.mergeRolls);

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
        title: message('SettingsView_backup_saved'),
        body: message('SettingsView_file_saved_to', { v1: res.data }),
      });
    }
  };

  const handleRestore = async () => {
    const res = await api.backup.restore();
    if (res.ok && res.data) {
      toast({
        kind: 'success',
        title: message('SettingsView_backup_restored'),
        body: message('SettingsView_the_database_was_restored_successfully'),
      });
      useStore.getState().load();
    } else if (!res.ok) {
      toast({
        kind: 'error',
        title: message('SettingsView_restore_error'),
        body: res.error,
      });
    }
  };

  const handleExportJson = async () => {
    const orders = useStore.getState().orders;
    const gcodeJobs = useStore.getState().gcodeJobs;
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
      toast({ kind: 'success', title: message('SettingsView_export_completed'), body: res.data });
    }
  };

  const handleExportCsv = async () => {
    const csvStr = rollsToCsv(rolls);
    const dateStr = todayIso();
    const res = await api.file.save(csvStr, `filoteca-rollos-${dateStr}.csv`, [
      { name: message('SettingsView_filament_csv'), extensions: ['csv'] },
    ]);
    if (res.ok && res.data) {
      toast({ kind: 'success', title: message('SettingsView_csv_exported'), body: res.data });
    }
  };

  const handleImportFile = async () => {
    const res = await api.file.open([
      { name: message('SettingsView_compatible_files_json_csv'), extensions: ['json', 'csv'] },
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
            title: message('SettingsView_import_successful'),
            body: message('SettingsView_imported_spools_from_the_json_file', { v1: parsed.rolls.length }),
          });
        } else {
          throw new Error(message('SettingsView_unrecognized_json_format'));
        }
      } else if (name.endsWith('.csv')) {
        const parsed = parseRollsCsv(content);
        if (parsed.length > 0) {
          await mergeRolls(parsed, []);
          toast({
            kind: 'success',
            title: message('SettingsView_csv_import_successful'),
            body: message('SettingsView_added_spools_from_the_csv_file', { v1: parsed.length }),
          });
        } else {
          throw new Error(message('SettingsView_no_valid_rows_found_in_the_csv'));
        }
      }
    } catch (e) {
      toast({
        kind: 'error',
        title: message('SettingsView_import_error'),
        body: (e as Error).message,
      });
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 max-w-4xl mx-auto workbench-bg">
      {/* Header */}
      <div>
        <span className="text-xs font-mono text-muted uppercase tracking-wider block">{message('SettingsView_general_settings')}</span>
        <h2 className="font-display font-bold text-2xl text-text">{message('SettingsView_workshop_settings')}</h2>
      </div>

      {/* Theme selection */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-3">
        <label className="label">{message('SettingsView_interface_theme')}</label>
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              ['system', 'Sistema', Monitor],
              ['dark', 'Modo Oscuro', Moon],
              ['light', 'Modo Claro', Sun],
            ] as [ThemePref, string, any][]
          ).map(([t, label, Icon]) => (
            <button
              key={t}
              type="button"
              onClick={() => setSetting('theme', t)}
              className={`p-3.5 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                settings.theme === t
                  ? 'bg-accent/15 border-accent text-accent-text font-bold shadow-xs'
                  : 'bg-surface-2 border-line text-muted hover:text-text'
              }`}
            >
              <Icon size={18} />
              <span className="text-xs">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Idioma y Tour de bienvenida */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
        <div>
          <label className="label flex items-center gap-1.5">
            <Globe size={16} className="text-accent-text" />
            <span>{message('SettingsView_interface_language')}</span>
          </label>
          <p className="text-xs text-muted mt-0.5">{message('SettingsView_choose_the_primary_language_for_the_workshop')}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { code: 'es', label: 'Español', flag: '🇨🇴' },
            { code: 'en', label: 'English', flag: '🇺🇸' },
            { code: 'pt', label: 'Português', flag: '🇧🇷' },
            { code: 'it', label: 'Italiano', flag: '🇮🇹' },
          ].map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setSetting('language', l.code as any)}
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
            <span className="text-xs font-medium text-text block">{message('SettingsView_interactive_welcome_tour')}</span>
            <span className="text-[11px] text-faint">{message('SettingsView_replay_the_step_by_step_introduction_whenever')}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSetting('onboardingCompleted', false);
              toast({ kind: 'info', title: message('SettingsView_tour_restarted'), body: message('SettingsView_showing_welcome_guide') });
            }}
            className="px-3.5 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-xs font-medium text-text border border-line transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles size={14} className="text-accent-text" />
            <span>{message('SettingsView_restart_tour')}</span>
          </button>
        </div>
      </div>

      {/* Stock thresholds */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-text font-bold text-sm">
          <Sliders size={16} className="text-accent-text" />
          <span>{message('SettingsView_filament_alert_thresholds')}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl bg-surface-2/60 border border-line">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-warn-text flex items-center gap-1.5">
                <AlertTriangle size={14} />
                <span>{message('SettingsView_low_stock_reserve')}</span>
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
            <span className="text-[11px] text-faint block mt-1">{message('SettingsView_the_spool_shows_an_amber_ring_and')}</span>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-2/60 border border-line">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-crit-text flex items-center gap-1.5">
                <AlertTriangle size={14} />
                <span>{message('SettingsView_critical_stock')}</span>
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
            <span className="text-[11px] text-faint block mt-1">{message('SettingsView_pulsing_indicator_and_prominent_warning_to_prevent')}</span>
          </div>
        </div>
      </div>

      {/* Reabastecimiento */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-text font-bold text-sm">
          <Truck size={16} className="text-accent-text" />
          <span>{message('SettingsView_restocking_times_global')}</span>
        </div>

        <p className="text-xs text-muted leading-relaxed">{message('SettingsView_default_settings_for_calculating_purchase_deadlines_and')}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl bg-surface-2/60 border border-line space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text flex items-center gap-1.5">
                <Clock size={14} className="text-muted" />
                <span>{message('SettingsView_typical_delivery_time')}</span>
              </span>
              <span className="font-mono text-xs font-bold text-accent-text">
                {settings.defaultDeliveryDays ?? 6}{message('RollDetailModal_days')}</span>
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
            <span className="text-[11px] text-faint block">{message('SettingsView_days_from_ordering_to_delivery_6_days')}</span>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-2/60 border border-line space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-ok" />
                <span>{message('SettingsView_safety_margin')}</span>
              </span>
              <span className="font-mono text-xs font-bold text-ok">
                {settings.defaultSafetyMarginDays ?? 2}{message('RollDetailModal_days')}</span>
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
            <span className="text-[11px] text-faint block">{message('SettingsView_extra_days_to_allow_for_shipping_delays')}</span>
          </div>
        </div>
      </div>

      {/* Anycubic Slicer Next / Slicer Integration */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-text font-bold text-sm">
            <Printer size={16} className="text-accent-text" />
            <span>{message('SettingsView_connect_to_anycubic_slicer_next_and_other')}</span>
          </div>
          <span className="px-2 py-0.5 rounded-md bg-accent/15 border border-accent/30 text-accent-text text-[10px] font-mono uppercase tracking-wider font-bold">{message('SettingsView_automatic')}</span>
        </div>

        <p className="text-xs text-muted leading-relaxed">{message('SettingsView_automatically_capture_filament_usage_from_the_slicer')}</p>

        {/* Modo Acompañante */}
        <div className="p-4 rounded-xl bg-surface-2/60 border border-line space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-accent" />
              <span className="text-xs font-bold text-text">{message('SettingsView_companion_mode_slicer_companion')}</span>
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

          <p className="text-xs text-muted leading-relaxed">{message('SettingsView_filoteca_detects_when_your_slicer_opens_and')}</p>

          <div className="space-y-3 pt-2 border-t border-line/60">
            <div>
              <span className="text-xs font-medium text-text block mb-1">{message('SettingsView_slicer_executable_process_name')}</span>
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
                          title: message('SettingsView_processes_found'),
                          body: message('SettingsView_detected', { v1: res.data.join(', ') }),
                        });
                      } else {
                        toast({
                          kind: 'info',
                          title: message('SettingsView_no_slicer_running'),
                          body: message('SettingsView_open_anycubic_slicer_next_or_orcaslicer_to'),
                        });
                      }
                    } finally {
                      setScanningProcesses(false);
                    }
                  }}
                  disabled={scanningProcesses}
                  className="px-3 py-2 rounded-xl bg-surface-3 hover:bg-surface-2 border border-line text-xs font-semibold text-text shrink-0 cursor-pointer transition-colors"
                >
                  {scanningProcesses ? message('SettingsView_searching') : message('SettingsView_detect_processes')}
                </button>
              </div>

              {detectedProcesses.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="text-[11px] text-faint">{message('SettingsView_detected_51')}</span>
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
                  <span className="font-semibold text-text block">{message('SettingsView_open_in_background')}</span>
                  <span className="text-faint text-[11px]">{message('SettingsView_starts_silently_without_stealing_windows_focus')}</span>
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
                  <span className="font-semibold text-text block">{message('SettingsView_ask_on_close')}</span>
                  <span className="text-faint text-[11px]">{message('SettingsView_shows_a_dialog_with_sliced_files_to')}</span>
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
              <span>{message('SettingsView_automatic_real_time_monitoring')}</span>
            </span>
            <span className="text-[10px] font-mono text-ok flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              <Check size={12} />{message('SettingsView_anycubic_orcaslicer_active')}</span>
          </div>
          <p className="text-xs text-muted">{message('SettingsView_filoteca_recursively_watches_the_temporary_folders_of')}<code className="text-accent-text font-mono text-[11px]">Anycubic Slicer Next</code> y <code className="text-accent-text font-mono text-[11px]">OrcaSlicer</code>{message('SettingsView_in_the_background_if_you_use_an')}</p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              readOnly
              value={settings.watchedGcodeFolder || ''}
              placeholder={message('SettingsView_no_folder_selected')}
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
                      title: message('SettingsView_watched_folder_configured'),
                      body: message('SettingsView_will_monitor', { v1: res.data }),
                    });
                  }
                }}
                className="px-3.5 py-2 rounded-xl bg-surface-3 hover:bg-surface-2 border border-line text-xs font-semibold text-text flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                <FolderOpen size={14} className="text-muted" />
                <span>{message('SettingsView_browse')}</span>
              </button>
              {settings.watchedGcodeFolder && (
                <button
                  type="button"
                  onClick={async () => {
                    await setSetting('watchedGcodeFolder', '');
                    toast({
                      kind: 'info',
                      title: message('SettingsView_folder_monitoring_disabled'),
                      body: message('SettingsView_exported_files_will_no_longer_be_monitored'),
                    });
                  }}
                  className="px-3 py-2 rounded-xl bg-surface-3 hover:bg-crit-soft hover:text-crit-text border border-line text-xs text-muted transition-colors cursor-pointer"
                  title={message('SettingsView_disable_monitoring')}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Option 2: Post-processing script (The cleanest) */}
        <div className="p-4 rounded-xl bg-surface-2/60 border border-line space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-text flex items-center gap-1.5">
              <Terminal size={14} className="text-accent-text" />
              <span>{message('SettingsView_2_post_processing_script_in_the_slicer')}</span>
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-accent/20 text-accent-text font-bold">{message('SettingsView_direct')}</span>
          </div>

          <p className="text-xs text-muted leading-relaxed">{message('SettingsView_launches_filoteca_after_export_in')}<strong>Anycubic Slicer Next</strong>, <strong>OrcaSlicer</strong>, <strong>Bambu Studio</strong> o <strong>PrusaSlicer</strong>.
          </p>

          <ol className="text-xs text-muted space-y-1.5 list-decimal list-inside pl-1">
            <li>{message('SettingsView_open_anycubic_slicer_next_and_go_to')}<strong>{message('SettingsView_print_settings')}</strong>{message('SettingsView_78')}</li>
            <li>{message('SettingsView_on_the')}<strong>{message('SettingsView_output_options')}</strong>{message('SettingsView_tab_find_the_field')}<strong>Post-processing scripts</strong>.</li>
            <li>{message('SettingsView_paste_exactly_the_following_line')}</li>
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
                  title: message('SettingsView_command_copied'),
                  body: message('SettingsView_paste_it_in_print_settings_output_options'),
                });
              }}
              className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-surface-2 hover:bg-accent hover:text-accent-ink border border-line text-[11px] font-medium flex items-center gap-1 text-muted transition-all cursor-pointer shadow-xs"
            >
              <Copy size={12} />
              <span>{message('SettingsView_copy')}</span>
            </button>
          </div>
          <span className="text-[11px] text-faint block">{message('SettingsView_note_if_using_the_installed_windows_version')}<code className="font-mono text-muted">%LOCALAPPDATA%\Programs\filoteca\Filoteca.exe --importar-gcode "[output_filepath]"</code>
          </span>
        </div>

        {/* Option 3: Drag & Drop */}
        <div className="p-3.5 rounded-xl bg-surface-2/40 border border-line flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="text-base">🎯</span>
            <span className="text-muted">
              <strong>{message('SettingsView_drag_and_drop')}</strong>{message('SettingsView_you_can_drag_a_file_at_any')}<code className="font-mono text-text">.gcode</code> o <code className="font-mono text-text">.3mf</code>{message('SettingsView_directly_onto_the_filoteca_window')}</span>
          </div>
        </div>

        {/* Auto-log toggle */}
        <div className="flex items-center justify-between pt-1">
          <div>
            <span className="text-xs font-bold text-text block">{message('SettingsView_silent_automatic_deduction')}</span>
            <span className="text-[11px] text-faint block">{message('SettingsView_when_disabled_a_dialog_is_always_shown')}</span>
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

      {/* System Tray */}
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

      {/* Currency */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-text font-bold text-sm">
          <DollarSign size={16} className="text-ok" />
          <span>{message('SettingsView_currency_and_amounts')}</span>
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
              {curr === 'COP' ? message('SettingsView_cop_colombia') : curr === 'BRL' ? t('settingsCurrencyBrl') : curr}
            </button>
          ))}
          <input
            type="text"
            maxLength={6}
            value={settings.currency}
            onChange={(e) => setSetting('currency', e.target.value.toUpperCase())}
            className="field font-mono text-xs max-w-[90px] text-center"
            placeholder={message('SettingsView_other')}
          />
        </div>
      </div>

      {/* Database Backup & Restore */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-text font-bold text-sm">
          <Database size={16} className="text-accent-text" />
          <span>{message('SettingsView_local_database_sqlite_100_offline')}</span>
        </div>

        <p className="text-xs text-muted leading-relaxed">{message('SettingsView_your_data_is_stored_in_a_local')}</p>

        {dbPath && (
          <div className="p-3 rounded-xl bg-surface-2/60 border border-line flex items-center justify-between text-xs">
            <div className="truncate mr-2">
              <span className="text-faint block text-[10px] uppercase font-mono">{message('SettingsView_database_file')}</span>
              <span className="font-mono text-text select-all">{dbPath}</span>
            </div>
            {isDesktop && (
              <button
                type="button"
                onClick={() => api.win.openDataFolder()}
                className="p-1.5 rounded-lg text-muted hover:text-text hover:bg-surface-3 transition-colors shrink-0"
                title={message('SettingsView_open_data_folder')}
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
            <span>{message('SettingsView_create_backup_db')}</span>
          </button>

          <button
            type="button"
            onClick={handleRestore}
            className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text border border-line font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <Upload size={14} className="text-muted" />
            <span>{message('SettingsView_restore_backup_db')}</span>
          </button>
        </div>
      </div>

      {/* Import & Export JSON / CSV */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-text font-bold text-sm">
          <Download size={16} className="text-accent-text" />
          <span>{message('SettingsView_import_and_export_data')}</span>
        </div>

        <p className="text-xs text-muted">{message('SettingsView_share_or_synchronize_your_inventory_in_open')}</p>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleExportJson}
            className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text border border-line font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <Download size={14} className="text-muted" />
            <span>{message('SettingsView_export_full_json')}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text border border-line font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <Download size={14} className="text-muted" />
            <span>{message('SettingsView_export_spools_to_csv')}</span>
          </button>

          <button
            type="button"
            onClick={handleImportFile}
            className="px-4 py-2 rounded-xl bg-accent text-accent-ink hover:bg-accent-strong font-semibold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-xs"
          >
            <Upload size={14} />
            <span>{message('SettingsView_import_file_json_csv')}</span>
          </button>
        </div>
      </div>

      {/* Seed Data Management */}
      <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-text font-bold text-sm">
          <RefreshCw size={16} className="text-muted" />
          <span>{message('SettingsView_workshop_sample_data')}</span>
        </div>

        <p className="text-xs text-muted">{message('SettingsView_the_15_sample_spools_include_various_fill')}</p>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => loadSeed()}
            className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text border border-line font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <RefreshCw size={14} className="text-muted" />
            <span>{message('SettingsView_reload_sample_spools')}</span>
          </button>

          <button
            type="button"
            onClick={() => clearSeed()}
            className="px-4 py-2 rounded-xl bg-crit-soft text-crit-text hover:bg-crit/20 border border-crit/20 font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <Trash2 size={14} />
            <span>{message('SettingsView_delete_sample_spools')}</span>
          </button>
        </div>
      </div>

      {/* Support / Donations Section */}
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
                  Wompi · PSE · Nequi · Bancolombia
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
                  PayPal · USD / EUR / Global
                </div>
              </div>
            </div>
            <ExternalLink size={14} className="text-muted group-hover:text-text transition-colors shrink-0" />
          </button>
        </div>
      </div>

      {/* Footer Info */}
      <div
        data-testid="settings-version-footer"
        className="pt-2 text-center text-xs text-faint font-mono"
      >
        Filoteca v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.0.0'} · {t('developedBy')} · {t('settingsVersionOffline')}
      </div>
    </div>
  );
}
