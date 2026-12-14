import { jobDisplayName } from './lib/jobDisplayName';
import React, { Suspense, lazy, useEffect, useState, useRef } from 'react';
import { useStore, useSelectedRoll } from './store/useStore';
import { TitleBar } from './components/layout/TitleBar';
import { ShelfView } from './components/shelf/ShelfView';
import { QuickUseModal } from './components/spool/QuickUseModal';
import { CompanionPromptModal } from './components/inbox/CompanionPromptModal';
import { OnboardingModal } from './components/onboarding/OnboardingModal';
import { Toasts } from './components/layout/Toasts';
import { api } from './lib/api';
import { useI18n, t as translate } from './lib/i18n';
import type { GcodeJob, Roll } from './shared/types';
import { parseGcodeText } from './lib/gcodeParser';
import { groupInventoryForReplenishment } from './lib/replenishment';
import { fmtDate, fmtNum } from './lib/roll';
import { spoolViewer } from './components/spool3d/SpoolViewerManager';
import { AlertCircle, RefreshCw, Printer } from 'lucide-react';

const StatsView = lazy(() => import('./components/stats/StatsView').then((m) => ({ default: m.StatsView })));
const ReplenishmentView = lazy(() => import('./components/replenishment/ReplenishmentView').then((m) => ({ default: m.ReplenishmentView })));
const ShoppingView = lazy(() => import('./components/shopping/ShoppingView').then((m) => ({ default: m.ShoppingView })));
const InboxView = lazy(() => import('./components/inbox/InboxView').then((m) => ({ default: m.InboxView })));
const ToolsView = lazy(() => import('./components/tools/ToolsView').then((m) => ({ default: m.ToolsView })));
const OpportunitiesView = lazy(() => import('./components/opportunities/OpportunitiesView').then((m) => ({ default: m.OpportunitiesView })));
const SettingsView = lazy(() => import('./components/settings/SettingsView').then((m) => ({ default: m.SettingsView })));
const RollDetailModal = lazy(() => import('./components/spool/RollDetailModal').then((m) => ({ default: m.RollDetailModal })));
const RollEditorModal = lazy(() => import('./components/spool/RollEditorModal').then((m) => ({ default: m.RollEditorModal })));

function ViewLoadingFallback() {
  return (
    <div className="flex-1 flex items-center justify-center bg-bg text-muted">
      <div className="w-6 h-6 rounded-full border-2 border-line border-t-accent-text animate-spin" />
    </div>
  );
}

function ReplenishmentWatcher() {
  const loaded = useStore((s) => s.loaded);
  const rolls = useStore((s) => s.rolls);
  const usage = useStore((s) => s.usage);
  const orders = useStore((s) => s.orders);
  const defaultDeliveryDays = useStore((s) => s.settings.defaultDeliveryDays);
  const defaultSafetyMarginDays = useStore((s) => s.settings.defaultSafetyMarginDays);
  const productOverrides = useStore((s) => s.settings.productOverrides);
  const notifiedUrgentRef = useRef<Set<string>>(new Set());

  // Aviso nativo cuando un producto pasa al estado order_now.
  useEffect(() => {
    if (!loaded) return;
    const currentSettings = useStore.getState().settings;
    const currentLang = currentSettings.language || 'es';
    const groups = groupInventoryForReplenishment(rolls, usage, orders, currentSettings);
    const urgent = groups.filter((g) => g.status === 'order_now' && !g.activeOrder);

    for (const g of urgent) {
      if (!notifiedUrgentRef.current.has(g.productKey)) {
        notifiedUrgentRef.current.add(g.productKey);
        const deadlineStr = g.orderDeadline
          ? fmtDate(g.orderDeadline.toISOString(), currentLang)
          : translate('commonToday', currentLang);
        const msg = translate('notifLowFilamentBody', currentLang, {
          brand: g.brand,
          material: g.material,
          color: g.colorName,
          deadline: deadlineStr,
        });
        api.win.showNotification(translate('notifLowFilamentTitle', currentLang), msg);
      }
    }

    for (const key of Array.from(notifiedUrgentRef.current)) {
      const isStillUrgent = urgent.some((g) => g.productKey === key);
      if (!isStillUrgent) {
        notifiedUrgentRef.current.delete(key);
      }
    }
  }, [loaded, rolls, usage, orders, defaultDeliveryDays, defaultSafetyMarginDays, productOverrides]);

  return null;
}

