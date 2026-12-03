// Lógica pura de hábitos. Días: 0 = lunes … 6 = domingo (igual que el horario fijo).
import { addDays, localDateStamp, startOfDay, startOfWeek } from './dates.js';
import { dayIndex } from './fixed.js';

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export const isDue = (h, date) => h.days.includes(dayIndex(date));
export const isDone = (log, habitId, date) => {
  const k = typeof date === 'string' ? date : localDateStamp(date);
  return log.some((r) => r.habitId === habitId && r.date === k);
};
const createdDay = (h) => startOfDay(h.createdAt || 0);

// Racha actual: días seguidos cumplidos (los días que no tocan se saltan; hoy pendiente no la rompe)
export function currentStreak(h, log, now) {
  const today = startOfDay(now);
  const first = createdDay(h);
  let n = 0;
  for (let i = 0; i < 800; i++) {
    const d = addDays(today, -i);
    if (d < first && !isDone(log, h.id, d)) break;
    if (!isDue(h, d)) {
      if (isDone(log, h.id, d)) n += 1; // hecho en un día que no tocaba: suma igual
      continue;
    }
    if (isDone(log, h.id, d)) n += 1;
    else if (i === 0) continue;
    else break;
  }
  return n;
}

// Mejor racha histórica
export function bestStreak(h, log, now) {
  const first = createdDay(h);
  const today = startOfDay(now);
  let best = 0;
  let run = 0;
  for (let d = new Date(first); d <= today; d = addDays(d, 1)) {
    const done = isDone(log, h.id, d);
    if (done) {
      run += 1;
      best = Math.max(best, run);
    } else if (isDue(h, d) && d < today) run = 0;
  }
  return best;
}

// Días que tocaban esta semana (lunes a ayer) y no se cumplieron
export function missedThisWeek(h, log, now) {
  const today = startOfDay(now);
  const first = createdDay(h);
  const out = [];
  for (let d = startOfWeek(now); d < today; d = addDays(d, 1)) {
    if (d >= first && isDue(h, d) && !isDone(log, h.id, d)) out.push(d);
  }
  return out;
}

// Resumen para el Dictador
export function habitsSummary(habits, log, now) {
  const rows = habits.map((h) => ({ h, streak: currentStreak(h, log, now), missed: missedThisWeek(h, log, now) }));
  const best = rows.reduce((b, r) => (r.streak > (b?.streak ?? 0) ? r : b), null);
  const broken = rows.filter((r) => r.missed.length > 0);
  return {
    count: habits.length,
    best: best ? { name: best.h.name, streak: best.streak } : null,
    broken: broken.map((r) => ({ name: r.h.name, missed: r.missed.length, streak: r.streak })),
    streaks7: rows.filter((r) => r.streak >= 7).map((r) => ({ name: r.h.name, streak: r.streak })),
  };
}
