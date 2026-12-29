// Lógica pura de Budget, English y Lectura
import { addDays, localDateStamp, startOfDay, startOfWeek } from './dates.js';

// ---------- Budget ----------
export const EXPENSE_CATS = [
  { id: 'ocio', label: 'Ocio', emoji: '🎬', color: '#f97316' },
  { id: 'comida', label: 'Comida', emoji: '🍽️', color: '#f59e0b' },
  { id: 'transporte', label: 'Transporte', emoji: '🚌', color: '#14b8a6' },
  { id: 'deporte', label: 'Deporte', emoji: '🏋️', color: '#f43f5e' },
  { id: 'casa', label: 'Casa', emoji: '🏠', color: '#3b82f6' },
  { id: 'compras', label: 'Compras', emoji: '🛍️', color: '#ec4899' },
  { id: 'salud', label: 'Salud', emoji: '💊', color: '#84cc16' },
  { id: 'estudios', label: 'Estudios', emoji: '📚', color: '#06b6d4' },
  { id: 'otros', label: 'Otros', emoji: '📦', color: '#a855f7' },
];
export const INCOME_CATS = [
  { id: 'sueldo', label: 'Sueldo / beca', emoji: '💼', color: '#22c55e' },
  { id: 'educacion', label: 'Educación', emoji: '🎓', color: '#4ade80' },
  { id: 'regalo', label: 'Regalo', emoji: '🎁', color: '#86efac' },
  { id: 'extra', label: 'Extra', emoji: '✨', color: '#16a34a' },
  { id: 'otros', label: 'Otros', emoji: '📦', color: '#a855f7' },
];
const CUSTOM_COLORS = ['#eab308', '#0ea5e9', '#d946ef', '#10b981', '#fb7185', '#6366f1'];
// Categorías propias guardadas en ajustes: [{ id, label, type }]
export const allCats = (type, custom = []) => [
  ...(type === 'income' ? INCOME_CATS : EXPENSE_CATS),
  ...custom.filter((c) => c.type === type).map((c, i) => ({ id: c.id, label: c.label, emoji: '🏷️', color: CUSTOM_COLORS[i % CUSTOM_COLORS.length] })),
];
export const catOf = (type, id, custom = []) =>
  allCats(type, custom).find((c) => c.id === id) || { id, label: id || 'Otros', emoji: '📦', color: '#a855f7' };

export const eur = (n) => Number(n || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 });
export const eur0 = (n) => Number(n || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
export const monthKey = (d) => localDateStamp(d).slice(0, 7);

// «Me lo deben»: parte de un gasto que adelantaste por otros. Mientras no se cobra sigue fuera de tu balance,
// pero no cuenta como gasto tuyo (el gasto real es el neto). Al cobrarlo vuelve al balance como reembolso (no es ingreso).
export const owedOf = (t) => (t.type === 'expense' && t.owed ? Math.min(Math.max(Number(t.owedAmount) || 0, 0), t.amount) : 0);
export const netExpense = (t) => t.amount - owedOf(t);
export const isPending = (t) => owedOf(t) > 0 && !t.owedSettled;

export function budgetSummary(transactions, month, custom = []) {
  const key = monthKey(month);
  const list = transactions.filter((t) => t.date.startsWith(key)).sort((a, b) => (a.date < b.date ? 1 : -1));
  const income = list.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  const expense = list.filter((t) => t.type === 'expense').reduce((a, t) => a + netExpense(t), 0);
  const byCat = {};
  for (const t of list) if (t.type === 'expense' && netExpense(t) > 0) byCat[t.category] = (byCat[t.category] || 0) + netExpense(t);
  const cats = Object.entries(byCat).map(([id, v]) => ({ ...catOf('expense', id, custom), value: v })).sort((a, b) => b.value - a.value);
  // Balance real disponible: ingresos − gastos netos − lo adelantado que aún no te han devuelto
  const pending = transactions.filter(isPending).sort((a, b) => (a.date < b.date ? 1 : -1));
  const pendingTotal = pending.reduce((a, t) => a + owedOf(t), 0);
  const settled = transactions.filter((t) => owedOf(t) > 0 && t.owedSettled).sort((a, b) => ((b.owedSettledAt || '') > (a.owedSettledAt || '') ? 1 : -1));
  const total = transactions.reduce((a, t) => a + (t.type === 'income' ? t.amount : -netExpense(t)), 0) - pendingTotal;
  const saved = income - expense;
  return { list, income, expense, balance: total, saved, savedPct: income > 0 ? saved / income : 0, cats, pending, pendingTotal, settled };
}

// Ingresos y gastos (netos) de los últimos n meses (el último es `month`)
export function monthlySeries(transactions, month, n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(month.getFullYear(), month.getMonth() - (n - 1 - i), 1);
    const key = monthKey(d);
    const l = transactions.filter((t) => t.date.startsWith(key));
    return {
      d,
      income: l.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0),
      expense: l.filter((t) => t.type === 'expense').reduce((a, t) => a + netExpense(t), 0),
    };
  });
}

