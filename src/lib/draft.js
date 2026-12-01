import { fromLocalInput, toLocalInput } from './dates.js';

// Borrador de formulario (start como string de <input datetime-local>)
export const draftFromTask = (t) => ({
  title: t?.title || '',
  category: t?.category || null,
  start: toLocalInput(t?.start),
  duration: t?.duration || null,
  priority: t?.priority || 2,
});

export const patchFromDraft = (d) => ({
  title: d.title.trim(),
  category: d.category,
  start: fromLocalInput(d.start),
  duration: d.duration,
  priority: d.priority,
});
