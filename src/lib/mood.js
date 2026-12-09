// Revisión emocional diaria (Ánimo y Energía, 1–5) y su cruce con los hábitos. Funciones puras.
import { addDays, localDateStamp, startOfDay, startOfWeek } from './dates.js';
import { isDone, isDue } from './habits.js';

export const SCALE_BG = ['', 'bg-red-500', 'bg-orange-500', 'bg-yellow-400', 'bg-lime-500', 'bg-emerald-500'];
export const SCALE_TEXT = ['', 'text-red-500', 'text-orange-500', 'text-yellow-400', 'text-lime-500', 'text-emerald-500'];
export const fmt1 = (n) => String(Number(n.toFixed(1))).replace('.', ',');

const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const valuesOf = (list, k) => list.map((r) => r[k]).filter((v) => v != null);
const NOTE_HABIT = 'day check';
export const isDayCheck = (h) => h.name.trim().toLowerCase().replace(/\s+/g, ' ') === NOTE_HABIT;

// Media de la semana actual (lunes–domingo) y de la anterior, más los 7 días para la tira
export function weekMood(moodLog, now) {
  const start = startOfWeek(now);
  const inRange = (from) => {
    const a = localDateStamp(from);
    const b = localDateStamp(addDays(from, 7));
    return moodLog.filter((r) => r.date >= a && r.date < b);
  };
  const cur = inRange(start);
  const prev = inRange(addDays(start, -7));
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i);
    const r = moodLog.find((x) => x.date === localDateStamp(d));
    return { date: d, mood: r?.mood ?? null, energy: r?.energy ?? null, note: r?.note || '' };
  });
  return {
    days,
    n: cur.length,
    mood: avg(valuesOf(cur, 'mood')),
    energy: avg(valuesOf(cur, 'energy')),
    prevMood: avg(valuesOf(prev, 'mood')),
    prevEnergy: avg(valuesOf(prev, 'energy')),
  };
}

// ¿Baja tu ánimo/energía los días que NO cumples un hábito? Compara las medias de los días con revisión
// (últimos `days` días) en que el hábito tocaba y se cumplió frente a los que tocaba y se incumplió.
export function habitInsights(habits, habitLog, moodLog, now, days = 45, minEach = 3, minGap = 0.7) {
  const today = startOfDay(now);
  const out = [];
  for (const h of habits) {
    if (isDayCheck(h)) continue; // el propio "Day check" va ligado a la revisión: no aporta
    const created = startOfDay(h.createdAt || 0);
    const by = { energy: { yes: [], no: [] }, mood: { yes: [], no: [] } };
    for (let i = 0; i < days; i++) {
      const d = addDays(today, -i);
      if (d < created || !isDue(h, d)) continue;
      const r = moodLog.find((x) => x.date === localDateStamp(d));
      if (!r) continue;
      const done = isDone(habitLog, h.id, d);
      for (const k of ['energy', 'mood']) if (r[k] != null) by[k][done ? 'yes' : 'no'].push(r[k]);
    }
    for (const k of ['energy', 'mood']) {
      const { yes, no } = by[k];
      if (yes.length < minEach || no.length < minEach) continue;
      const withH = avg(yes);
      const without = avg(no);
      if (withH - without >= minGap) {
        out.push({ habit: h.name, metric: k, withAvg: withH, withoutAvg: without, gap: withH - without, nYes: yes.length, nNo: no.length });
      }
    }
  }
  return out.sort((a, b) => b.gap - a.gap).slice(0, 3);
}
