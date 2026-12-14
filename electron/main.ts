import { jobDisplayName } from '../src/lib/jobDisplayName';
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  Notification,
  net,
  protocol,
  screen,
  shell,
  Tray,
  type IpcMainInvokeEvent,
  type NativeImage,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { FilotecaDb } from './db';
import { parseGcodeFileFromDisk } from './gcode';
import { getMainMessages, localeToLang, normalizeMainLang } from './i18n';
import { installLanguagePack } from '../src/shared/i18nCatalog';
import { SLICER_EXECUTABLE_SETTING, SlicingService } from './slicing';
import { OpportunitiesService, RESEARCH_FOLDER_SETTING } from './opportunities';
import type { SliceRequest } from '../src/shared/slicing';
import type { FileFilter, GcodeJob, Language, Result, Settings } from '../src/shared/types';

protocol.registerSchemesAsPrivileged([
  { scheme: 'filoteca-media', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

app.setName('Filoteca');
if (process.env.FILOTECA_USERDATA) app.setPath('userData', process.env.FILOTECA_USERDATA);
const WINDOWS_APP_ID = 'app.filoteca.desktop';
app.setAppUserModelId(WINDOWS_APP_ID);

// Limpieza automática única de cachés de shaders GPU obsoletos al cambiar de versión de Filoteca/Electron
// (evita pantallas negras o demoras largas de D3D11/Dawn tras actualizar sobre un perfil anterior).
try {
  const ud = app.getPath('userData');
  const marker = path.join(ud, 'gpu-cache-version.txt');
  const currentVer = `${app.getVersion()}-${process.versions.electron}`;
  const prevVer = fs.existsSync(marker) ? fs.readFileSync(marker, 'utf8').trim() : '';
  if (prevVer !== currentVer) {
    for (const dir of ['GPUCache', 'GrShaderCache', 'DawnGraphiteCache', 'DawnWebGPUCache']) {
      const target = path.join(ud, dir);
      if (fs.existsSync(target)) {
        fs.rmSync(target, { recursive: true, force: true });
      }
    }
    fs.mkdirSync(ud, { recursive: true });
    fs.writeFileSync(marker, currentVer, 'utf8');
  }
} catch {
  /* Ignorar */
}

const isDev = !!process.env.VITE_DEV_SERVER_URL;
const isExperimentalBuild =
  (app.getVersion().toLowerCase().includes('experimental') ||
    process.env.FILOTECA_CHANNEL?.toLowerCase() === 'experimental') &&
  process.env.FILOTECA_CHANNEL?.toLowerCase() !== 'preview';
const TITLEBAR_HEIGHT = 44;
const MIN_W = 960;
const MIN_H = 620;

let win: BrowserWindow | null = null;
let tray: Tray | null = null;
let closeToTray = false;
let quitting = false;
let db: FilotecaDb;
let slicing: SlicingService | null = null;
let opportunities: OpportunitiesService | null = null;
let cachedSettings: Partial<Settings> = {};
function refreshSettingsCache() {
  cachedSettings = db.getSettings();
}
function getMainLang(): Language {
  return normalizeMainLang(cachedSettings.language);
}
let tempScanTimer: NodeJS.Timeout | null = null;
let tempRescanInterval: NodeJS.Timeout | null = null;
let tempScanInFlight = false;
let initialTempScanScheduled = false;
let companionCheckInFlight = false;

// ---------------------------------------------------------------- recursos
function resource(...p: string[]) {
  // build/ se copia como extraResources en producción
  return app.isPackaged
    ? path.join(process.resourcesPath, ...p)
    : path.join(__dirname, '..', '..', 'build', ...p);
}

let cachedIcon: NativeImage | null = null;
function appIconPath(): string {
  const ico = resource('icon.ico');
  const png = resource('icon.png');
  return fs.existsSync(ico) ? ico : png;
}
function appIcon(): NativeImage {
  if (cachedIcon) return cachedIcon;
  // Use a known PNG for the running window and tray instead of the shell's ICO cache.
  cachedIcon = nativeImage.createFromPath(resource('icon-256.png'));
  if (cachedIcon.isEmpty()) cachedIcon = nativeImage.createFromPath(appIconPath());
  return cachedIcon;
}

// ---------------------------------------------------------- estado ventana
interface WinState {
  x?: number;
  y?: number;
  width: number;
  height: number;
  maximized: boolean;
}
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');

function readWinState(): WinState {
  const primary = screen.getPrimaryDisplay().workArea;
  const def: WinState = {
    width: Math.min(1360, primary.width),
    height: Math.min(860, primary.height),
    maximized: false,
  };
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8')) as WinState;
    let targetArea = primary;
    // Asegura que la ventana caiga dentro de algún monitor visible.
    if (s.x !== undefined && s.y !== undefined) {
      const matched = screen.getAllDisplays().find((d) => {
        const b = d.workArea;
        return s.x! < b.x + b.width - 80 && s.x! + s.width > b.x + 80 && s.y! >= b.y - 10 && s.y! < b.y + b.height - 60;
      });
      if (!matched) {
        delete s.x;
        delete s.y;
      } else {
        targetArea = matched.workArea;
      }
    }
    const width = Math.min(targetArea.width, Math.max(MIN_W, s.width || def.width));
    const height = Math.min(targetArea.height, Math.max(MIN_H, s.height || def.height));
    return { ...def, ...s, width, height };
  } catch {
    return def;
  }
}

function saveWinState() {
  if (!win) return;
  const maximized = win.isMaximized();
  const b = maximized ? win.getNormalBounds() : win.getBounds();
  try {
    fs.writeFileSync(stateFile(), JSON.stringify({ ...b, maximized }));
  } catch {
    /* no crítico */
  }
}

// ------------------------------------------------------------------ ventana
function overlayColors(dark: boolean) {
  return dark
    ? { color: '#00000000', symbolColor: '#c9ccd1', height: TITLEBAR_HEIGHT }
    : { color: '#00000000', symbolColor: '#3a3d42', height: TITLEBAR_HEIGHT };
}

function createWindow() {
  const st = readWinState();
  const dark = nativeTheme.shouldUseDarkColors;
  const icon = appIcon();
  win = new BrowserWindow({
    x: st.x,
    y: st.y,
    width: st.width,
    height: st.height,
    minWidth: MIN_W,
    minHeight: MIN_H,
    show: false,
    title: 'Filoteca',
    icon: icon.isEmpty() ? appIconPath() : icon,
    backgroundColor: dark ? '#0d0e10' : '#f4f3ef',
    titleBarStyle: 'hidden',
    titleBarOverlay: overlayColors(dark),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      additionalArguments: isExperimentalBuild ? ['--filoteca-channel=experimental'] : [],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });

  if (!icon.isEmpty()) win.setIcon(icon);
  if (process.platform === 'win32' && app.isPackaged) {
    // The portable wrapper's extracted executable disappears after closing.
    // A pinned taskbar shortcut must point to the persistent launcher instead.
    const launcher = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
    try {
      win.setAppDetails({
        appId: WINDOWS_APP_ID,
        appIconPath: launcher,
        appIconIndex: 0,
        relaunchCommand: '"' + launcher + '"',
        relaunchDisplayName: 'Filoteca',
      });
    } catch (error) {
      console.warn('[window] Could not set Windows taskbar details', error);
    }
  }

  let initialShown = false;
  let showFallbackTimer: NodeJS.Timeout | null = null;
  const revealWindow = () => {
    if (initialShown || !win || win.isDestroyed()) return;
    initialShown = true;
    if (showFallbackTimer) {
      clearTimeout(showFallbackTimer);
      showFallbackTimer = null;
    }
    // Maximizar SOLO cuando el contenido ya está listo para pintarse (evita ventana en negro previa en Windows)
    if (st.maximized) win.maximize();
    win.show();
    win.focus();
    if (!initialTempScanScheduled) {
      initialTempScanScheduled = true;
      tempScanTimer = setTimeout(() => {
        tempScanTimer = null;
        void scanRecentTempSlices();
      }, 3500);
    }
  };

  win.once('ready-to-show', revealWindow);
  win.webContents.once('did-finish-load', () => {
    if (!initialShown) {
      showFallbackTimer = setTimeout(revealWindow, 180);
    }
  });
  showFallbackTimer = setTimeout(revealWindow, 3000);

  let reloadedOnCrash = false;
  win.webContents.on('render-process-gone', (_e, details) => {
    if (!reloadedOnCrash && details.reason !== 'clean-exit' && win && !win.isDestroyed()) {
      reloadedOnCrash = true;
      win.webContents.reload();
    }
  });

  let saveT: NodeJS.Timeout | null = null;
  const queueSave = () => {
    if (saveT) clearTimeout(saveT);
    saveT = setTimeout(saveWinState, 400);
  };
  win.on('resize', queueSave);
  win.on('move', queueSave);
  win.on('close', (e) => {
    saveWinState();
    if (closeToTray && tray && !quitting) {
      e.preventDefault();
      win?.hide();
    }
  });
  win.on('closed', () => (win = null));

  // Enlaces externos → navegador del sistema; nunca navegar la ventana.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!isDev || !url.startsWith(process.env.VITE_DEV_SERVER_URL!)) e.preventDefault();
  });

  if (isDev) win.loadURL(process.env.VITE_DEV_SERVER_URL!);
  else win.loadFile(path.join(__dirname, '..', '..', 'dist', 'index.html'));
}

