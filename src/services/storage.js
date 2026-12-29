// Capa de persistencia. Es el ÚNICO sitio que toca localStorage.
// Si algún día cambias a SQLite/Firebase/etc., solo hay que tocar este archivo.
import { localDateStamp } from '../lib/dates.js';
import { defaultBalanceAreas } from '../lib/balance.js';
import { cleanWriting } from '../lib/writings.js';
import { defaultCategories, migrateLegacyCategory, sanitizeRefs } from '../lib/categories.js';

const KEY = 'lifeos:v1';
export const STORAGE_KEY = KEY;
export const APP_ID = 'life-os';
export const SCHEMA_VERSION = 3; // 3 = Fase 3 (Gym + Notas). Las copias antiguas (1, 2) se leen igual.

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const emptyState = () => ({
  version: SCHEMA_VERSION,
  categories: defaultCategories(), // categorías y subcategorías editables en Ajustes
  tasks: [],
  log: [], // histórico del Dictador: done | failed | postponed
  fixed: [], // bloques de horario fijo semanal (vigilados por el Dictador solo si track = true)
  subjects: [], // Uni: { id, name, code, color }
  exams: [], // { id, subjectId, name, date, weight, minGrade, grade }
  assignments: [], // { id, subjectId, name, due, weight, minGrade, grade, status, track, trackedSince, dictator, logId }
  labs: [], // Uni: sesiones de laboratorio { id, subjectId, name, date, weight, minGrade, grade, done }
  topics: [], // { id, subjectId, name, level 0|1|2 }
  habits: [], // { id, name, emoji, color, days, createdAt }
  balanceAreas: defaultBalanceAreas(), // Balance (Wheel of Life): { id, name }
  balanceLog: [], // evaluaciones: { id, date 'YYYY-MM-DD', scores { areaId: 1-10 }, note }
  gymRoutines: [], // Gym: plantillas { id, name, exercises: [{ id, name, sets, note }] }
  gymSessions: [], // Gym: historial { id, date, routineId, routineName, minutes, exercises: [{ name, note, sets: [{ kg, reps }] }] }
  gymActive: null, // Gym: entreno en curso (se conserva si cierras la app)
  notes: [], // Notas rápidas del móvil: { id, text, at } (se pasan al PC copiando/compartiendo el texto)
  moodLog: [], // revisión del cierre del día: { date 'YYYY-MM-DD', mood 1-5|null, energy 1-5|null, note }
  habitLog: [], // { habitId, date 'YYYY-MM-DD' } = día cumplido
  fixedLog: [], // confirmaciones por día de los bloques fijos vigilados: { fixedId, date, status }
  transactions: [], // Budget: { id, type 'expense'|'income', amount, category, note, date 'YYYY-MM-DD' }
  budgetRecurring: [], // Budget: movimientos mensuales { id, type, amount, category, note, day 1-31, from 'YYYY-MM', generated ['YYYY-MM'] }
  readingLog: [], // Reading: páginas leídas por día { id, bookId, date 'YYYY-MM-DD', pages }
  englishSessions: [], // English: { id, date 'YYYY-MM-DD', minutes, kind, note }
  englishTasks: [], // English: { id, title, done, taskId (tarea del calendario enlazada) | null }
  writings: [], // English › Writings: { id, title, type, date, status, min, max, grade, prompt, image (dataURL comprimida), text, feedback }
  books: [], // Lectura: { id, title, author, pages, page, status 'want'|'reading'|'done', rating, addedAt, finishedAt }
  settings: { theme: 'dark', notifications: false, peek: true },
  meta: { initialized: true, createdAt: new Date().toISOString() },
});

