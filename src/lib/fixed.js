import { addDays, localDateStamp, startOfDay } from './dates.js';

// Bloques de la Agenda. Dos tipos: 'weekly' (recurrente, días 0 = lunes … 6 = domingo) y 'once' (puntual, `date` 'YYYY-MM-DD').
// Un weekly puede tener `until` ('YYYY-MM-DD', último día incluido): después ya no se repite.
// Un weekly puede tener `from` ('YYYY-MM-DD', primer día incluido; lo usa la importación de .ics).
// Un weekly admite cambios de UNA sola ocurrencia en `overrides[fechaOriginal]` = { cancelled } | { moveTo?, startMin?, endMin? }.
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

export const stampToDate = (stamp) => {
  const [y, m, d] = stamp.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const atMin = (day, min) => {
  const x = startOfDay(day);
  x.setMinutes(min);
  return x;
};
export const blockKind = (f) => f.kind || 'weekly';

// Una ocurrencia concreta de un bloque. occKey = fecha ORIGINAL (clave estable para marcas y cambios).
function occurrence(f, date, occKey, ov) {
  const startMin = ov?.startMin ?? f.startMin;
  const endMin = ov?.endMin ?? f.endMin;
  return {
    ...f,
    isFixed: true,
    occKey,
    date: localDateStamp(date),
    startMin,
    endMin,
    start: atMin(date, startMin).toISOString(),
    end: atMin(date, endMin).toISOString(),
    duration: endMin - startMin,
    cancelled: !!ov?.cancelled,
    modified: !!ov && !ov.cancelled,
    moved: !!ov?.moveTo,
    override: ov || null,
  };
}

// Ocurrencias (recurrentes y puntuales) que caen en un día, ordenadas por hora. Las canceladas no salen salvo que se pida.
export function occurrencesOn(fixed, date, includeCancelled = false) {
  const stamp = localDateStamp(date);
  const idx = dayIndex(date);
  const out = [];
  for (const f of fixed || []) {
    if (blockKind(f) === 'once') {
      if (f.date === stamp) out.push(occurrence(f, date, f.date, null));
      continue;
    }
    const ovs = f.overrides || {};
    if (f.days.includes(idx) && (!f.until || stamp <= f.until) && (!f.from || stamp >= f.from)) {
      const ov = ovs[stamp];
      if (!ov || ov.cancelled || !ov.moveTo || ov.moveTo === stamp) out.push(occurrence(f, date, stamp, ov));
    }
    for (const [k, ov] of Object.entries(ovs)) {
      if (ov.moveTo && ov.moveTo === stamp && k !== stamp) out.push(occurrence(f, date, k, ov));
    }
  }
  // Un día cancelado desaparece (no sale en Hoy ni en el calendario); se puede restaurar desde «Toda la serie»
  return out.filter((o) => includeCancelled || !o.cancelled).sort((a, b) => a.startMin - b.startMin);
}
export const fixedOnDay = occurrencesOn;

// Ocurrencias vigiladas cuya hora de fin ya pasó y siguen sin marcar -> check-in del Dictador
export function overdueFixed(fixed, fixedLog, now) {
  const out = [];
  const today = startOfDay(now);
  for (const f of (fixed || []).filter((x) => x.track)) {
    const since = Math.max(
      f.trackedSince ? new Date(f.trackedSince).getTime() : 0,
      now.getTime() - LOOKBACK_DAYS * 86400000,
    );
    for (let i = 0; i <= LOOKBACK_DAYS; i++) {
      for (const o of occurrencesOn([f], addDays(today, -i))) {
        const end = new Date(o.end);
        if (o.cancelled || end > now || end.getTime() < since || hasRecord(fixedLog, f.id, o.occKey)) continue;
        out.push({
          kind: 'fixed',
          id: `fx-${f.id}-${o.occKey}`,
          fixedId: f.id,
          dateKey: o.occKey,
          title: f.title,
          category: f.category,
          start: o.start,
          end: o.end,
        });
      }
    }
  }
  return out.sort((a, b) => new Date(a.end) - new Date(b.end));
}

// Próximas ocurrencias vigiladas (para programar notificaciones)
export function upcomingTracked(fixed, fixedLog, now, days = 7) {
  const out = [];
  const today = startOfDay(now);
  for (const f of (fixed || []).filter((x) => x.track)) {
    for (let i = 0; i <= days; i++) {
      for (const o of occurrencesOn([f], addDays(today, i))) {
        const end = new Date(o.end);
        if (o.cancelled || end <= now || hasRecord(fixedLog, f.id, o.occKey)) continue;
        out.push({ key: `fx-${f.id}-${o.occKey}`, title: f.title, at: end });
      }
    }
  }
  return out;
}
