import { STALE_MS } from './constants.js';
import { endOf, isSameDay, localDateStamp } from './dates.js';

export const isStale = (t, now) =>
  t.status === 'inbox' && now.getTime() - new Date(t.createdAt).getTime() > STALE_MS;

// Inbox: primero las que llevan +24h, luego las más recientes
export const inboxTasks = (tasks, now) =>
  tasks
    .filter((t) => t.status === 'inbox')
    .sort((a, b) => {
      const sa = isStale(a, now) ? 1 : 0;
      const sb = isStale(b, now) ? 1 : 0;
      if (sa !== sb) return sb - sa;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

// Tareas planificadas cuya hora ya pasó y siguen sin completarse
export const overdueTasks = (tasks, now) =>
  tasks
    .filter((t) => t.status === 'planned' && t.start && endOf(t) <= now)
    .sort((a, b) => new Date(a.start) - new Date(b.start));

// Tareas sin hora con fecha límite (`due`) que ya pasó (el día terminó) y siguen sin hacerse
export const overdueDue = (tasks, now) =>
  tasks.filter((t) => t.status === 'todo' && !t.start && t.due && t.due < localDateStamp(now)).sort((a, b) => a.due.localeCompare(b.due));

// Lista general: tareas clasificadas pero SIN hora. Primero las que tienen fecha límite (la más cercana arriba).
export const todoTasks = (tasks) =>
  tasks
    .filter((t) => t.status === 'todo')
    .sort((a, b) => {
      if (!!a.due !== !!b.due) return a.due ? -1 : 1;
      if (a.due && b.due && a.due !== b.due) return a.due.localeCompare(b.due);
      return a.priority - b.priority || new Date(a.createdAt) - new Date(b.createdAt);
    });

// Sin hora y con fecha límite en un día concreto
export const dueOnDay = (tasks, day) => {
  const stamp = localDateStamp(day);
  return tasks.filter((t) => t.status === 'todo' && !t.start && t.due === stamp);
};

// Etiqueta de la fecha límite: { text, urgent }
export function dueLabel(due, now) {
  const [y, m, d] = due.split('-').map(Number);
  const days = Math.round((new Date(y, m - 1, d) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
  if (days < 0) return { text: days === -1 ? 'venció ayer' : `venció hace ${-days} días`, urgent: true };
  if (days === 0) return { text: 'para hoy', urgent: true };
  if (days === 1) return { text: 'para mañana', urgent: true };
  return { text: `para el ${new Date(y, m - 1, d).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}`, urgent: false };
}

export const tasksOnDay = (tasks, day) =>
  tasks.filter(
    (t) => (t.status === 'planned' || t.status === 'done') && t.start && isSameDay(new Date(t.start), day),
  );

export const sortTasks = (list, mode) =>
  [...list].sort((a, b) => {
    const da = a.status === 'done' ? 1 : 0;
    const db = b.status === 'done' ? 1 : 0;
    if (da !== db) return da - db;
    if (mode === 'priority' && a.priority !== b.priority) return a.priority - b.priority;
    return new Date(a.start) - new Date(b.start);
  });