// ---------- English ----------
export const ENGLISH_KINDS = [
  { id: 'vocab', label: 'Vocabulario', emoji: '🔤' },
  { id: 'grammar', label: 'Gramática', emoji: '📐' },
  { id: 'listening', label: 'Listening', emoji: '🎧' },
  { id: 'speaking', label: 'Speaking', emoji: '🗣️' },
  { id: 'reading', label: 'Reading', emoji: '📖' },
  { id: 'writing', label: 'Writing', emoji: '✍️' },
];
export const kindOf = (id) => ENGLISH_KINDS.find((k) => k.id === id) || ENGLISH_KINDS[0];
export const DEFAULT_ENGLISH_GOAL = 150; // minutos por semana

export function englishWeek(sessions, now, goal = DEFAULT_ENGLISH_GOAL) {
  const from = localDateStamp(startOfWeek(now));
  const to = localDateStamp(addDays(startOfWeek(now), 6));
  const week = sessions.filter((s) => s.date >= from && s.date <= to);
  const minutes = week.reduce((a, s) => a + (Number(s.minutes) || 0), 0);
  const byDay = Array.from({ length: 7 }, (_, i) => {
    const k = localDateStamp(addDays(startOfWeek(now), i));
    return sessions.filter((s) => s.date === k).reduce((a, s) => a + (Number(s.minutes) || 0), 0);
  });
  const byKind = {};
  for (const s of week) byKind[s.kind] = (byKind[s.kind] || 0) + (Number(s.minutes) || 0);
  return { minutes, goal, pct: goal ? Math.min(minutes / goal, 1) : 0, byDay, byKind };
}

// Racha de días seguidos con práctica (si hoy aún no has practicado, cuenta desde ayer)
export function englishStreak(sessions, now) {
  const days = new Set(sessions.filter((s) => Number(s.minutes) > 0).map((s) => s.date));
  let d = startOfDay(now);
  if (!days.has(localDateStamp(d))) d = addDays(d, -1);
  let n = 0;
  while (days.has(localDateStamp(d))) {
    n += 1;
    d = addDays(d, -1);
  }
  return n;
}

// ---------- Lectura ----------
export const BOOK_STATUS = [
  { id: 'reading', label: 'Leyendo' },
  { id: 'want', label: 'Pendientes' },
  { id: 'done', label: 'Leídos' },
];
export const bookPct = (b) => (b.status === 'done' ? 1 : b.pages > 0 ? Math.min((b.page || 0) / b.pages, 1) : 0);

// Racha de lectura: días seguidos con páginas registradas (si hoy aún no, cuenta desde ayer)
export function readingStreak(log, now) {
  const days = new Set(log.filter((x) => Number(x.pages) > 0).map((x) => x.date));
  let d = startOfDay(now);
  if (!days.has(localDateStamp(d))) d = addDays(d, -1);
  let n = 0;
  while (days.has(localDateStamp(d))) {
    n += 1;
    d = addDays(d, -1);
  }
  return n;
}

