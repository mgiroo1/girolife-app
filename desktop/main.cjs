// GiroLife para Windows · proceso principal de Electron.
// Ventana principal + bandeja del sistema + widgets de escritorio (ventanas pequeñas sin marco).
const { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, screen, shell } = require('electron');
const fs = require('fs');
const path = require('path');

const WEB = app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(__dirname, '..', 'dist-desktop');
const ICON = app.isPackaged ? path.join(process.resourcesPath, 'icon.png') : path.join(__dirname, '..', 'build', 'icon.png');
const PAGE = path.join(WEB, 'desktop.html');

// Tamaños de cada widget: plegado (pequeño) y desplegado (mini ventana con la sección completa)
const WIDGETS = {
  calendar: { label: 'Widget · Calendario de hoy', small: [320, 190], big: [560, 660] },
  habits: { label: 'Widget · Hábitos', small: [260, 170], big: [400, 580] },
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
    title: 'GiroLife',
    icon: ICON,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#0a0806', symbolColor: '#fb923c', height: 38 },
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false },
  });
  main.setMenuBarVisibility(false);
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

function sizeOf(id, expanded) {
  const def = WIDGETS[id];
  const saved = prefs.widgets[id][expanded ? 'big' : 'small'];
  const base = expanded ? def.big : def.small;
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
  win.__expanded = false;
  win.loadFile(PAGE, { hash: `/widget/${id}` });
  win.once('ready-to-show', () => win.showInactive());
  win.on('moved', () => {
    if (win.isDestroyed() || win.__animating) return;
    const b = win.getBounds();
    prefs.widgets[id].x = b.x;
    prefs.widgets[id].y = b.y;
    savePrefs();
  });
  // Tamaño elegido por el usuario: se recuerda por separado para plegado y desplegado
  win.on('resized', () => {
    if (win.isDestroyed() || win.__animating) return;
    const b = win.getBounds();
    prefs.widgets[id][win.__expanded ? 'big' : 'small'] = [b.width, b.height];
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

// Despliegue animado: la ventana crece (o se encoge) en pasos cortos manteniendo su esquina superior izquierda.
function animateBounds(win, to, ms = 180) {
  const from = win.getBounds();
  const steps = 12;
  let i = 0;
  win.__animating = true;
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const timer = setInterval(() => {
    i += 1;
    if (win.isDestroyed()) return clearInterval(timer);
    const t = ease(i / steps);
    win.setBounds({
      x: Math.round(from.x + (to.x - from.x) * t),
      y: Math.round(from.y + (to.y - from.y) * t),
      width: Math.round(from.width + (to.width - from.width) * t),
      height: Math.round(from.height + (to.height - from.height) * t),
    });
    if (i >= steps) {
      clearInterval(timer);
      win.__animating = false;
      const b = win.getBounds();
      const id = Object.keys(widgetWins).find((k) => widgetWins[k] === win);
      if (id) {
        prefs.widgets[id].x = b.x;
        prefs.widgets[id].y = b.y;
        savePrefs();
      }
    }
  }, Math.round(ms / steps));
}

ipcMain.handle('widget:expand', (e, id, expanded) => {
  const win = widgetWins[id];
  const def = WIDGETS[id];
  if (!win || win.isDestroyed() || !def) return;
  const size = sizeOf(id, expanded);
  const b = win.getBounds();
  win.__expanded = expanded;
  const target = clampToScreen({ x: b.x, y: b.y, width: size[0], height: size[1] });
  if (expanded) win.focus();
  animateBounds(win, target);
});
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
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: on, args: ['--hidden'] });
  buildTray();
  broadcastPrefs();
}

// ---------- Bandeja ----------
function buildTray() {
  if (!tray) {
    const img = nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.setToolTip('GiroLife');
    tray.on('click', () => openMain());
  }
  const items = [
    { label: 'Abrir GiroLife', click: () => openMain() },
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
    buildTray();
    for (const id of Object.keys(WIDGETS)) if (prefs.widgets[id].enabled) openWidget(id);
    const hidden = process.argv.includes('--hidden');
    if (!hidden || !Object.values(prefs.widgets).some((w) => w.enabled)) openMain();
  });
  // Sin ventanas abiertas (ni widgets) no queda nada que mostrar: se sale.
  app.on('window-all-closed', () => app.quit());
}
