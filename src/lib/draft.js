import { fromLocalInput, toLocalInput } from './dates.js';

// Borrador de formulario (start como string de <input datetime-local>)
export const draftFromTask = (t) => ({
  title: t?.title || '',
  category: t?.category || null,
  subcategory: t?.subcategory || null,
  start: toLocalInput(t?.start),
  due: t?.due || '', // fecha límite sin hora ('YYYY-MM-DD')
  duration: t?.duration || null,
  priority: t?.priority || 2,
});

export const patchFromDraft = (d) => ({
  title: d.title.trim(),
  category: d.category,
  subcategory: d.category ? d.subcategory || null : null,
  start: fromLocalInput(d.start),
  due: d.start ? null : d.due || null, // con hora, la fecha límite sobra
  duration: d.duration,
  priority: d.priority,
});
