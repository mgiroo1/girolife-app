// Actualizaciones automáticas de GiroLife / GiroLife Beta (electron-updater + GitHub Releases).
//
// Por qué no se deja a electron-updater elegir la release en GitHub: este repositorio publica también las
// releases del APK (vX.Y) y las de la otra edición (estable/beta). Con el proveedor «github» el updater toma la
// release más reciente del feed, y podría ofrecer a la Beta un instalador estable (o fallar al no hallar el .yml).
// Aquí se consulta la API de GitHub y se elige la release correcta por canal:
//   · Estable → última release NO pre-release con latest.yml e instalador «GiroLife-Setup-*.exe».
//   · Beta    → última pre-release con beta.yml e instalador «GiroLife-Beta-Setup-*.exe».
// Después se apunta el updater a esa release concreta (proveedor genérico) y se vuelve a comprobar el nombre del
// instalador y la versión antes de permitir la descarga y la instalación.
const { app, net, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

const GH = { owner: 'mgiroo1', repo: 'girolife-app' };
const FIRST_CHECK_MS = 8000;
const EVERY_MS = 6 * 60 * 60 * 1000;

function setupUpdater({ beta, getMain, beforeInstall }) {
  const channel = beta ? 'beta' : 'latest';
  const prefix = beta ? 'GiroLife-Beta-Setup-' : 'GiroLife-Setup-';
  const state = {
    supported: app.isPackaged,
    beta,
    current: app.getVersion(),
    status: 'idle', // idle | checking | available | downloading | downloaded | none | error
    version: null,
    notes: '',
    percent: 0,
    message: '',
    manual: false,
  };

  // ---- registro (consola + archivo en la carpeta de datos de cada edición) ----
  const logFile = () => path.join(app.getPath('userData'), 'updater.log');
  const write = (lvl, args) => {
    const line = `${new Date().toISOString()} [${lvl}] ${args.map((a) => (a instanceof Error ? a.stack || a.message : typeof a === 'string' ? a : JSON.stringify(a))).join(' ')}`;
    console[lvl === 'error' ? 'error' : 'log'](line);
    try { fs.appendFileSync(logFile(), `${line}\n`); } catch { /* sin registro en archivo */ }
  };
  const logger = { info: (...a) => write('info', a), warn: (...a) => write('warn', a), error: (...a) => write('error', a), debug: (...a) => write('debug', a) };

  const emit = (name, extra) => {
    const w = getMain();
    if (w && !w.isDestroyed()) w.webContents.send(name, { ...(extra || {}), state: { ...state } });
  };
  const set = (patch, ev, extra) => { Object.assign(state, patch); if (ev) emit(ev, extra); };

  ipcMain.handle('update:state', () => ({ ...state }));
  if (!app.isPackaged) {
    // En desarrollo no hay instalador que actualizar
    ipcMain.handle('update:check', () => ({ ...state }));
    ipcMain.handle('update:download', () => ({ ...state }));
    ipcMain.handle('update:install', () => ({ ...state }));
    return;
  }

  const { autoUpdater } = require('electron-updater');
  autoUpdater.logger = logger;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.channel = channel; // asignar channel activa allowDowngrade…
  autoUpdater.allowPrerelease = beta;
  autoUpdater.allowDowngrade = false; // …por eso se desactiva DESPUÉS

  // electron-updater lee «app-update.yml» (lo genera electron-builder SOLO si hay `publish` en la config) para saber, entre otras
  // cosas, el nombre de su carpeta de caché al descargar. Aquí no lo generamos (publicamos con publish-release.cjs), así que se
  // le da esa configuración en memoria: sin esto, «Actualizar» fallaba con ENOENT …\resources\app-update.yml.
  autoUpdater.configOnDisk = {
    value: Promise.resolve({
      provider: 'generic',
      url: `https://github.com/${GH.owner}/${GH.repo}/releases/latest/download`,
      channel,
      updaterCacheDirName: beta ? 'girolife-pc-beta-updater' : 'girolife-pc-updater',
    }),
  };

  const baseName = (info) => {
    const f = (info && info.files && info.files[0] && info.files[0].url) || (info && info.path) || '';
    return path.basename(decodeURIComponent(String(f)));
  };
  // ¿Es un instalador de ESTA edición? (nombre y versión coherentes con el canal)
  const okInstaller = (info) => {
    const name = baseName(info);
    const v = String((info && info.version) || '');
    const betaVersion = /-beta\./.test(v);
    return name.startsWith(prefix) && name.endsWith('.exe') && betaVersion === beta;
  };

  autoUpdater.on('update-available', (info) => {
    if (!okInstaller(info)) {
      logger.error('Instalador rechazado (no es de esta edición):', baseName(info), info && info.version);
      set({ status: 'none', version: null, message: '' }, 'update:not-available');
      return;
    }
    const notes = typeof info.releaseNotes === 'string' ? info.releaseNotes : state.notes;
    set({ status: 'available', version: info.version, notes: String(notes || '').slice(0, 600), percent: 0, message: '' }, 'update:available', { version: info.version, notes: String(notes || '').slice(0, 600) });
  });
  autoUpdater.on('update-not-available', () => set({ status: 'none', version: null, message: '' }, 'update:not-available'));
  autoUpdater.on('download-progress', (p) => set({ status: 'downloading', percent: Math.round(p.percent || 0) }, 'update:progress', { percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', (info) => {
    const file = path.basename(String(info.downloadedFile || ''));
    if (!okInstaller(info) || (file && !file.startsWith(prefix))) {
      logger.error('Descarga rechazada:', file);
      set({ status: 'error', message: 'El instalador descargado no corresponde a esta edición.' }, 'update:error', { message: state.message });
      return;
    }
    set({ status: 'downloaded', version: info.version, percent: 100 }, 'update:downloaded', { version: info.version });
  });
  autoUpdater.on('error', (e) => {
    logger.error('Error del actualizador:', e);
    set({ status: 'error', message: (e && e.message ? e.message : String(e)).split('\n')[0].slice(0, 200) }, 'update:error', { message: state.message });
  });

  // Elige la release de GitHub que corresponde a esta edición
  async function pickRelease() {
    const res = await net.fetch(`https://api.github.com/repos/${GH.owner}/${GH.repo}/releases?per_page=40`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'GiroLife-updater' },
    });
    if (!res.ok) throw new Error(`GitHub respondió ${res.status}`);
    const list = await res.json();
    const rel = list.find((r) => {
      if (r.draft || !!r.prerelease !== beta) return false;
      const names = (r.assets || []).map((a) => a.name);
      return names.includes(`${channel}.yml`) && names.some((n) => n.startsWith(prefix) && n.endsWith('.exe'));
    });
    return rel ? { tag: rel.tag_name, notes: String(rel.body || '') } : null;
  }

  let busy = false;
  async function check(manual) {
    if (busy || state.status === 'downloading' || state.status === 'downloaded') return { ...state };
    busy = true;
    set({ status: 'checking', message: '', manual: !!manual }, 'update:checking');
    try {
      const rel = await pickRelease();
      if (!rel) {
        set({ status: 'none', version: null }, 'update:not-available');
        return { ...state };
      }
      state.notes = rel.notes;
      autoUpdater.setFeedURL({ provider: 'generic', url: `https://github.com/${GH.owner}/${GH.repo}/releases/download/${rel.tag}`, channel });
      autoUpdater.allowDowngrade = false;
      await autoUpdater.checkForUpdates(); // los eventos de arriba actualizan el estado
    } catch (e) {
      logger.error('Comprobación fallida:', e);
      set({ status: 'error', message: (e && e.message ? e.message : String(e)).split('\n')[0].slice(0, 200) }, 'update:error', { message: state.message });
    } finally {
      busy = false;
    }
    return { ...state };
  }

  ipcMain.handle('update:check', () => check(true));
  ipcMain.handle('update:download', async () => {
    if (state.status !== 'available') return { ...state };
    set({ status: 'downloading', percent: 0 }, 'update:progress', { percent: 0 });
    try { await autoUpdater.downloadUpdate(); } catch (e) { logger.error('Descarga fallida:', e); }
    return { ...state };
  });
  ipcMain.handle('update:install', () => {
    if (state.status !== 'downloaded') return { ...state };
    beforeInstall();
    autoUpdater.quitAndInstall(false, true);
    return { ...state };
  });

  setTimeout(() => check(false), FIRST_CHECK_MS);
  setInterval(() => check(false), EVERY_MS);
}

module.exports = { setupUpdater };