// ------------------------------------------------------------------ bandeja del sistema
let lastTrayMenuLang: Language | null = null;

function showMainWindow() {
  if (!win) createWindow();
  if (win?.isMinimized()) win.restore();
  win?.show();
  win?.focus();
}

function buildTrayMenu(lang: Language): Menu {
  const m = getMainMessages(lang).tray;
  return Menu.buildFromTemplate([
    { label: m.open, click: showMainWindow },
    {
      label: m.newRoll,
      click: () => {
        showMainWindow();
        win?.webContents.send('menu-action', 'new-roll');
      },
    },
    {
      label: m.shopping,
      click: () => {
        showMainWindow();
        win?.webContents.send('menu-action', 'view-shopping');
      },
    },
    { type: 'separator' },
    {
      label: m.quit,
      click: () => {
        quitting = true;
        app.quit();
      },
    },
  ]);
}

function refreshTrayMenu(force = false) {
  if (!tray) return;
  const lang = getMainLang();
  if (!force && lastTrayMenuLang === lang) return;
  tray.setToolTip(getMainMessages(lang).tray.tooltip);
  tray.setContextMenu(buildTrayMenu(lang));
  lastTrayMenuLang = lang;
}

function setTray(enabled: boolean, toTray: boolean) {
  closeToTray = enabled && toTray;
  if (!enabled) {
    tray?.destroy();
    tray = null;
    lastTrayMenuLang = null;
    return;
  }
  if (tray) {
    refreshTrayMenu();
    return;
  }
  const img = appIcon().resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.on('click', showMainWindow);
  refreshTrayMenu(true);
}

