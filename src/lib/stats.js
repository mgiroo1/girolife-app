import { REASONS } from './constants.js';
import { startOfDay, startOfWeek } from './dates.js';
import { isStale, overdueTasks } from './selectors.js';

// range: 'day' (hoy) | 'week' (lunes a hoy) | 'month' (desde el día 1) | 'all'
export function computeStats({ tasks, log }, now, range = 'week') {
  let from = 0;
  if (range === 'day') from = startOfDay(now).getTime();
  else if (range === 'week') from = startOfWeek(now).getTime();
  else if (range === 'month') from = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const entries = log.filter((l) => new Date(l.at).getTime() >= from);

  const done = entries.filter((l) => l.type === 'done');
  // Cuenta como fallo: "No" en el check-in (mover/borrar) y reprogramaciones del cierre del día
  const missed = entries.filter((l) => l.type === 'failed' || l.type === 'postponed');
  const total = done.length + missed.length;
  const discipline = total ? Math.round((done.length / total) * 100) : null;

  const firstTry = done.filter((l) => l.firstTry).length;
  const enquistadas = tasks
    .filter((t) => t.status !== 'done' && (t.postponedCount || 0) > 2)
    .sort((a, b) => b.postponedCount - a.postponedCount);

  const counts = Object.fromEntries(REASONS.map((r) => [r, 0]));
  entries.forEach((l) => {
    if (l.type === 'failed' && l.reason in counts) counts[l.reason] += 1;
  });
  const reasonTotal = Object.values(counts).reduce((a, b) => a + b, 0);
  const excuses = REASONS.map((reason) => ({
    reason,
    count: counts[reason],
    pct: reasonTotal ? Math.round((counts[reason] / reasonTotal) * 100) : 0,
  })).sort((a, b) => b.count - a.count);

  return {
    done: done.length,
    missed: missed.length,
    total,
    discipline,
    firstTry,
    enquistadas,
    excuses,
    reasonTotal,
    topExcuse: excuses[0]?.count ? excuses[0] : null,
    staleInbox: tasks.filter((t) => isStale(t, now)).length,
    overdue: overdueTasks(tasks, now).length,
  };
}
