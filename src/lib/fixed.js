import { startOfDay } from './dates.js';

// Bloques de horario fijo (se repiten cada semana). Días: 0 = lunes … 6 = domingo.
export const WEEKDAY_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const dayIndex = (d) => (d.getDay() + 6) % 7;

export const minToHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const hhmmToMin = (s) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};

// Ocurrencias de los bloques fijos en un día concreto (ordenadas por hora de inicio)
export function fixedOnDay(fixed, date) {
  const idx = dayIndex(date);
  const base = startOfDay(date);
  return (fixed || [])
    .filter((f) => f.days.includes(idx))
    .map((f) => {
      const s = new Date(base);
      s.setMinutes(f.startMin);
      const e = new Date(base);
      e.setMinutes(f.endMin);
      return { ...f, isFixed: true, start: s.toISOString(), end: e.toISOString(), duration: f.endMin - f.startMin };
    })
    .sort((a, b) => a.startMin - b.startMin);
}
