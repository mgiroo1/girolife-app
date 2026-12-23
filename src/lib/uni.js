// Lógica pura de la pestaña Uni: notas, cuenta atrás, próximos eventos y entregas vigiladas.
import { addDays, startOfDay } from './dates.js';

export const EXAM_DEFAULT_MIN = 120; // alto visual de un examen en el calendario
export const ASSIGN_DEFAULT_MIN = 30;

export const fmtNum = (n) => String(Number(n.toFixed(2))).replace('.', ',');
// Notas: SIEMPRE con 2 decimales (7 -> 7,00)
export const fmtGrade = (n) => n.toFixed(2).replace('.', ',');

// Color de una nota 0-10: por debajo de 5 rojo; de 5 a 10 pasa de naranja a verde.
export function gradeColor(g, alpha = 1) {
  const v = Math.max(0, Math.min(10, Number(g) || 0));
  const hue = v < 5 ? 0 : 25 + ((v - 5) / 5) * 115;
  return `hsl(${hue.toFixed(0)} 80% ${v < 5 ? 56 : 50}% / ${alpha})`;
}

// Campo numérico con fórmulas tipo Excel: "7,5", "=15/2", "=(6+8)/2". Sin eval.
// -> null si está vacío, undefined si no es válido, número si lo es.
export function evalNum(v) {
  if (v === '' || v == null) return null;
  const raw = String(v).trim();
  if (!raw) return null;
  if (raw[0] !== '=') {
    const n = Number(raw.replace(',', '.'));
    return Number.isFinite(n) ? n : undefined;
  }
  const s = raw.slice(1).replace(/,/g, '.').replace(/\s+/g, '');
  if (!s || !/^[0-9+\-*/().]+$/.test(s)) return undefined;
  let i = 0;
  const expr = () => {
    let a = term();
    while (s[i] === '+' || s[i] === '-') {
      const o = s[i++];
      const b = term();
      a = o === '+' ? a + b : a - b;
    }
    return a;
  };
  const term = () => {
    let a = factor();
    while (s[i] === '*' || s[i] === '/') {
      const o = s[i++];
      const b = factor();
      a = o === '*' ? a * b : a / b;
    }
    return a;
  };
  const factor = () => {
    if (s[i] === '-') { i++; return -factor(); }
    if (s[i] === '+') { i++; return factor(); }
    if (s[i] === '(') {
      i++;
      const a = expr();
      if (s[i] !== ')') throw new Error('par');
      i++;
      return a;
    }
    const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
    if (!m) throw new Error('num');
    i += m[0].length;
    return Number(m[0]);
  };
  try {
    const r = expr();
    return i === s.length && Number.isFinite(r) ? Math.round(r * 10000) / 10000 : undefined;
  } catch {
    return undefined;
  }
}

