// Lista unificada de «lo de hoy» (bloques fijos, exámenes/labs y tareas con hora), ordenada por hora.
import { fixedOnDay } from '../lib/fixed.js';
import { uniBlocksOn } from '../lib/uni.js';
import { tasksOnDay } from '../lib/selectors.js';
import { resolveCat, PALETTE } from '../lib/categories.js';
import { minutesOfDay } from '../lib/dates.js';

export function todayItems({ fixed, subjects, exams, labs, tasks, categories }, day) {
  const out = [];
  for (const f of fixedOnDay(fixed, day)) {
    const cat = resolveCat(categories, f.category, f.subcategory);
    out.push({
      key: `f-${f.id}-${f.occKey}`,
      kind: 'fixed',
      title: f.title,
      startMin: f.startMin,
      endMin: f.endMin,
      dot: cat ? cat.dot : 'bg-muted/50',
      cancelled: !!f.cancelled,
      done: false,
    });
  }
  for (const u of uniBlocksOn(subjects, exams, labs, day)) {
    const p = PALETTE[u.subject?.color] || PALETTE.slate;
    out.push({
      key: `u-${u.key}`,
      kind: 'uni',
      title: `${u.kind === 'exam' ? 'Examen' : 'Lab'} · ${u.subject ? `${u.subject.code} ` : ''}${u.name}`,
      startMin: u.startMin,
      endMin: u.endMin,
      dot: p.dot,
      done: !!u.done,
    });
  }
  for (const t of tasksOnDay(tasks, day)) {
    if (!t.start) continue;
    const s = new Date(t.start);
    const startMin = minutesOfDay(s);
    const cat = resolveCat(categories, t.category, t.subcategory);
    out.push({
      key: `t-${t.id}`,
      kind: 'task',
      id: t.id,
      title: t.title,
      startMin,
      endMin: startMin + (t.duration || 30),
      dot: cat ? cat.dot : 'bg-red-500',
      done: t.status === 'done',
    });
  }
  return out.sort((a, b) => a.startMin - b.startMin);
}
