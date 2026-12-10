// Lógica pura de Social. Persona:
//  { id, name, group, birthday: { d, m, y|null } | null, likes[], dislikes[], gifts [{ id, text, bought }],
//    notes [{ id, text, at }], lastContact 'YYYY-MM-DD'|null, remindDays null|15|30|60 }
// m = mes 1-12.
import { localDateStamp, startOfDay } from './dates.js';

export const DEFAULT_GROUPS = ['Amigos', 'Uni', 'Deporte', 'Familia'];
export const REMIND_OPTIONS = [15, 30, 60];

export const newPerson = (id, name, group) => ({
  id,
  name,
  group: group || '',
  birthday: null,
  likes: [],
  dislikes: [],
  gifts: [],
  notes: [],
  lastContact: null,
  remindDays: null,
});

// Día del cumpleaños en un año concreto (29 feb en año no bisiesto -> 28 feb; día inválido -> último del mes)
function birthdayIn(b, year) {
  const dim = new Date(year, b.m, 0).getDate();
  return new Date(year, b.m - 1, Math.min(b.d, dim));
}

// Próxima fecha de cumpleaños (hoy cuenta) y años que cumple (null si no se sabe el año)
export function nextBirthday(person, now) {
  const b = person.birthday;
  if (!b || !b.d || !b.m) return null;
  const today = startOfDay(now);
  let date = birthdayIn(b, today.getFullYear());
  if (date < today) date = birthdayIn(b, today.getFullYear() + 1);
  const days = Math.round((date - today) / 86400000);
  return { date, days, age: b.y ? date.getFullYear() - b.y : null };
}

// Cumpleaños de los próximos `days` días (incluye hoy), los más cercanos primero
export function upcomingBirthdays(people, now, days = 14) {
  return people
    .map((p) => ({ person: p, ...nextBirthday(p, now) }))
    .filter((x) => x.date && x.days <= days)
    .sort((a, b) => a.days - b.days || a.person.name.localeCompare(b.person.name, 'es'));
}

// Cumpleaños que caen en un día concreto (para la vista Semanal)
export function birthdaysOn(people, day) {
  const d = startOfDay(day);
  return people.filter((p) => {
    const b = p.birthday;
    return b && b.d && b.m && localDateStamp(birthdayIn(b, d.getFullYear())) === localDateStamp(d);
  });
}

export const birthdayCountdown = (days) => (days === 0 ? 'Hoy' : days === 1 ? 'mañana' : `en ${days} días`);

// Días desde el último contacto (null si nunca)
export function daysSinceContact(person, now) {
  if (!person.lastContact) return null;
  const [y, m, d] = person.lastContact.split('-').map(Number);
  return Math.max(0, Math.round((startOfDay(now) - new Date(y, m - 1, d)) / 86400000));
}
export const contactLabel = (n) => (n === 0 ? 'Hoy' : n === 1 ? 'Ayer' : `Hace ${n} días`);
// ¿Toca escribirle? Solo con recordatorio activo
export function needsContact(person, now) {
  if (!person.remindDays) return false;
  const n = daysSinceContact(person, now);
  return n != null && n >= person.remindDays;
}

export const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const fmtBirthday = (b) => (b && b.d && b.m ? `${b.d} ${MONTHS[b.m - 1]}${b.y ? ` ${b.y}` : ''}` : '');

export const groupsInUse = (people) =>
  [...new Set(people.map((p) => p.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
