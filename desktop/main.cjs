// GiroLife para Windows · proceso principal de Electron.
// Ventana principal + bandeja del sistema + widgets de escritorio (ventanas pequeñas sin marco).
const { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, screen, shell } = require('electron');
const fs = require('fs');
const path = require('path');

// Modo Beta: programa independiente («GiroLife Beta») con su propia carpeta de datos.
// Se activa en la compilación (extraMetadata.beta en el package.json empaquetado) o en desarrollo con GIRO_BETA=1.
const BETA = !!require('./package.json').beta || process.env.GIRO_BETA === '1';
const APP_NAME = BETA ? 'GiroLife Beta' : 'GiroLife';
if (BETA) {
  // Carpeta userData distinta (localStorage, ajustes de widgets, bloqueo de instancia única…). La estable no se toca.
  app.setName(APP_NAME);
  app.setPath('userData', path.join(app.getPath('appData'), APP_NAME));
}

const WEB = app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(__dirname, '..', 'dist-desktop');
// El icono va dentro del paquete (desktop/icon.png, copia de build/icon.png): así no hay que copiarlo aparte al compilar.
const ICON_PATH = path.join(__dirname, 'icon.png');
// Se lee como buffer (fs entiende el paquete asar); si fallara, la app arranca igual con el icono por defecto.
let ICON;
try { ICON = nativeImage.createFromBuffer(fs.readFileSync(ICON_PATH)); if (ICON.isEmpty()) ICON = undefined; } catch { ICON = undefined; }
const PAGE = path.join(WEB, 'desktop.html');

// Tamaños de cada widget: plegado (pequeño) y desplegado (mini ventana con la sección completa)
const WIDGETS = {
  calendar: { label: 'Widget · Calendario de hoy', small: [320, 190], big: [780, 720] },
  habits: { label: 'Widget · Hábitos', small: [260, 170], big: [560, 720] },
};

const DEFAULT_PREFS = {
  autostart: false,
  widgets: {
    calendar: { enabled: true, x: null, y: null, small: null, big: null },
    habits: { enabled: true, x: null, y: null, small: null, big: null },
  },
  onTop: false,
};

let prefs = DEFAULT_PREFS;
let main = null;
let tray = null;
let quitting = false;
const widgetWins = {};
const prefsFile = () => path.join(app.getPath('userData'), 'desktop-prefs.json');

function loadPrefs() {
  try {
    const p = JSON.parse(fs.readFileSync(prefsFile(), 'utf8'));
    prefs = {
      autostart: !!p.autostart,
      onTop: !!p.onTop,
      widgets: {
        calendar: { ...DEFAULT_PREFS.widgets.calendar, ...(p.widgets && p.widgets.calendar) },
        habits: { ...DEFAULT_PREFS.widgets.habits, ...(p.widgets && p.widgets.habits) },
      },
    };
  } catch {
    prefs = JSON.parse(JSON.stringify(DEFAULT_PREFS));
  }
}
function savePrefs() {
  try {
    fs.writeFileSync(prefsFile(), JSON.stringify(prefs, null, 2));
  } catch (e) {
    console.error('No se pudieron guardar los ajustes', e);
  }
}
function broadcastPrefs() {
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w.isDestroyed()) w.webContents.send('prefs', prefs);
  }
}

// ---------- Ventana principal ----------
function openMain(tab) {
  if (main && !main.isDestroyed()) {
    if (main.isMinimized()) main.restore();
    main.show();
    main.focus();
    if (tab) main.webContents.send('nav', tab);
    return;
  }
  main = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 980,
    minHeight: 640,
    backgroundColor: '#0a0806',
    title: APP_NAME,
    icon: ICON,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#0a0806', symbolColor: '#fb923c', height: 38 },
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false },
  });
  main.setMenuBarVisibility(false);
  main.on('page-title-updated', (e) => e.preventDefault()); // el título de la ventana no lo cambia la página
  main.loadFile(PAGE, { hash: tab ? `/app/${tab}` : '/app' });
  main.once('ready-to-show', () => main.show());
  main.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  main.on('close', (e) => {
    // Con widgets activos, cerrar la ventana la oculta (los widgets siguen vivos); si no, se sale.
    const anyWidget = Object.values(prefs.widgets).some((w) => w.enabled);
    if (!quitting && anyWidget) {
      e.preventDefault();
      main.hide();
    }
  });
  main.on('closed', () => {
    main = null;
  });
}