// Parseo de campos numéricos de formulario ('' -> null, acepta coma decimal)
export const parseNum = (v) => {
  if (v === '' || v == null) return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

// ---- Cursos (1º-5º) y semestres ----
export const COURSES = ['1', '2', '3', '4', '5'].map((v) => ({ v, l: `${v}º` }));
export const TERMS = [
  { v: '1S', l: '1r semestre', s: '1r SEM' },
  { v: '2S', l: '2n semestre', s: '2n SEM' },
  { v: 'A', l: 'Anual', s: 'Anual' },
];
// Valores antiguos (p. ej. '2026/27') cuentan como «sin asignar»
export const courseOf = (s) => (/^[1-5]$/.test(s?.course || '') ? s.course : '');
export const termOf = (s) => (TERMS.some((t) => t.v === s?.term) ? s.term : '');
export const courseLabel = (c) => (c === 'all' ? 'Todo' : c === 'none' ? 'Sin asignar' : `${c}º`);
export const termShort = (t) => TERMS.find((x) => x.v === t)?.s || '';
// Filtro { course: 'all'|'none'|'1'..'5', term: 'all'|'1S'|'2S'|'A' } -> etiqueta tipo «4º-1r SEM»
export const filterLabel = (f) => courseLabel(f.course) + (f.term !== 'all' && f.course !== 'all' ? `-${termShort(f.term)}` : '');
export const matchesFilter = (s, f) =>
  (f.course === 'all' || (f.course === 'none' ? !courseOf(s) : courseOf(s) === f.course)) &&
  (f.term === 'all' || termOf(s) === f.term);

// Resumen de nota de una asignatura a partir de sus exámenes y entregas.
export function subjectSummary(exams, assignments, labs = []) {
  const items = [
    ...exams.map((e) => ({ ...e, kind: 'Examen' })),
    ...assignments.map((a) => ({ ...a, kind: 'Entrega' })),
    ...labs.map((l) => ({ ...l, kind: 'Lab' })),
  ];
  const graded = items.filter((x) => x.grade != null && x.weight > 0);
  const evaluated = Math.min(100, graded.reduce((s, x) => s + x.weight, 0));
  const points = graded.reduce((s, x) => s + (x.grade * x.weight) / 100, 0); // sobre 10, acumulado
  const average = evaluated > 0 ? (points / evaluated) * 100 : null;
  const failedMins = items.filter((x) => x.minGrade != null && x.grade != null && x.grade < x.minGrade);
  const remaining = Math.max(0, 100 - evaluated);

  let need = null; // { state, value? }
  if (failedMins.length) {
    need = { state: 'minFail' };
  } else if (points >= 5 - 1e-9) {
    need = { state: 'passed' };
  } else if (remaining <= 0) {
    need = { state: 'failed' };
  } else {
    const value = ((5 - points) / remaining) * 100;
    need = value > 10 ? { state: 'impossible', value } : { state: 'need', value };
  }
  if (!items.some((x) => x.weight > 0) && !failedMins.length) need = { state: 'nodata' };

  return { average, points, evaluated, remaining, failedMins, need, hasData: graded.length > 0 };
}

// ¿Suspendida al cerrar? (con notas y sin llegar al 5, o con una mínima suspensa)
export const isFailed = (sm) => sm.hasData && sm.need.state !== 'passed';
export const nextCourse = (s) => {
  const c = Number(courseOf(s));
  return c >= 1 && c <= 4 ? String(c + 1) : '';
};
export const addYear = (iso) => {
  if (!iso) return iso;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString();
};
// Copia de una asignatura suspendida para el curso siguiente (mismo semestre): mismos exámenes, labs, entregas y temario,
// sin notas, sin hacer y con las fechas un año después.
export function repeatCopy(subject, items, newId, uidFn) {
  const { repeatedTo, ...base } = subject;
  const copy = { ...base, id: newId, course: nextCourse(subject), closed: false, repeatOf: subject.id };
  return {
    subject: copy,
    exams: items.exams.map((e) => ({ ...e, id: uidFn(), subjectId: newId, date: addYear(e.date), grade: null })),
    labs: items.labs.map((l) => ({ ...l, id: uidFn(), subjectId: newId, date: addYear(l.date), grade: null, done: false })),
    assignments: items.assignments.map((a) => ({
      ...a,
      id: uidFn(),
      subjectId: newId,
      due: addYear(a.due),
      grade: null,
      status: 'pending',
      track: false,
      trackedSince: null,
      dictator: null,
      logId: null,
    })),
    topicNames: items.topics.map((t) => t.name),
  };
}

export function needText(s) {
  const n = s.need;
  if (!n) return '';
  switch (n.state) {
    case 'minFail':
      return `Suspendida por mínima en ${s.failedMins.map((x) => x.name).join(', ')}`;
    case 'passed':
      return 'Ya aprobada: llevas 5 o más con lo evaluado';
    case 'failed':
      return 'Todo evaluado y por debajo de 5';
    case 'impossible':
      return `Imposible aprobar: necesitarías un ${fmtGrade(n.value)} en el ${fmtNum(s.remaining)}% restante`;
    case 'need':
      return `Necesitas un ${fmtGrade(n.value)} de media en el ${fmtNum(s.remaining)}% restante para el 5`;
    default:
      return 'Añade pesos y notas para calcular';
  }
}

// Cuenta atrás por días naturales
export function countdown(iso, now) {
  const d = Math.round((startOfDay(iso) - startOfDay(now)) / 86400000);
  if (d < 0) return `hace ${-d} d`;
  if (d === 0) return 'hoy';
  if (d === 1) return 'mañana';
  return `en ${d} días`;
}

// Avisos de Uni: entregas y labs de los próximos `days` días (y entregas vencidas sin entregar) y exámenes sin nota
// de los próximos `examDays` días (se preparan con más antelación).
export function upcomingUni(subjects, exams, assignments, now, days = 7, labs = [], examDays = 30) {
  const limit = addDays(startOfDay(now), days + 1).getTime();
  const examLimit = addDays(startOfDay(now), examDays + 1).getTime();
  const sub = (id) => subjects.find((s) => s.id === id);
  const out = [];
  exams.forEach((e) => {
    const t = new Date(e.date).getTime();
    if (e.grade == null && t >= startOfDay(now).getTime() && t < examLimit)
      out.push({ key: `ex-${e.id}`, kind: 'exam', name: e.name, at: e.date, subject: sub(e.subjectId) });
  });
  labs.forEach((l) => {
    const t = new Date(l.date).getTime();
    if (!l.done && t >= startOfDay(now).getTime() && t < limit)
      out.push({ key: `lb-${l.id}`, kind: 'lab', name: l.name, at: l.date, subject: sub(l.subjectId) });
  });
  assignments.forEach((a) => {
    const t = new Date(a.due).getTime();
    if (a.status !== 'delivered' && t < limit && t >= startOfDay(now).getTime() - 7 * 86400000)
      out.push({ key: `as-${a.id}`, kind: 'assignment', name: a.name, at: a.due, subject: sub(a.subjectId), overdue: t < now.getTime() });
  });
  return out.filter((x) => !x.subject?.closed).sort((a, b) => new Date(a.at) - new Date(b.at));
}

// Franja horaria de un examen/lab: empieza en `date` y termina a `endMin` (minutos del día) o, si no se puso, 2 h después.
export function span(x) {
  const d = new Date(x.date);
  const startMin = d.getHours() * 60 + d.getMinutes();
  const endMin = x.endMin != null && x.endMin > startMin ? x.endMin : Math.min(1440, startMin + EXAM_DEFAULT_MIN);
  return { startMin, endMin };
}

// Exámenes y labs de un día concreto, como bloques puntuales de la Agenda (ordenados por hora)
export function uniBlocksOn(subjects, exams, labs, day) {
  const sub = (id) => subjects.find((s) => s.id === id);
  const same = (iso) => startOfDay(iso).getTime() === startOfDay(day).getTime();
  return [
    ...exams.filter((e) => same(e.date) && !sub(e.subjectId)?.closed).map((e) => ({ key: `ex-${e.id}`, kind: 'exam', name: e.name, subject: sub(e.subjectId), done: e.grade != null, ...span(e) })),
    ...labs.filter((l) => same(l.date) && !sub(l.subjectId)?.closed).map((l) => ({ key: `lb-${l.id}`, kind: 'lab', name: l.name, subject: sub(l.subjectId), done: !!l.done, ...span(l) })),
  ].sort((a, b) => a.startMin - b.startMin);
}

// Eventos para el calendario semanal (categoría Uni)
export function calendarEvents(subjects, exams, assignments, labs = []) {
  const sub = (id) => subjects.find((s) => s.id === id);
  const open = (x) => !x.subject?.closed; // los semestres finalizados no salen en el calendario
  return [
    ...exams.map((e) => ({
      id: `ex-${e.id}`, isEvent: true, kind: 'exam', title: `Examen ${e.name}`, start: e.date,
      duration: span(e).endMin - span(e).startMin, done: e.grade != null, subject: sub(e.subjectId),
    })),
    ...labs.map((l) => ({
      id: `lb-${l.id}`, isEvent: true, kind: 'lab', title: `Lab ${l.name}`, start: l.date,
      duration: span(l).endMin - span(l).startMin, done: !!l.done, subject: sub(l.subjectId),
    })),
    ...assignments.map((a) => ({
      id: `as-${a.id}`, isEvent: true, kind: 'assignment', title: `Entrega ${a.name}`, start: a.due,
      duration: ASSIGN_DEFAULT_MIN, done: a.status === 'delivered', subject: sub(a.subjectId),
    })),
  ].filter(open);
}

const LOOKBACK_DAYS = 7;

// Entregas vigiladas por el Dictador cuya hora límite ya pasó sin marcarse -> check-in
export function overdueAssignments(assignments, subjects, now) {
  const since = now.getTime() - LOOKBACK_DAYS * 86400000;
  return assignments
    .filter((a) => {
      if (!a.track || a.status === 'delivered' || a.dictator) return false;
      const due = new Date(a.due).getTime();
      const tracked = a.trackedSince ? new Date(a.trackedSince).getTime() : 0;
      return due <= now.getTime() && due >= Math.max(since, tracked);
    })
    .map((a) => {
      const s = subjects.find((x) => x.id === a.subjectId);
      return {
        kind: 'assignment',
        id: `as-${a.id}`,
        assignmentId: a.id,
        title: s ? `${a.name} (${s.code})` : a.name,
        start: a.due,
        end: a.due,
      };
    });
}

// Próximos vencimientos vigilados (para notificaciones)
export function upcomingAssignments(assignments, now) {
  return assignments
    .filter((a) => a.track && a.status !== 'delivered' && !a.dictator && new Date(a.due) > now)
    .map((a) => ({ key: `as-${a.id}`, title: a.name, at: new Date(a.due) }));
}

// Filtro por defecto: el semestre actual = curso más alto con asignaturas abiertas en el cuatrimestre de hoy
// (ago–ene → 1S, feb–jul → 2S); si no hay, el curso/semestre abierto más alto; si no, todo.
export function currentFilter(subjects, now = new Date()) {
  const m = now.getMonth(); // 0 = enero
  const term = m >= 7 || m === 0 ? '1S' : '2S';
  const open = subjects.filter((s) => !s.closed && courseOf(s) && termOf(s));
  const best = (list) => list.map((s) => courseOf(s)).sort().pop();
  const same = open.filter((s) => termOf(s) === term);
  if (same.length) return { course: best(same), term };
  if (open.length) {
    const c = best(open);
    const t = open.find((s) => courseOf(s) === c);
    return { course: c, term: termOf(t) };
  }
  return { course: 'all', term: 'all' };
}