export function normalize(raw) {
  const base = emptyState();
  // Datos anteriores a la v1.4 no tienen categorías: se crean las de por defecto y "gym" pasa a Deporte · Gym.
  const legacy = !Array.isArray(raw.categories);
  const categories = legacy ? base.categories : raw.categories.map(cleanCategory).filter(Boolean);
  const fix = (x) => sanitizeRefs(legacy ? migrateLegacyCategory(x) : x, categories);
  const list = (a) => (Array.isArray(a) ? a.map(fix) : []);
  // Una tarea sin categoría vuelve al Inbox (salvo las hechas, que son histórico).
  const tasks = list(raw.tasks).map((t) =>
    t.status !== 'done' && !t.category ? { ...t, status: 'inbox' } : t,
  );
  return {
    ...base,
    ...raw,
    categories,
    tasks,
    log: list(raw.log),
    fixed: list(raw.fixed).map((f) => ({ ...f, kind: f.kind || 'weekly', days: Array.isArray(f.days) ? f.days : [], overrides: f.overrides || {} })),
    fixedLog: Array.isArray(raw.fixedLog) ? raw.fixedLog : [],
    subjects: arr(raw.subjects),
    exams: arr(raw.exams),
    assignments: arr(raw.assignments),
    labs: arr(raw.labs),
    topics: arr(raw.topics),
    habits: arr(raw.habits).map((h) => ({ ...h, days: Array.isArray(h.days) && h.days.length ? h.days : [0, 1, 2, 3, 4, 5, 6] })),
    habitLog: arr(raw.habitLog),
    moodLog: arr(raw.moodLog),
    gymRoutines: arr(raw.gymRoutines)
      .filter((r) => r && r.id)
      .map((r) => ({ id: r.id, name: String(r.name || ''), exercises: arr(r.exercises).filter((e) => e && e.id).map((e) => ({ id: e.id, name: String(e.name || ''), sets: Number(e.sets) || 3, note: String(e.note || '') })) })),
    gymSessions: arr(raw.gymSessions)
      .filter((x) => x && x.id && typeof x.date === 'string')
      .map((x) => ({ ...x, routineName: x.routineName || 'Entreno', exercises: arr(x.exercises).map((e) => ({ name: String(e.name || ''), note: String(e.note || ''), sets: arr(e.sets) })) })),
    gymActive: raw.gymActive && typeof raw.gymActive === 'object' && Array.isArray(raw.gymActive.exercises) ? raw.gymActive : null,
    notes: arr(raw.notes)
      .filter((n) => n && n.id && typeof n.text === 'string')
      .map((n) => ({ id: n.id, text: n.text, at: n.at || null })),
    balanceAreas: Array.isArray(raw.balanceAreas)
      ? raw.balanceAreas.filter((x) => x && x.id && typeof x.name === 'string')
      : defaultBalanceAreas(),
    balanceLog: arr(raw.balanceLog).filter((r) => r && r.id && r.date && r.scores && typeof r.scores === 'object'),
    transactions: arr(raw.transactions).filter((x) => x && x.id && typeof x.date === 'string' && Number.isFinite(Number(x.amount))).map((x) => ({ ...x, amount: Number(x.amount), type: x.type === 'income' ? 'income' : 'expense' })),
    budgetRecurring: arr(raw.budgetRecurring).filter((x) => x && x.id && Number.isFinite(Number(x.amount))).map((x) => ({ ...x, amount: Number(x.amount), type: x.type === 'income' ? 'income' : 'expense', generated: arr(x.generated) })),
    readingLog: arr(raw.readingLog).filter((x) => x && x.id && x.bookId && typeof x.date === 'string' && Number.isFinite(Number(x.pages))),
    englishSessions: arr(raw.englishSessions).filter((x) => x && x.id && typeof x.date === 'string'),
    englishTasks: arr(raw.englishTasks).filter((x) => x && x.id && typeof x.title === 'string'),
    writings: arr(raw.writings).filter((x) => x && x.id).map(cleanWriting),
    books: arr(raw.books)
      .filter((x) => x && x.id && typeof x.title === 'string')
      .map(({ genre, ...x }) => ({ ...x, genres: Array.isArray(x.genres) ? x.genres.filter(Boolean) : genre ? [genre] : [] })),
    settings: { ...base.settings, ...(raw.settings || {}) },
    meta: { ...base.meta, ...(raw.meta || {}) },
  };
}

const arr = (a) => (Array.isArray(a) ? a : []);

function cleanCategory(c) {
  if (!c || !c.id || typeof c.label !== 'string') return null;
  const subs = Array.isArray(c.subs)
    ? c.subs
        .filter((s) => s && s.id && typeof s.label === 'string')
        .map((s) => ({ id: s.id, label: s.label, color: s.color || null }))
    : [];
  return { id: c.id, label: c.label, color: c.color || 'slate', subs };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? normalize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

// Si lo guardado ya es idéntico no se reescribe: así varias ventanas (PC) no entran en bucle.
export function saveState(state) {
  try {
    const raw = JSON.stringify(state);
    if (localStorage.getItem(KEY) === raw) return;
    localStorage.setItem(KEY, raw);
  } catch (e) {
    console.error('No se pudo guardar', e);
  }
}

// Convierte el texto guardado (p. ej. el que llega por el evento 'storage') en estado normalizado
export function parseStored(raw) {
  try {
    return raw ? normalize(JSON.parse(raw)) : null;
  } catch {
    return null;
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