// ---------------------------------------------------------------------- IPC
function handle<T>(channel: string, fn: (...args: any[]) => T | Promise<T>) {
  ipcMain.handle(channel, async (_e, ...args): Promise<Result<T>> => {
    try {
      return { ok: true, data: await fn(...args) };
    } catch (err) {
      console.error(`[ipc] ${channel}`, err);
      return { ok: false, error: (err as Error).message || String(err) };
    }
  });
}

const getThumbnailsDir = () => path.join(app.getPath('userData'), 'thumbnails');

function getSlicerTempDirs(): string[] {
  const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Local');
  const tempRoot = path.join(localAppData, 'Temp');
  return [
    path.join(tempRoot, 'anycubicslicer_model'),
    path.join(tempRoot, 'orcaslicer_model'),
    path.join(tempRoot, 'bambustudio_model'),
  ];
}

let tempWatchers: fs.FSWatcher[] = [];
let customWatcher: fs.FSWatcher | null = null;
const processedGcodeKeys = new Set<string>();
const recentIngestTimestamps = new Map<string, number>();

let slicerRunning = false;
let openedByCompanion = false;
let companionSessionCount = 0;
let companionCheckInterval: NodeJS.Timeout | null = null;

function handleIncomingGcodeFile(fullPath: string) {
  if (!fullPath) return;
  if (slicing) {
    const projectPath = path.relative(slicing.root, path.resolve(fullPath));
    if (!path.isAbsolute(projectPath) && projectPath !== '..' && !projectPath.startsWith('..' + path.sep)) return;
  }
  const lower = path.basename(fullPath).toLowerCase();
  if (lower.endsWith('.tmp') || lower.endsWith('.crdownload') || lower.endsWith('.part')) return;
  if (!lower.endsWith('.metadata') && !lower.endsWith('.gcode')) return;

  const now = Date.now();
  const lastTime = recentIngestTimestamps.get(fullPath) || 0;
  if (now - lastTime < 1500) return;
  recentIngestTimestamps.set(fullPath, now);

  setTimeout(() => {
    try {
      if (!fs.existsSync(fullPath)) return;
      const stat = fs.statSync(fullPath);
      const key = `${fullPath}:${stat.size}:${stat.mtimeMs}`;
      if (processedGcodeKeys.has(key)) return;
      processedGcodeKeys.add(key);

      const snapshot = db.load();
      const lang = getMainLang();
      const job = parseGcodeFileFromDisk(
        fullPath,
        getThumbnailsDir(),
        snapshot.rolls,
        snapshot.settings.rememberedMappings,
        lang,
      );
      if (job) {
        db.upsertGcodeJob(job);
        companionSessionCount++;
        if (win) {
          win.webContents.send('gcode-imported', job);
          if (Notification.isSupported()) {
            const notif = getMainMessages(lang).notifications.gcodeDetected;
            new Notification({
              title: notif.title,
              body: notif.body(jobDisplayName(job, lang), job.totalGrams),
              icon: appIcon(),
            }).show();
          }
        }
      }
    } catch (e) {
      console.error('[handleIncomingGcodeFile] Error parsing', fullPath, e);
    }
  }, 800);
}

function setupWatchedFolder(folderPath: string) {
  if (customWatcher) {
    try {
      customWatcher.close();
    } catch {
      /* Ignorar */
    }
    customWatcher = null;
  }
  if (!folderPath || !fs.existsSync(folderPath)) return;
  try {
    customWatcher = fs.watch(folderPath, { recursive: true, persistent: false }, (_event, filename) => {
      if (!filename) return;
      handleIncomingGcodeFile(path.join(folderPath, filename));
    });
  } catch (err) {
    console.error('[watch] Error al observar carpeta personalizada:', err);
  }
}

function startTempDirWatcher() {
  for (const w of tempWatchers) {
    try {
      w.close();
    } catch {
      /* Ignorar */
    }
  }
  tempWatchers = [];

  const tempDirs = getSlicerTempDirs();
  for (const tempDir of tempDirs) {
    if (!fs.existsSync(tempDir)) {
      try {
        fs.mkdirSync(tempDir, { recursive: true });
      } catch {
        /* Ignorar */
      }
    }
    if (fs.existsSync(tempDir)) {
      try {
        const watcher = fs.watch(tempDir, { recursive: true, persistent: false }, (_event, filename) => {
          if (!filename) return;
          handleIncomingGcodeFile(path.join(tempDir, filename));
        });
        tempWatchers.push(watcher);
      } catch (err) {
        console.warn(`[watch] Error al observar carpeta temporal (${path.basename(tempDir)}):`, err);
      }
    }
  }

  if (tempRescanInterval) clearInterval(tempRescanInterval);
  tempRescanInterval = setInterval(() => {
    void scanRecentTempSlices(Date.now() - 10 * 60 * 1000);
  }, 30_000);
}

