import { addDays, startOfDay } from './dates.js';

// Filtro temporal de «Tareas» (Grafo y Lista)
export const TASK_FILTERS = [
  { v: 'unscheduled', l: 'Sin agendar' },
  { v: 'today', l: 'Hoy' },
  { v: 'week', l: '7 días' },
  { v: 'all', l: 'Todas' },
];
export const DEFAULT_TASK_FILTER = 'unscheduled';
export const validFilter = (v) => (TASK_FILTERS.some((f) => f.v === v) ? v : DEFAULT_TASK_FILTER);

// Sin agendar: sin día/hora (aunque tengan fecha límite). Hoy / 7 días: agendadas hasta ese límite,
// incluidas las atrasadas que siguen pendientes. Las tareas hechas nunca pasan (no son «pendientes»).
export function passesFilter(t, filter, now) {
  if (t.status === 'done') return false;
  if (filter === 'all') return true;
  if (filter === 'unscheduled') return !t.start;
  if (!t.start) return false;
  const limit = addDays(startOfDay(now), filter === 'today' ? 1 : 8).getTime();
  return new Date(t.start).getTime() < limit;
}

// Orden «más cercana primero»: con fecha (por fecha) y luego sin fecha (por prioridad)
export function closestFirst(a, b) {
  const da = a.start || a.due || null;
  const db = b.start || b.due || null;
  if (!!da !== !!db) return da ? -1 : 1;
  if (da && db && da !== db) return String(da).localeCompare(String(db));
  return (a.priority ?? 2) - (b.priority ?? 2) || String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
}