// Año en que se terminó un libro «Leído». Sin finishedAt: año de addedAt, o 2026 si tampoco lo tuviera (no se modifica el libro)
export const finishedYear = (b) => {
  const m = /^(\d{4})/.exec(b.finishedAt || '') || /^(\d{4})/.exec(b.addedAt || '');
  return m ? m[1] : '2026';
};

export function readingStats(books, log, now) {
  const year = String(now.getFullYear());
  const done = books.filter((b) => b.status === 'done');
  const pagesRead = books.reduce((a, b) => a + (b.status === 'done' ? Number(b.pages) || 0 : Number(b.page) || 0), 0);
  const byYear = {};
  done.forEach((b) => { const y = finishedYear(b); byYear[y] = (byYear[y] || 0) + 1; });
  return {
    done: done.length,
    doneYear: byYear[year] || 0,
    byYear,
    pagesRead,
    streak: readingStreak(log, now),
  };
}

// Última lectura de un libro: «hoy · 25 págs», «ayer · …», «hace N d · …»
export function lastReadLabel(log, bookId, now) {
  const mine = log.filter((x) => x.bookId === bookId).sort((a, b) => (a.date < b.date ? 1 : -1));
  if (!mine.length) return null;
  const last = mine[0].date;
  const pages = mine.filter((x) => x.date === last).reduce((a, x) => a + Number(x.pages), 0);
  const diff = Math.round((startOfDay(now) - startOfDay(new Date(`${last}T12:00:00`))) / 86400000);
  return `${diff <= 0 ? 'hoy' : diff === 1 ? 'ayer' : `hace ${diff} d`} · ${pages} págs`;
}

// ---------- Géneros de libros (v0.15) ----------
export const DEFAULT_GENRES = ['Ciencia ficción', 'Terror', 'Ciencia', 'Fantasía', 'Filosofía', 'Desarrollo', 'Biografía', 'Otros'];
const GENRE_COLORS = ['#38bdf8', '#f87171', '#2dd4bf', '#c084fc', '#facc15', '#fb923c', '#f472b6', '#a3a3a3'];
export const allGenres = (custom = []) => [...DEFAULT_GENRES, ...custom.filter((g) => g && !DEFAULT_GENRES.includes(g))];
export const bookGenres = (b) => (!b ? [] : Array.isArray(b.genres) ? b.genres : b.genre ? [b.genre] : []);
export function genreColor(genre, custom = []) {
  const i = allGenres(custom).indexOf(genre);
  return GENRE_COLORS[(i < 0 ? 7 : i) % GENRE_COLORS.length];
}
const STATUS_ORDER = { reading: 0, want: 1, done: 2 };
export const BOOK_SORTS = [
  { id: 'recent', l: 'Recientes' },
  { id: 'status', l: 'Estado' },
  { id: 'rating', l: 'Valoración' },
  { id: 'progress', l: 'Progreso %' },
  { id: 'title', l: 'Título (A–Z)' },
  { id: 'finished', l: 'Fecha de lectura' },
];
// Filtra y ordena la biblioteca (no modifica el array original)
export function librarySort(books, { status = 'all', genre = 'all', sort = 'recent', year = 'all' } = {}) {
  const list = books.filter((b) => (status === 'all' || b.status === status) && (genre === 'all' || bookGenres(b).includes(genre)) && (year === 'all' || (b.status === 'done' && finishedYear(b) === year)));
  const added = (b) => b.addedAt || '';
  const cmp = {
    recent: (a, b) => added(b).localeCompare(added(a)),
    status: (a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) || added(b).localeCompare(added(a)),
    rating: (a, b) => (b.rating || 0) - (a.rating || 0) || added(b).localeCompare(added(a)),
    progress: (a, b) => bookPct(b) - bookPct(a),
    title: (a, b) => a.title.localeCompare(b.title, 'es'),
    finished: (a, b) => (b.finishedAt || '').localeCompare(a.finishedAt || ''),
  }[sort] || (() => 0);
  return [...list].sort(cmp);
}