async function scanRecentTempSlices(cutoffMs = Date.now() - 24 * 3600 * 1000) {
  if (quitting || tempScanInFlight) return;
  tempScanInFlight = true;
  const customFolder = cachedSettings.watchedGcodeFolder;
  const tempDirs = [...new Set([...getSlicerTempDirs(), ...(customFolder ? [customFolder] : [])].map((dir) => path.resolve(dir)))];
  try {
    const recentFiles: Array<{ path: string; key: string }> = [];

    async function walk(dir: string, depth = 0) {
      if (depth > 5 || quitting) return;
      try {
        const entries = await fs.promises.readdir(dir, { withFileTypes: true });
        for (const ent of entries) {
          if (quitting) return;
          const full = path.join(dir, ent.name);
          if (ent.isDirectory()) {
            await walk(full, depth + 1);
          } else if (ent.isFile()) {
            const l = ent.name.toLowerCase();
            if (l.endsWith('.gcode.metadata') || (l.endsWith('.gcode') && !l.endsWith('.tmp'))) {
              try {
                const stat = await fs.promises.stat(full);
                if (stat.mtimeMs > cutoffMs) {
                  const key = `${full}:${stat.size}:${stat.mtimeMs}`;
                  if (!processedGcodeKeys.has(key)) recentFiles.push({ path: full, key });
                }
              } catch {
                /* Ignorar */
              }
            }
          }
        }
      } catch {
        /* Ignorar */
      }
    }

    for (const tempDir of tempDirs) {
      if (quitting) return;
      await walk(tempDir);
    }

    if (recentFiles.length === 0 || quitting) return;

    const snapshot = db.load();
    const existingJobHashes = new Set(snapshot.gcodeJobs.map((j) => j.fileHash || j.filepath));

    for (const { path: file, key } of recentFiles) {
      if (quitting) return;
      await new Promise<void>((r) => setImmediate(r));
      if (quitting) return;
      processedGcodeKeys.add(key);
      try {
        const job = parseGcodeFileFromDisk(
          file,
          getThumbnailsDir(),
          snapshot.rolls,
          snapshot.settings.rememberedMappings,
          getMainLang(),
        );
        if (job && !existingJobHashes.has(job.fileHash) && !existingJobHashes.has(job.filepath)) {
          existingJobHashes.add(job.fileHash);
          db.upsertGcodeJob(job);
          if (win && !win.isDestroyed()) {
            win.webContents.send('gcode-imported', job);
          }
        }
      } catch {
        /* Ignorar */
      }
    }
  } catch (err) {
    console.error('[scanRecentTempSlices] Error:', err);
  } finally {
    tempScanInFlight = false;
  }
}

function checkSlicerRunning(targetExe: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(false);
    const cleanExe = (targetExe || '').trim().replace(/^"|"$/g, '');
    const isDefault = !cleanExe || cleanExe.toLowerCase() === 'anycubicslicernext.exe';

    // Si es el valor por defecto, comprobar Anycubic u OrcaSlicer indistintamente
    const targets = isDefault
      ? ['anycubicslicernext.exe', 'orca-slicer.exe', 'orcaslicer.exe', 'bambustudio.exe']
      : [cleanExe.toLowerCase()];

    exec('tasklist /fo csv /nh', { windowsHide: true, timeout: 4000 }, (err, stdout) => {
      if (err || !stdout) return resolve(false);
      const lowerOut = stdout.toLowerCase();
      const isRunning = targets.some((t) => lowerOut.includes(t));
      resolve(isRunning);
    });
  });
}

function startCompanionWatcher() {
  if (companionCheckInterval) clearInterval(companionCheckInterval);

  companionCheckInterval = setInterval(async () => {
    if (quitting || companionCheckInFlight || slicing?.busy) return;
    companionCheckInFlight = true;
    try {
      const settings = cachedSettings;
      if (settings.companionModeEnabled === false) {
        slicerRunning = false;
        return;
      }

      const targetExe = settings.companionSlicerExe || 'AnycubicSlicerNext.exe';
      const isNowRunning = await checkSlicerRunning(targetExe);
      if (quitting || slicing?.busy) return;

      if (!slicerRunning && isNowRunning) {
        // Slicer acaba de abrirse
        slicerRunning = true;
        companionSessionCount = 0;

        if (settings.companionAutoOpen !== false) {
          if (!win) {
            createWindow();
          }
          const w = win as BrowserWindow | null;
          if (w && !w.isDestroyed()) {
            if (!w.isVisible() || w.isMinimized()) {
              w.showInactive();
              openedByCompanion = true;
            }
          }
        }
      } else if (slicerRunning && !isNowRunning) {
        // Slicer acaba de cerrarse
        slicerRunning = false;

        const unreviewedCount = db.countUnreviewedGcodeJobs();
        if (unreviewedCount > 0 && settings.companionPromptOnExit !== false) {
          if (win && !win.isDestroyed()) {
            if (win.isMinimized()) win.restore();
            win.show();
            win.focus();
            win.webContents.send('slicer-closed-prompt', {
              unreviewedCount,
              sessionJobsCount: companionSessionCount,
            });
          }
        } else if (openedByCompanion && settings.companionAutoClose && unreviewedCount === 0) {
          quitting = true;
          app.quit();
        }
      }
    } catch {
      /* Ignorar */
    } finally {
      companionCheckInFlight = false;
    }
  }, 5000);
}