function WeeklyResearchWatcher() {
  useEffect(() => {
    const opportunities = api.opportunities;
    if (!opportunities) return;
    let alive = true;
    async function check() {
      const state = useStore.getState();
      if (state.view !== 'shelf' || state.selectedId || state.editor || state.query) return;
      try {
        const result = await opportunities!.list();
        if (!alive || !result.ok) return;
        const week = result.data.items[0]?.week;
        const current = useStore.getState();
        if (week && current.view === 'shelf' && !current.selectedId && !current.editor && !current.query
          && localStorage.getItem('filoteca:last-research-week') !== week) {
          localStorage.setItem('filoteca:last-research-week', week);
          current.setView('opportunities');
        }
      } catch {
        // Las actualizaciones de investigación no deben retrasar ni interrumpir el inventario.
      }
    }
    const initial = setTimeout(() => void check(), 2400);
    const timer = setInterval(() => void check(), 5 * 60_000);
    return () => { alive = false; clearTimeout(initial); clearInterval(timer); };
  }, []);
  return null;
}

const isExperimentalBuild =
  typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__.toLowerCase().includes('experimental');

export function App() {
  const { lang, t } = useI18n();
  const loaded = useStore((s) => s.loaded);
  const loadError = useStore((s) => s.loadError);
  const load = useStore((s) => s.load);
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const openToolsWithDraft = useStore((s) => s.openToolsWithDraft);
  const selectedRoll = useSelectedRoll();
  const select = useStore((s) => s.select);
  const editor = useStore((s) => s.editor);
  const openEditor = useStore((s) => s.openEditor);
  const focusSearch = useStore((s) => s.focusSearch);
  const theme = useStore((s) => s.settings.theme);
  const accentPalette = useStore((s) => s.settings.accentPalette || 'lime');
  const trayEnabled = useStore((s) => s.settings.trayEnabled);
  const closeToTray = useStore((s) => s.settings.closeToTray);
  const onboardingCompleted = useStore((s) => s.settings.onboardingCompleted);
  const upsertGcodeJob = useStore((s) => s.upsertGcodeJob);
  const upsertGcodeJobs = useStore((s) => s.upsertGcodeJobs);
  const toast = useStore((s) => s.toast);

  const [quickUseRoll, setQuickUseRoll] = useState<Roll | null>(null);
  const [companionPromptData, setCompanionPromptData] = useState<{
    unreviewedCount: number;
    sessionJobsCount: number;
  } | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const dragCounter = useRef(0);

  // Inicializar la base de datos.
  useEffect(() => {
    load();
  }, [load]);

  // Sincronizar <html lang> con el idioma de la interfaz.
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Sincronizar el canvas 3D cuando se abren/cierran modales o cambia la vista
  useEffect(() => {
    spoolViewer.notifyLayout(350);
  }, [selectedRoll, editor, view]);

  // Sincronizar la bandeja del sistema al arrancar y al cambiar los ajustes.
  useEffect(() => {
    if (!loaded) return;
    api.win.setTray(!!trayEnabled, !!closeToTray);
  }, [loaded, trayEnabled, closeToTray]);

  // Sincronizar el tema.
  useEffect(() => {
    const applyTheme = () => {
      let isDark = false;
      if (theme === 'dark') isDark = true;
      else if (theme === 'light') isDark = false;
      else isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

      if (isDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      api.win.setTheme(isDark);
    };

    applyTheme();

    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (theme === 'system') applyTheme();
    };
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [theme]);

  // Sincronizar el color de acento. El valor predeterminado 'lime' usa las variables CSS base sin atributo adicional.
  useEffect(() => {
    if (!accentPalette || accentPalette === 'lime') {
      delete document.documentElement.dataset.palette;
    } else {
      document.documentElement.dataset.palette = accentPalette;
    }
  }, [accentPalette]);

  // Atajos de teclado globales y acciones del menú de Electron.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+N o Cmd+N
      if ((e.ctrlKey || e.metaKey) && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        openEditor({ mode: 'new' });
      }
      // Ctrl+F o Cmd+F
      else if ((e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        focusSearch();
      }
      // Esc
      else if (e.key === 'Escape') {
        if (quickUseRoll) {
          setQuickUseRoll(null);
        } else if (editor) {
          openEditor(null);
        } else if (selectedRoll) {
          select(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    // Escuchar las acciones del menú de la bandeja que envía el proceso principal.
    const unbind = api.win.onMenuAction((action) => {
      if (action === 'new-roll') openEditor({ mode: 'new' });
      else if (action === 'view-shopping') setView('shopping');
    });

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unbind();
    };
  }, [openEditor, focusSearch, quickUseRoll, editor, selectedRoll, select, setView]);

  // Importar G-code desde el monitor de Electron o desde un argumento de la CLI.
  useEffect(() => {
    const unbind = api.win.onGcodeImported(async (job) => {
      await upsertGcodeJob(job);
      const currentLang = useStore.getState().settings.language || 'es';
      toast({
        kind: 'info',
        title: translate('toastNewSlicerTitle', currentLang),
        body: translate('toastNewSlicerBody', currentLang, {
          name: jobDisplayName(job, currentLang) || job.filename,
          grams: fmtNum(job.totalGrams, 1, currentLang),
        }),
        action: {
          label: translate('toastViewInboxAction', currentLang),
          run: () => setView('inbox'),
        },
      });
    });

    const unbindCompanion = api.companion?.onSlicerClosedPrompt((data) => {
      setCompanionPromptData(data);
    });

    return () => {
      unbind();
      unbindCompanion?.();
    };
  }, [upsertGcodeJob, toast, setView]);

  // Gestionar archivos .gcode y .3mf arrastrados a la ventana.
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDraggingFile(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current -= 1;
    if (dragCounter.current <= 0) {
      dragCounter.current = 0;
      setIsDraggingFile(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current = 0;
    setIsDraggingFile(false);

    const files = Array.from(e.dataTransfer.files);
    if (!files.length) return;

    const validFiles = files.filter((file) => {
      const lower = file.name.toLowerCase();
      return lower.endsWith('.gcode') || lower.endsWith('.3mf');
    });

    const st = useStore.getState();
    const currentLang = st.settings.language || 'es';

    if (validFiles.length === 0) {
      toast({
        kind: 'warn',
        title: translate('dropUnsupportedTitle', currentLang),
        body: translate('dropUnsupportedBody', currentLang),
      });
      return;
    }

    const parseDroppedFile = async (file: File, filePath: string): Promise<GcodeJob | null> => {
      if (filePath) {
        const res = await api.file.parseGcodePath(filePath);
        if (res.ok && res.data) return res.data;
      }
      if (file.name.toLowerCase().endsWith('.gcode')) {
        const text = await file.text();
        return parseGcodeText(text, file.name, '', st.rolls, st.settings.rememberedMappings, currentLang);
      }
      return null;
    };

    try {
      if (st.view === 'tools') {
        if (validFiles.length === 1 && st.toolsTab === 'quote') {
          const file = validFiles[0];
          const filePath = api.file.getPathForFile(file);
          const parsedJob = await parseDroppedFile(file, filePath);
          if (parsedJob) {
            openToolsWithDraft({
              tab: 'quote',
              source: 'drop',
              job: parsedJob,
              jobName: parsedJob.jobName || parsedJob.filename,
              printTimeSeconds: parsedJob.printTimeSeconds,
            });
          } else {
            toast({
              kind: 'error',
              title: translate('dropProcessErrorTitle', currentLang),
              body: translate('dropNoFilamentDataBody', currentLang),
            });
          }
          return;
        }

        const filePaths: string[] = [];
        const batchJobs: GcodeJob[] = [];
        for (const file of validFiles) {
          const fp = api.file.getPathForFile(file);
          if (fp) {
            filePaths.push(fp);
          } else if (file.name.toLowerCase().endsWith('.gcode')) {
            const text = await file.text();
            const parsed = parseGcodeText(text, file.name, '', st.rolls, st.settings.rememberedMappings, currentLang);
            if (parsed) batchJobs.push(parsed);
          }
        }

        if (filePaths.length === 0 && batchJobs.length === 0) {
          toast({
            kind: 'error',
            title: translate('dropProcessErrorTitle', currentLang),
            body: translate('dropUnreadableBody', currentLang),
          });
          return;
        }

        openToolsWithDraft({
          tab: 'batch',
          source: 'drop',
          filePaths,
          batchJobs,
        });
        return;
      }

      if (validFiles.length === 1) {
        const file = validFiles[0];
        const filePath = api.file.getPathForFile(file);
        const parsedJob = await parseDroppedFile(file, filePath);
        if (parsedJob) {
          await upsertGcodeJob(parsedJob);
          toast({
            kind: 'success',
            title: translate('dropAddedSingleTitle', currentLang),
            body: translate('dropAddedSingleBody', currentLang, {
              name: parsedJob.jobName || parsedJob.filename,
            }),
            action: {
              label: translate('toastViewInboxAction', currentLang),
              run: () => setView('inbox'),
            },
          });
          setView('inbox');
        } else {
          toast({
            kind: 'error',
            title: translate('dropProcessErrorTitle', currentLang),
            body: translate('dropNoFilamentDataBody', currentLang),
          });
        }
        return;
      }

      const parsedJobs: GcodeJob[] = [];
      for (const file of validFiles) {
        const filePath = api.file.getPathForFile(file);
        const parsed = await parseDroppedFile(file, filePath);
        if (parsed) {
          if (parsed.plates && parsed.plates.length > 0) {
            parsedJobs.push(...parsed.plates);
          } else {
            parsedJobs.push(parsed);
          }
        }
      }

      if (parsedJobs.length > 0) {
        await upsertGcodeJobs(parsedJobs);
        toast({
          kind: 'success',
          title: translate('dropAddedMultiTitle', currentLang, { count: parsedJobs.length }),
          body: translate('dropAddedMultiBody', currentLang),
          action: {
            label: translate('dropOpenBatchAction', currentLang),
            run: () =>
              openToolsWithDraft({
                tab: 'batch',
                source: 'drop',
                batchJobs: parsedJobs,
              }),
          },
        });
        setView('inbox');
      } else {
        toast({
          kind: 'error',
          title: translate('dropMultiErrorTitle', currentLang),
          body: translate('dropMultiNoDataBody', currentLang),
        });
      }
    } catch (err) {
      toast({
        kind: 'error',
        title: translate('dropReadErrorTitle', currentLang),
        body: (err as Error).message,
      });
    }
  };

  if (!loaded) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-bg text-text space-y-3">
        <div className="w-8 h-8 rounded-full border-2 border-line border-t-accent-text animate-spin" />
        <span className="font-mono text-xs text-muted">{t('appLoading')}</span>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-bg text-text p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-crit-soft text-crit-text flex items-center justify-center">
          <AlertCircle size={28} />
        </div>
        <div>
          <h2 className="font-display font-bold text-lg">{t('appDbLoadError')}</h2>
          <p className="text-xs text-muted max-w-md mt-1">{loadError}</p>
        </div>
        <button
          type="button"
          onClick={() => load()}
          className="px-4 py-2 rounded-xl bg-accent text-accent-ink font-semibold text-xs flex items-center gap-2 cursor-pointer shadow-sm"
        >
          <RefreshCw size={14} />
          <span>{t('commonRetry')}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="h-screen w-screen flex flex-col overflow-hidden bg-bg text-text select-none relative"
    >
      <TitleBar />

      <main className="flex-1 overflow-hidden relative flex flex-col">
        {view === 'shelf' && <ShelfView />}
        {view !== 'shelf' && (
          <Suspense fallback={<ViewLoadingFallback />}>
            {view === 'stats' && <StatsView />}
            {view === 'replenish' && <ReplenishmentView />}
            {view === 'shopping' && <ShoppingView />}
            {view === 'inbox' && <InboxView />}
            {view === 'tools' && <ToolsView />}
            {isExperimentalBuild && api.opportunities && view === 'opportunities' && <OpportunitiesView />}
            {view === 'settings' && <SettingsView />}
          </Suspense>
        )}
      </main>

      {/* Zona de recepción de archivos arrastrados */}
      {isDraggingFile && (
        <div className="absolute inset-0 z-50 pointer-events-none flex items-center justify-center bg-bg/85 backdrop-blur-xs border-2 border-dashed border-accent m-3 rounded-3xl">
          <div className="flex flex-col items-center gap-3 text-center p-6">
            <div className="w-16 h-16 rounded-3xl bg-accent/20 border border-accent/40 flex items-center justify-center text-accent-text animate-pulse">
              <Printer size={32} />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-text">{t('dropOverlayTitle')}</h3>
              <p className="text-xs text-muted max-w-sm mt-1">
                {t('dropOverlayDescPrefix')}
                <span className="font-mono text-accent-text">.gcode</span>
                {t('dropOverlayDescMid')}
                <span className="font-mono text-accent-text">.3mf</span>
                {t('dropOverlayDescSuffix')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Ventanas y diálogos */}
      <Suspense fallback={null}>
        {selectedRoll && (
          <RollDetailModal
            roll={selectedRoll}
            onClose={() => select(null)}
            onOpenQuickUse={(r) => {
              select(null);
              setQuickUseRoll(r);
            }}
          />
        )}

        {editor && <RollEditorModal />}
      </Suspense>

      {quickUseRoll && (
        <QuickUseModal
          roll={quickUseRoll}
          onClose={() => setQuickUseRoll(null)}
        />
      )}

      {companionPromptData && (
        <CompanionPromptModal
          unreviewedCount={companionPromptData.unreviewedCount}
          sessionJobsCount={companionPromptData.sessionJobsCount}
          onClose={() => setCompanionPromptData(null)}
          onGoToInbox={() => {
            setCompanionPromptData(null);
            setView('inbox');
          }}
        />
      )}

      {/* Recorrido de bienvenida en el primer uso */}
      {!onboardingCompleted && loaded && (
        <OnboardingModal />
      )}

      <ReplenishmentWatcher />
      {isExperimentalBuild && api.opportunities && <WeeklyResearchWatcher />}
      <Toasts />
    </div>
  );
}