// ---------- Widgets ----------
function defaultPos(id, size) {
  const wa = screen.getPrimaryDisplay().workArea;
  const order = Object.keys(WIDGETS).indexOf(id);
  const x = wa.x + wa.width - size[0] - 24;
  const y = wa.y + 24 + (order <= 0 ? 0 : WIDGETS.calendar.small[1] + 16);
  return { x, y };
}
function clampToScreen(b) {
  const wa = screen.getDisplayMatching(b).workArea;
  const x = Math.min(Math.max(b.x, wa.x), wa.x + wa.width - b.width);
  const y = Math.min(Math.max(b.y, wa.y), wa.y + wa.height - b.height);
  return { ...b, x, y };
}

// Tamaño recordado: del widget (small) o de su ventana central (big)
function sizeOf(id, big) {
  const def = WIDGETS[id];
  const saved = prefs.widgets[id][big ? 'big' : 'small'];
  const base = big ? def.big : def.small;
  return saved && saved[0] >= 180 && saved[1] >= 120 ? saved : base;
}

function openWidget(id) {
  const def = WIDGETS[id];
  if (!def || (widgetWins[id] && !widgetWins[id].isDestroyed())) return;
  const p = prefs.widgets[id];
  const [w, h] = sizeOf(id, false);
  const pos = p.x == null || p.y == null ? defaultPos(id, def.small) : { x: p.x, y: p.y };
  const win = new BrowserWindow({
    ...clampToScreen({ x: pos.x, y: pos.y, width: w, height: h }),
    minWidth: 220,
    minHeight: 140,
    frame: false,
    // 'toolbar' = ventana de herramientas: no sale en Alt+Tab ni en la barra de tareas
    type: 'toolbar',
    backgroundColor: '#050403',
    resizable: true,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    alwaysOnTop: !!prefs.onTop,
    skipTaskbar: true,
    focusable: true,
    show: false,
    title: def.label,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false },
  });
  win.loadFile(PAGE, { hash: `/widget/${id}` });
  win.once('ready-to-show', () => win.showInactive());
  win.on('moved', () => {
    if (win.isDestroyed()) return;
    const b = win.getBounds();
    prefs.widgets[id].x = b.x;
    prefs.widgets[id].y = b.y;
    savePrefs();
  });
  // Tamaño elegido por el usuario: se recuerda por separado para plegado y desplegado
  win.on('resized', () => {
    if (win.isDestroyed()) return;
    const b = win.getBounds();
    prefs.widgets[id].small = [b.width, b.height];
    prefs.widgets[id].x = b.x;
    prefs.widgets[id].y = b.y;
    savePrefs();
  });
  win.on('closed', () => {
    delete widgetWins[id];
  });
  widgetWins[id] = win;
}
function closeWidget(id) {
  if (typeof closePanel === 'function') closePanel(id);
  const w = widgetWins[id];
  if (w && !w.isDestroyed()) w.destroy();
  delete widgetWins[id];
}
function setWidgetEnabled(id, enabled) {
  if (!prefs.widgets[id]) return;
  prefs.widgets[id].enabled = enabled;
  savePrefs();
  if (enabled) openWidget(id);
  else closeWidget(id);
  buildTray();
  broadcastPrefs();
}

// ---------- Ventana central (panel) ----------
// El widget no se mueve ni cambia de tamaño: al pulsarlo se abre esta ventana en el centro de la pantalla
// donde está el widget. Se cierra al hacer clic fuera, con Esc o con su botón.
const panelWins = {};
const panelClosedAt = {};