function windowHandle<T, Args extends unknown[]>(name: string, fn: (...args: Args) => T | Promise<T>) {
    ipcMain.handle(name, async (event: IpcMainInvokeEvent, ...args: Args): Promise<Result<T>> => {
      try {
        if (!win || event.sender !== win.webContents || event.senderFrame !== event.sender.mainFrame) {
          return { ok: false, error: getMainMessages(getMainLang()).dialogs.unauthorizedOriginError };
        }
        return { ok: true, data: await fn(...args) };
      } catch (error) {
        return { ok: false, error: (error as Error).message || String(error) };
      }
    });
}

function registerSlicingIpc() {
  if (!slicing) return;
  const svc = slicing;
  function sliceHandle<T, Args extends unknown[]>(name: string, fn: (...args: Args) => T | Promise<T>) {
    windowHandle(`slicing:${name}`, fn);
  }
  sliceHandle('connection', () => svc.connection());
  sliceHandle('chooseExecutable', async () => {
    const result = await dialog.showOpenDialog(win!, {
      title: getMainMessages(getMainLang()).dialogs.chooseSlicerMcpTitle,
      defaultPath: svc.executable(),
      properties: ['openFile'],
      filters: [{ name: 'Anycubic Slicer MCP', extensions: ['exe'] }],
    });
    if (result.canceled || !result.filePaths[0]) return false;
    await svc.setExecutable(result.filePaths[0]);
    return true;
  });
  sliceHandle('chooseModel', async () => {
    const result = await dialog.showOpenDialog(win!, {
      title: getMainMessages(getMainLang()).dialogs.chooseStlTitle,
      properties: ['openFile'],
      filters: [{ name: 'STL', extensions: ['stl'] }],
    });
    return result.canceled || !result.filePaths[0] ? null : svc.selectModel(result.filePaths[0]);
  });
  sliceHandle('profiles', (printer: string) => svc.profiles(printer));
  sliceHandle('retryWithBaseProfile', (jobId: string) => svc.retryWithBaseProfile(jobId));
  sliceHandle('start', (request: SliceRequest) => svc.start(request));
  sliceHandle('list', () => db.listSliceJobs());
  sliceHandle('cancel', (jobId: string) => svc.cancel(jobId));
  sliceHandle('preview', (jobId: string) => svc.preview(jobId));
  sliceHandle('reveal', async (jobId: string) => {
    const error = await shell.openPath(await svc.outputFolder(jobId));
    if (error) throw new Error(error);
  });
}

function registerOpportunitiesIpc() {
  if (!opportunities) return;
  const opp = opportunities;
  windowHandle('opportunities:list', () => opp.refresh());
  windowHandle('opportunities:chooseFolder', async () => {
    const result = await dialog.showOpenDialog(win!, {
      title: 'Carpeta de investigación semanal', defaultPath: opp.folder(), properties: ['openDirectory'],
    });
    if (result.canceled || !result.filePaths[0]) return false;
    await opp.setFolder(result.filePaths[0]);
    return true;
  });
  windowHandle('opportunities:importReport', async () => {
    const result = await dialog.showOpenDialog(win!, {
      title: 'Importar informe semanal', defaultPath: opp.folder(), properties: ['openFile'],
      filters: [{ name: 'Informe JSON', extensions: ['json'] }],
    });
    return result.canceled || !result.filePaths[0] ? 0 : opp.importFile(result.filePaths[0]);
  });
  windowHandle('opportunities:review', (key: string, decision: 'approved' | 'discarded') => opp.review(key, decision));
  windowHandle('opportunities:selectModel', async (key: string, attribution: string | null) => {
    const result = await dialog.showOpenDialog(win!, {
      title: 'Seleccionar STL propio o autorizado', properties: ['openFile'],
      filters: [{ name: 'STL', extensions: ['stl'] }],
    });
    return result.canceled || !result.filePaths[0] ? null : opp.attachModel(key, result.filePaths[0], attribution);
  });
  windowHandle('opportunities:prepareSlice', (key: string) => {
    if (!slicing) throw new Error(getMainMessages(getMainLang()).dialogs.unauthorizedOriginError);
    return slicing.selectModel(opp.modelPath(key));
  });
  windowHandle('opportunities:readModel', (key: string) => opp.readModel(key));
  windowHandle('opportunities:saveImages', (key: string, images: Uint8Array[]) => opp.saveImages(key, images));
  windowHandle('opportunities:thumbnail', (key: string) => opp.thumbnail(key));
  windowHandle('opportunities:reveal', async (key: string) => {
    const error = await shell.openPath(await opp.outputFolder(key));
    if (error) throw new Error(error);
  });
}

