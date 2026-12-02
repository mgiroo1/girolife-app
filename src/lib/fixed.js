import { addDays, localDateStamp, startOfDay } from './dates.js';

// Bloques de horario fijo (se repiten cada semana). Días: 0 = lunes … 6 = domingo.
// Un bloque con `track: true` está vigilado por el Dictador: se confirma cada día
// (registros en state.fixedLog) y cuenta para las estadísticas.
export const WEEKDAY_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const dayIndex = (d) => (d.getDay() + 6) % 7;

export const minToHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const hhmmToMin = (s) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};

const LOOKBACK_DAYS = 7; // no se piden cuentas de más de una semana atrás
const hasRecord = (fixedLog, fixedId, key) =>
  (fixedLog || []).some((r) => r.fixedId === fixedId && r.date === key);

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

// Ocurrencias vigiladas cuya hora de fin ya pasó y siguen sin marcar -> check-in del Dictador
export function overdueFixed(fixed, fixedLog, now) {
  const out = [];
  const today = startOfDay(now);
  for (const f of fixed || []) {
    if (!f.track) continue;
    const since = Math.max(
      f.trackedSince ? new Date(f.trackedSince).getTime() : 0,
      now.getTime() - LOOKBACK_DAYS * 86400000,
    );
    for (let i = 0; i <= LOOKBACK_DAYS; i++) {
      const d = addDays(today, -i);
      if (!f.days.includes(dayIndex(d))) continue;
      const end = new Date(d);
      end.setMinutes(f.endMin);
      if (end > now || end.getTime() < since) continue;
      const key = localDateStamp(d);
      if (hasRecord(fixedLog, f.id, key)) continue;
      const start = new Date(d);
      start.setMinutes(f.startMin);
      out.push({
        kind: 'fixed',
        id: `fx-${f.id}-${key}`,
        fixedId: f.id,
        dateKey: key,
        title: f.title,
        category: f.category,
        start: start.toISOString(),
        end: end.toISOString(),
      });
    }
  }
  return out.sort((a, b) => new Date(a.end) - new Date(b.end));
}

// Próximas ocurrencias vigiladas (para programar notificaciones)
export function upcomingTracked(fixed, fixedLog, now, days = 7) {
  const out = [];
  const today = startOfDay(now);
  for (const f of fixed || []) {
    if (!f.track) continue;
    for (let i = 0; i <= days; i++) {
      const d = addDays(today, i);
      if (!f.days.includes(dayIndex(d))) continue;
      const end = new Date(d);
      end.setMinutes(f.endMin);
      const key = localDateStamp(d);
      if (end <= now || hasRecord(fixedLog, f.id, key)) continue;
      out.push({ key: `fx-${f.id}-${key}`, title: f.title, at: end });
    }
  }
  return out;
}