function openPanel(id) {
  const def = WIDGETS[id];
  if (!def) return;
  const existing = panelWins[id];
  if (existing && !existing.isDestroyed()) {
    existing.focus();
    return;
  }
  // Si acaba de cerrarse por perder el foco (el clic en el widget), el mismo clic cierra: no se reabre
  if (Date.now() - (panelClosedAt[id] || 0) < 400) return;
  const w = widgetWins[id];
  const display = w && !w.isDestroyed() ? screen.getDisplayMatching(w.getBounds()) : screen.getPrimaryDisplay();
  const wa = display.workArea;
  const [pw, ph] = sizeOf(id, true);
  const width = Math.min(pw, wa.width - 40);
  const height = Math.min(ph, wa.height - 40);
  const win = new BrowserWindow({
    x: Math.round(wa.x + (wa.width - width) / 2),
    y: Math.round(wa.y + (wa.height - height) / 2),
    width,
    height,
    minWidth: 360,
    minHeight: 320,
    frame: false,
    type: 'toolbar',
    backgroundColor: '#050403',
    resizable: true,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    title: def.label,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false },
  });
  win.loadFile(PAGE, { hash: `/panel/${id}` });
  win.once('ready-to-show', () => win.show());
  win.on('resized', () => {
    if (win.isDestroyed()) return;
    const b = win.getBounds();
    prefs.widgets[id].big = [b.width, b.height];
    savePrefs();
  });
  win.on('blur', () => {
    // Pequeña espera: si el foco pasa a un diálogo de la propia ventana no se cierra
    setTimeout(() => {
      if (!win.isDestroyed() && !win.isFocused() && !win.webContents.isDevToolsFocused()) win.close();
    }, 120);
  });
  win.on('closed', () => {
    panelClosedAt[id] = Date.now();
    delete panelWins[id];
  });
  panelWins[id] = win;
}
function closePanel(id) {
  const w = panelWins[id];
  if (w && !w.isDestroyed()) w.close();
}

ipcMain.handle('panel:open', (e, id) => openPanel(id));
ipcMain.handle('panel:close', (e, id) => closePanel(id));
ipcMain.handle('widget:hide', (e, id) => setWidgetEnabled(id, false));
ipcMain.handle('widget:set', (e, id, enabled) => setWidgetEnabled(id, enabled));
ipcMain.handle('app:openMain', (e, tab) => openMain(tab));
ipcMain.handle('prefs:get', () => prefs);
ipcMain.handle('app:ontop', (e, on) => setOnTop(on));
ipcMain.handle('app:autostart', (e, on) => setAutostart(on));

function setOnTop(on) {
  prefs.onTop = on;
  savePrefs();
  for (const w of Object.values(widgetWins)) if (w && !w.isDestroyed()) w.setAlwaysOnTop(on);
  buildTray();
  broadcastPrefs();
}

function setAutostart(on) {
  prefs.autostart = on;
  savePrefs();
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: on, args: ['--hidden'], ...(BETA ? { name: APP_NAME } : {}) });
  buildTray();
  broadcastPrefs();
}

// ---------- Bandeja ----------
function buildTray() {
  if (!tray) {
    if (!ICON) return;
    tray = new Tray(ICON.resize({ width: 16, height: 16 }));
    tray.setToolTip(APP_NAME);
    tray.on('click', () => openMain());
  }
  const items = [
    { label: `Abrir ${APP_NAME}`, click: () => openMain() },
    { type: 'separator' },
    ...Object.keys(WIDGETS).map((id) => ({
      label: WIDGETS[id].label,
      type: 'checkbox',
      checked: !!prefs.widgets[id].enabled,
      click: (mi) => setWidgetEnabled(id, mi.checked),
    })),
    { type: 'separator' },
    { label: 'Widgets siempre encima', type: 'checkbox', checked: !!prefs.onTop, click: (mi) => setOnTop(mi.checked) },
    { label: 'Iniciar con Windows', type: 'checkbox', checked: !!prefs.autostart, click: (mi) => setAutostart(mi.checked) },
    { type: 'separator' },
    {
      label: 'Salir',
      click: () => {
        quitting = true;
        app.quit();
      },
    },
  ];
  tray.setContextMenu(Menu.buildFromTemplate(items));
}

// ---------- Arranque ----------
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => openMain());
  app.on('before-quit', () => {
    quitting = true;
  });
  app.whenReady().then(() => {
    loadPrefs();
    // Actualizaciones automáticas (solo con la app instalada). Cada edición busca SOLO sus propios instaladores.
    require('./updater.cjs').setupUpdater({ beta: BETA, getMain: () => main, beforeInstall: () => { quitting = true; } });
    buildTray();
    for (const id of Object.keys(WIDGETS)) if (prefs.widgets[id].enabled) openWidget(id);
    const hidden = process.argv.includes('--hidden');
    if (!hidden || !Object.values(prefs.widgets).some((w) => w.enabled)) openMain();
  });
  // Sin ventanas abiertas (ni widgets) no queda nada que mostrar: se sale.
  app.on('window-all-closed', () => app.quit());
}
