import { STALE_MS } from './constants.js';
import { endOf, isSameDay } from './dates.js';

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

// Lista general: tareas clasificadas pero SIN hora
export const todoTasks = (tasks) =>
  tasks
    .filter((t) => t.status === 'todo')
    .sort((a, b) => a.priority - b.priority || new Date(a.createdAt) - new Date(b.createdAt));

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