let cachedLanguagePack: unknown = null;

function registerLanguagePack() {
  cachedLanguagePack = null;
  try {
    const file = path.join(app.getPath('userData'), 'translations.v1.json');
    if (fs.existsSync(file)) {
      if (fs.statSync(file).size > 1024 * 1024) throw new Error('Language pack exceeds 1 MiB');
      const data: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file)));
      if (!installLanguagePack(data)) throw new Error('Invalid language pack');
      cachedLanguagePack = data;
    }
  } catch {
    console.warn('[localization] Using bundled catalogs because translations.v1.json could not be loaded.');
  }
}

function registerIpc() {
  handle('db:load', () => {
    const snap = db.load();
    return cachedLanguagePack ? { ...snap, languagePack: cachedLanguagePack } : snap;
  });
  handle('db:upsertRoll', (r) => db.upsertRoll(r));
  handle('db:upsertRolls', (r) => db.upsertRolls(r));
  handle('db:deleteRoll', (id) => db.deleteRoll(id));
  handle('db:restoreRoll', (r, u) => db.restoreRoll(r, u));
  handle('db:logUsage', (e, r) => db.logUsage(e, r));
  handle('db:deleteUsage', (id, r) => db.deleteUsage(id, r));
  handle('db:upsertShopping', (s) => db.upsertShopping(s));
  handle('db:deleteShopping', (id) => db.deleteShopping(id));
  handle('db:receiveOrder', (id, roll) => db.receiveOrder(id, roll));
  handle('db:upsertOrder', (o) => db.upsertOrder(o));
  handle('db:deleteOrder', (id) => db.deleteOrder(id));
  handle('db:upsertGcodeJob', (j) => db.upsertGcodeJob(j));
  handle('db:deleteGcodeJob', (id) => db.deleteGcodeJob(id));
  handle('db:setSetting', (k, v) => {
    if (k === SLICER_EXECUTABLE_SETTING || k === RESEARCH_FOLDER_SETTING) {
      throw new Error(getMainMessages(getMainLang()).dialogs.changePathInToolError);
    }
    db.setSetting(k, v);
    refreshSettingsCache();
    if (k === 'watchedGcodeFolder') {
      setupWatchedFolder(String(v || ''));
    } else if (k === 'language' && tray !== null) {
      refreshTrayMenu();
    }
  });
  handle('db:changeDemo', (change) => db.changeDemo(change));
  handle('db:replaceAll', (d) => db.replaceAll(d));
  handle('db:path', () => db.file);

  handle('backup:create', async () => {
    const msgs = getMainMessages(getMainLang()).dialogs;
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const r = await dialog.showSaveDialog(win!, {
      title: msgs.backupCreateTitle,
      defaultPath: path.join(app.getPath('documents'), `filoteca-backup-${stamp}.db`),
      filters: [{ name: msgs.backupFilterName, extensions: ['db'] }],
    });
    if (r.canceled || !r.filePath) return null;
    db.backupTo(r.filePath);
    return r.filePath;
  });

  handle('backup:restore', async () => {
    const msgs = getMainMessages(getMainLang()).dialogs;
    const r = await dialog.showOpenDialog(win!, {
      title: msgs.backupRestoreTitle,
      properties: ['openFile'],
      filters: [{ name: msgs.backupFilterName, extensions: ['db'] }],
    });
    if (r.canceled || !r.filePaths[0]) return false;
    if (slicing?.busy) throw new Error(msgs.slicingBusyRestoreError);
    db.restoreFrom(r.filePaths[0], getMainLang());
    db.interruptSliceJobs();
    refreshSettingsCache();
    setupWatchedFolder(cachedSettings.watchedGcodeFolder || '');
    if (tray !== null) {
      refreshTrayMenu();
    }
    return true;
  });

  handle('file:save', async (content: string, defaultName: string, filters) => {
    const r = await dialog.showSaveDialog(win!, {
      defaultPath: path.join(app.getPath('documents'), defaultName),
      filters,
    });
    if (r.canceled || !r.filePath) return null;
    fs.writeFileSync(r.filePath, content, 'utf8');
    return r.filePath;
  });

  handle('file:open', async (filters) => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters });
    if (r.canceled || !r.filePaths[0]) return null;
    const p = r.filePaths[0];
    const stat = fs.statSync(p);
    if (stat.size > 25 * 1024 * 1024) throw new Error(getMainMessages(getMainLang()).dialogs.fileTooLargeError);
    return { name: path.basename(p), content: fs.readFileSync(p, 'utf8') };
  });

  ipcMain.handle('file:openMultiple', async (_e, filters?: FileFilter[]): Promise<string[]> => {
    try {
      const activeWin = win && !win.isDestroyed() ? win : undefined;
      const msgs = getMainMessages(getMainLang()).dialogs;
      const defaultFilters: FileFilter[] = [
        { name: msgs.slicerFilesFilter, extensions: ['gcode', '3mf', 'metadata'] },
        { name: msgs.allFilesFilter, extensions: ['*'] },
      ];
      const opts: Electron.OpenDialogOptions = {
        properties: ['openFile', 'multiSelections'],
        filters: filters && filters.length > 0 ? filters : defaultFilters,
      };
      const r = activeWin ? await dialog.showOpenDialog(activeWin, opts) : await dialog.showOpenDialog(opts);
      return r.canceled ? [] : r.filePaths;
    } catch (err) {
      console.error('[ipc] file:openMultiple', err);
      return [];
    }
  });

  ipcMain.handle(
    'file:saveTextFile',
    async (
      _e,
      opts: { defaultName: string; content: string; filters?: FileFilter[] },
    ): Promise<{ ok: boolean; path?: string }> => {
      try {
        const activeWin = win && !win.isDestroyed() ? win : undefined;
        const dialogOpts: Electron.SaveDialogOptions = {
          defaultPath: path.join(app.getPath('documents'), opts?.defaultName || 'export.txt'),
          filters: opts?.filters,
        };
        const r = activeWin
          ? await dialog.showSaveDialog(activeWin, dialogOpts)
          : await dialog.showSaveDialog(dialogOpts);
        if (r.canceled || !r.filePath) return { ok: false };
        await fs.promises.writeFile(r.filePath, opts?.content ?? '', 'utf8');
        return { ok: true, path: r.filePath };
      } catch (err) {
        console.error('[ipc] file:saveTextFile', err);
        return { ok: false };
      }
    },
  );

  handle('file:selectFolder', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    return r.filePaths[0];
  });

  handle('file:parseGcodePath', async (filepath: string) => {
    const snapshot = db.load();
    return parseGcodeFileFromDisk(
      filepath,
      getThumbnailsDir(),
      snapshot.rolls,
      snapshot.settings.rememberedMappings,
      getMainLang(),
    );
  });

  handle('file:parseGcodeBatch', async (filepaths: string[]): Promise<GcodeJob[]> => {
    if (!Array.isArray(filepaths) || filepaths.length === 0) return [];
    const snapshot = db.load();
    const thumbsDir = getThumbnailsDir();
    const lang = getMainLang();
    const jobs: GcodeJob[] = [];
    for (const fp of filepaths) {
      if (typeof fp !== 'string' || !fp) continue;
      const job = parseGcodeFileFromDisk(fp, thumbsDir, snapshot.rolls, snapshot.settings.rememberedMappings, lang);
      if (job) jobs.push(job);
    }
    return jobs;
  });

  handle('companion:listProcesses', async () => {
    return new Promise((resolve) => {
      if (process.platform !== 'win32') return resolve([]);
      exec('tasklist /fo csv /nh', { windowsHide: true, timeout: 4000 }, (_err, stdout) => {
        if (!stdout) return resolve([]);
        const lines = stdout.split(/\r?\n/);
        const matches: string[] = [];
        const keywords = ['anycubic', 'orca', 'bambu', 'prusa', 'cura', 'slicer'];
        for (const line of lines) {
          const parts = line.split(',');
          if (parts.length > 0) {
            const exe = parts[0].replace(/"/g, '').trim();
            if (exe && keywords.some((k) => exe.toLowerCase().includes(k)) && !matches.includes(exe)) {
              matches.push(exe);
            }
          }
        }
        resolve(matches);
      });
    });
  });

  handle('companion:closeIfFinished', async () => {
    const unreviewed = db.countUnreviewedGcodeJobs();
    if (openedByCompanion && unreviewed === 0 && cachedSettings.companionAutoClose) {
      quitting = true;
      app.quit();
    }
  });

  ipcMain.on('win:setTheme', (_e, dark: boolean) => {
    if (!win) return;
    win.setBackgroundColor(dark ? '#0d0e10' : '#f4f3ef');
    try {
      win.setTitleBarOverlay(overlayColors(dark));
    } catch {
      /* plataformas sin overlay */
    }
  });
  ipcMain.on('win:setTray', (_e, enabled: boolean, toTray: boolean) => setTray(enabled, toTray));
  ipcMain.on('win:openDataFolder', () => shell.openPath(app.getPath('userData')));
  ipcMain.on('win:showNotification', (_e, title: string, body: string) => {
    if (Notification.isSupported()) {
      new Notification({ title, body, icon: appIcon() }).show();
    }
  });
  ipcMain.on('win:openExternal', (_e, url: string) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
  });
}

