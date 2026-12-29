const { contextBridge, ipcRenderer } = require('electron');

// Puente mínimo y explícito entre la interfaz y el programa (la interfaz no tiene acceso a Node).
contextBridge.exposeInMainWorld('giroDesktop', {
  isDesktop: true,
  panelOpen: (id) => ipcRenderer.invoke('panel:open', id),
  panelClose: (id) => ipcRenderer.invoke('panel:close', id),
  widgetHide: (id) => ipcRenderer.invoke('widget:hide', id),
  openMain: (tab) => ipcRenderer.invoke('app:openMain', tab || null),
  getPrefs: () => ipcRenderer.invoke('prefs:get'),
  setWidget: (id, enabled) => ipcRenderer.invoke('widget:set', id, !!enabled),
  setOnTop: (on) => ipcRenderer.invoke('app:ontop', !!on),
  setAutostart: (on) => ipcRenderer.invoke('app:autostart', !!on),
  // Actualizaciones: acciones y eventos (update:checking / available / not-available / progress / downloaded / error)
  update: {
    state: () => ipcRenderer.invoke('update:state'),
    check: () => ipcRenderer.invoke('update:check'),
    download: () => ipcRenderer.invoke('update:download'),
    install: () => ipcRenderer.invoke('update:install'),
    on: (cb) => {
      const names = ['update:checking', 'update:available', 'update:not-available', 'update:progress', 'update:downloaded', 'update:error'];
      const fns = names.map((n) => {
        const fn = (_e, payload) => cb(n, payload);
        ipcRenderer.on(n, fn);
        return [n, fn];
      });
      return () => fns.forEach(([n, fn]) => ipcRenderer.removeListener(n, fn));
    },
  },
  onNavigate: (cb) => {
    const fn = (_e, tab) => cb(tab);
    ipcRenderer.on('nav', fn);
    return () => ipcRenderer.removeListener('nav', fn);
  },
  onPrefs: (cb) => {
    const fn = (_e, p) => cb(p);
    ipcRenderer.on('prefs', fn);
    return () => ipcRenderer.removeListener('prefs', fn);
  },
});
