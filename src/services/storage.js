// Capa de persistencia. Es el ÚNICO sitio que toca localStorage.
// Si algún día cambias a SQLite/Firebase/etc., solo hay que tocar este archivo.
import { localDateStamp } from '../lib/dates.js';

const KEY = 'lifeos:v1';
export const APP_ID = 'life-os';
export const SCHEMA_VERSION = 1;

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const emptyState = () => ({
  version: SCHEMA_VERSION,
  tasks: [],
  log: [], // histórico del Dictador: done | failed | postponed
  fixed: [], // bloques de horario fijo semanal (vigilados por el Dictador solo si track = true)
  fixedLog: [], // confirmaciones por día de los bloques fijos vigilados: { fixedId, date, status }
  settings: { theme: 'dark', notifications: false, peek: true },
  meta: { initialized: true, createdAt: new Date().toISOString() },
});

export function normalize(raw) {
  const base = emptyState();
  return {
    ...base,
    ...raw,
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    log: Array.isArray(raw.log) ? raw.log : [],
    fixed: Array.isArray(raw.fixed) ? raw.fixed : [],
    fixedLog: Array.isArray(raw.fixedLog) ? raw.fixedLog : [],
    settings: { ...base.settings, ...(raw.settings || {}) },
    meta: { ...base.meta, ...(raw.meta || {}) },
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? normalize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.error('No se pudo guardar', e);
  }
}

// --- Copias de seguridad ---
export const backupFileName = () => `girolife-backup-${localDateStamp()}.json`;

export const buildBackup = (state) => ({
  app: APP_ID,
  version: SCHEMA_VERSION,
  exportedAt: new Date().toISOString(),
  data: state,
});

export function parseBackup(text) {
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  if (obj?.app !== APP_ID || !obj.data || !Array.isArray(obj.data.tasks)) {
    throw new Error('No parece una copia de seguridad de GiroLife.');
  }
  return normalize(obj.data);
}
