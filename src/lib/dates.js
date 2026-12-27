const pad = (n) => String(n).padStart(2, '0');

export const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const isSameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();

// Semana que empieza en lunes
export const startOfWeek = (d) => {
  const x = startOfDay(d);
  return addDays(x, -((x.getDay() + 6) % 7));
};

export const minutesOfDay = (d) => d.getHours() * 60 + d.getMinutes();

export const fmtTime = (d) =>
  new Date(d).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
export const fmtDay = (d, opts) => new Date(d).toLocaleDateString('es-ES', opts);

// <input type="datetime-local"> <-> ISO
export const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);
export const localDateStamp = (d = new Date()) => toLocalInput(d.toISOString()).slice(0, 10);

// Mismo hh:mm, pero en otro día
export const withDay = (iso, day) => {
  const s = new Date(iso);
  const d = startOfDay(day);
  d.setHours(s.getHours(), s.getMinutes(), 0, 0);
  return d.toISOString();
};

export const tomorrowStart = () => addDays(startOfDay(new Date()), 1);

export const ageLabel = (ms) => {
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'ahora';
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.floor(h / 24)} d`;
};

// Momento en que "vence" una tarea: inicio + duración
export const endOf = (t) => new Date(new Date(t.start).getTime() + (t.duration || 0) * 60000);

// Títulos de fecha de escritorio: «Martes, 22 de diciembre» · «Diciembre de 2026» (el «de» siempre en minúscula)
const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const fmtLongDay = (d, year = false) => {
  const x = new Date(d);
  return cap(`${DAYS[x.getDay()]}, ${x.getDate()} de ${MONTHS[x.getMonth()]}${year ? ` de ${x.getFullYear()}` : ''}`);
};
export const fmtMonthYear = (d) => {
  const x = new Date(d);
  return cap(`${MONTHS[x.getMonth()]} de ${x.getFullYear()}`);
};
export const fmtMonthName = (d) => cap(MONTHS[new Date(d).getMonth()]);

// «Domingo, 27 de diciembre» (día en mayúscula inicial, resto en minúscula)
export const fmtDayLongComma = (d) => {
  const x = new Date(d);
  const w = x.toLocaleDateString('es-ES', { weekday: 'long' });
  return `${w.charAt(0).toUpperCase()}${w.slice(1)}, ${x.getDate()} de ${x.toLocaleDateString('es-ES', { month: 'long' })}`;
};
