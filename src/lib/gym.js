// Lógica pura del Gym. Estado:
//  gymRoutines [{ id, name, exercises: [{ id, name, sets (objetivo), note }] }]
//  gymSessions [{ id, date 'YYYY-MM-DD', routineId, routineName, minutes, exercises: [{ name, note, sets: [{ kg, reps }] }] }]
//  gymActive   entreno en curso (o null): { id, routineId, routineName, date, startedAt, exercises: [{ id, name, note, sets: [{ kg, reps, done }] }] }
// Los ejercicios se enlazan por nombre (sin mayúsculas ni espacios de más), así el historial sobrevive si editas la rutina.

export const exKey = (name) => String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');

// '82,5' -> 82.5 · '' -> null
export function toNum(v) {
  if (v == null) return null;
  const t = String(v).replace(',', '.').trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
export const fmtNum = (n) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));

// "80kg × 8"
export function fmtSet(s) {
  if (!s) return '';
  const kg = toNum(s.kg);
  const reps = toNum(s.reps);
  if (kg != null && reps != null) return `${fmtNum(kg)}kg × ${fmtNum(reps)}`;
  if (kg != null) return `${fmtNum(kg)}kg`;
  if (reps != null) return `${fmtNum(reps)} reps`;
  return '';
}

export const cleanSets = (sets) =>
  (sets || [])
    .map((s) => ({ kg: toNum(s.kg), reps: toNum(s.reps) }))
    .filter((s) => s.kg != null || s.reps != null);

// Series vacías para una rutina (una fila por serie objetivo)
export const blankSets = (n) => Array.from({ length: Math.max(1, Math.min(20, Number(n) || 3)) }, () => ({ kg: '', reps: '', done: false }));

// Entreno en curso -> sesión guardable (null si no hay ninguna serie con datos)
export function sessionFromActive(a, now = new Date()) {
  const exercises = (a.exercises || [])
    .map((e) => ({ name: e.name, note: e.note || '', sets: cleanSets(e.sets) }))
    .filter((e) => e.sets.length);
  if (!exercises.length) return null;
  const minutes = a.startedAt ? Math.max(1, Math.round((now.getTime() - new Date(a.startedAt).getTime()) / 60000)) : null;
  return { id: a.id, date: a.date, routineId: a.routineId || null, routineName: a.routineName || 'Entreno', minutes, exercises };
}

// Última sesión (anterior a `before`, si se da) donde aparece el ejercicio -> { date, sets }
export function lastSets(sessions, name, { before = null, excludeId = null } = {}) {
  const k = exKey(name);
  const list = sessions
    .map((s, idx) => ({ s, idx }))
    .filter(({ s }) => s.id !== excludeId && (!before || s.date < before))
    .sort((a, b) => (a.s.date === b.s.date ? b.idx - a.idx : b.s.date.localeCompare(a.s.date)));
  for (const { s } of list) {
    const ex = s.exercises.find((e) => exKey(e.name) === k && cleanSets(e.sets).length);
    if (ex) return { date: s.date, sets: cleanSets(ex.sets) };
  }
  return null;
}

// Referencia de la serie i: la misma posición de la sesión anterior, o su última serie
export const prevSet = (prev, i) => (prev ? prev.sets[i] || prev.sets[prev.sets.length - 1] : null);

// Nombres de ejercicios conocidos (sesiones + rutinas), sin repetir
export function exerciseNames(sessions, routines) {
  const seen = new Map();
  const add = (n) => {
    const k = exKey(n);
    if (k) seen.set(k, String(n).trim());
  };
  routines.forEach((r) => r.exercises.forEach((e) => add(e.name)));
  [...sessions].sort((a, b) => a.date.localeCompare(b.date)).forEach((s) => s.exercises.forEach((e) => add(e.name)));
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'es'));
}

// Evolución del peso máximo de un ejercicio: [{ date, kg }] por día, en orden
export function progressSeries(sessions, name) {
  const k = exKey(name);
  const byDay = new Map();
  for (const s of sessions) {
    for (const e of s.exercises) {
      if (exKey(e.name) !== k) continue;
      const kgs = cleanSets(e.sets).map((x) => x.kg).filter((v) => v != null);
      if (!kgs.length) continue;
      byDay.set(s.date, Math.max(byDay.get(s.date) ?? 0, ...kgs));
    }
  }
  return [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([date, kg]) => ({ date, kg }));
}

// Hábito de deporte/gym (p. ej. «Gym», «Ir al gym», «Gym/sport», «Deporte»)
export const isGymHabit = (h) => /gym|sport|deporte/i.test(h.name || '');