// --------------------------------------------------------------------- arranque
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();

    // Comprueba argumento CLI: --importar-gcode <ruta> o archivo .gcode/.3mf
    const idx = argv.indexOf('--importar-gcode');
    let target = '';
    if (idx !== -1 && argv[idx + 1]) {
      target = argv[idx + 1];
    } else {
      const cand = argv.find((a) => a.toLowerCase().endsWith('.gcode') || a.toLowerCase().endsWith('.3mf'));
      if (cand) target = cand;
    }
    if (target && fs.existsSync(target)) {
      const snapshot = db.load();
      const job = parseGcodeFileFromDisk(
        target,
        getThumbnailsDir(),
        snapshot.rolls,
        snapshot.settings.rememberedMappings,
        getMainLang(),
      );
      if (job) {
        db.upsertGcodeJob(job);
        win.webContents.send('gcode-imported', job);
      }
    }
  });

  app.whenReady().then(async () => {
    registerLanguagePack();
    const MEDIA_MIME: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml',
    };
    try {
      protocol.handle('filoteca-media', async (request) => {
        try {
          const urlObj = new URL(request.url);
          let targetPath = urlObj.searchParams.get('path');
          if (!targetPath) {
            let raw = request.url.replace(/^filoteca-media:\/\//, '');
            if (raw.startsWith('local/')) raw = raw.slice(6);
            targetPath = decodeURIComponent(raw);
            if (/^\/[a-zA-Z]:/.test(targetPath)) targetPath = targetPath.slice(1);
          }
          if (!targetPath) return new Response('Not found', { status: 404 });

          const thumbsRoot = path.resolve(getThumbnailsDir());
          const resolvedTarget = path.resolve(targetPath);
          const rel = path.relative(thumbsRoot, resolvedTarget);
          if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) {
            return new Response('Forbidden', { status: 403 });
          }

          const ext = path.extname(resolvedTarget).toLowerCase();
          const mime = MEDIA_MIME[ext];
          if (!mime) {
            return new Response('Forbidden', { status: 403 });
          }

          const buf = await fs.promises.readFile(resolvedTarget);
          return new Response(buf, {
            headers: {
              'Content-Type': mime,
              'Cache-Control': 'public, max-age=86400',
            },
          });
        } catch (err) {
          const code = (err as NodeJS.ErrnoException)?.code;
          if (code === 'ENOENT' || code === 'ENOTDIR' || code === 'EISDIR') {
            return new Response('Not found', { status: 404 });
          }
          return new Response('Not found', { status: 404 });
        }
      });
    } catch (e) {
      console.warn('[protocol] Could not register filoteca-media:', e);
    }

    Menu.setApplicationMenu(null);
    db = new FilotecaDb(app.getPath('userData'));
    try {
      await db.init(localeToLang(app.getLocale()));
      db.interruptSliceJobs();
    } catch (err) {
      const msgs = getMainMessages(localeToLang(app.getLocale())).dialogs;
      dialog.showErrorBox(msgs.dbOpenErrorTitle, msgs.dbOpenErrorBody((err as Error).message));
      app.exit(1);
      return;
    }
    if (isExperimentalBuild) {
      slicing = new SlicingService(db, app.getPath('userData'));
      const executableFolder = path.dirname(app.getPath('exe'));
      const packageRoot = !app.isPackaged ? path.join(app.getAppPath(), 'release', 'experimental')
        : process.env.PORTABLE_EXECUTABLE_DIR ?? (path.basename(executableFolder) === 'win-unpacked'
          ? path.dirname(executableFolder) : executableFolder);
      const releaseRoot = path.dirname(packageRoot);
      const researchRoot = path.basename(releaseRoot) === 'experimental' && path.basename(packageRoot) === app.getVersion()
        ? releaseRoot : packageRoot;
      opportunities = new OpportunitiesService(db, app.getPath('userData'),
        process.env.FILOTECA_RESEARCH_DIR || path.join(researchRoot, 'investigacion-semanal'));
    }
    refreshSettingsCache();
    registerIpc();
    if (isExperimentalBuild) {
      registerSlicingIpc();
      registerOpportunitiesIpc();
    }
    createWindow();

    // Activa carpeta vigilada si está configurada
    try {
      if (cachedSettings.watchedGcodeFolder) {
        setupWatchedFolder(cachedSettings.watchedGcodeFolder);
      }
    } catch {
      /* Ignorar */
    }

    // Iniciar watchers e ingestión automática (escaneo inicial diferido post ready-to-show)
    startTempDirWatcher();
    startCompanionWatcher();

    // Comprueba argumento CLI en el primer arranque
    const idx = process.argv.indexOf('--importar-gcode');
    let initialTarget = '';
    if (idx !== -1 && process.argv[idx + 1]) {
      initialTarget = process.argv[idx + 1];
    } else {
      const cand = process.argv.find((a) => a.toLowerCase().endsWith('.gcode') || a.toLowerCase().endsWith('.3mf'));
      if (cand) initialTarget = cand;
    }
    if (initialTarget && fs.existsSync(initialTarget)) {
      setTimeout(() => {
        const snapshot = db.load();
        const job = parseGcodeFileFromDisk(
          initialTarget,
          getThumbnailsDir(),
          snapshot.rolls,
          snapshot.settings.rememberedMappings,
          getMainLang(),
        );
        if (job && win) {
          db.upsertGcodeJob(job);
          win.webContents.send('gcode-imported', job);
        }
      }, 1200);
    }
  });

  app.on('before-quit', (event) => {
    quitting = true;
    if (slicing?.busy) {
      event.preventDefault();
      void slicing.stop()?.finally(() => app.quit());
    }
    if (tempScanTimer) {
      clearTimeout(tempScanTimer);
      tempScanTimer = null;
    }
    if (companionCheckInterval) {
      clearInterval(companionCheckInterval);
      companionCheckInterval = null;
    }
    if (tempRescanInterval) {
      clearInterval(tempRescanInterval);
      tempRescanInterval = null;
    }
    try {
      db?.flushNow();
    } catch {
      /* Ignorar */
    }
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
