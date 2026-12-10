// Datos de ejemplo de la primera ejecución (relativos al momento actual para que
// el check-in, el Inbox con aviso de +24h y las estadísticas se vean al instante).
import { emptyState, uid } from '../services/storage.js';
import { addDays, localDateStamp, startOfDay, startOfWeek } from './dates.js';

export function seedData() {
  const s = emptyState();
  const now = new Date();
  const weekStart = startOfWeek(now).getTime();
  const hours = (h) => new Date(now.getTime() - h * 3600000);
  const onTheHour = (d) => {
    const x = new Date(d);
    x.setMinutes(0, 0, 0);
    return x.toISOString();
  };
  const at = (h) => new Date(Math.max(now.getTime() - h * 3600000, weekStart)).toISOString();
  const tomorrow = addDays(startOfDay(now), 1);
  const tomorrowAt = (h, m = 0) => {
    const x = new Date(tomorrow);
    x.setHours(h, m, 0, 0);
    return x.toISOString();
  };

  const mk = (o) => ({
    id: uid(),
    title: '',
    category: null,
    subcategory: null,
    start: null,
    duration: null,
    priority: 2,
    status: 'inbox',
    createdAt: hours(1).toISOString(),
    completedAt: null,
    postponedCount: 0,
    ...o,
  });

  s.tasks = [
    // Vencida -> dispara la tarjeta de check-in del Dictador
    mk({ title: 'Estudiar Álgebra (tema 4)', category: 'uni', subcategory: 'uni-estudio', status: 'planned', priority: 1,
         start: onTheHour(hours(2)), duration: 60, createdAt: hours(30).toISOString() }),
    mk({ title: 'Llamar a la abuela', category: 'social', status: 'planned',
         start: onTheHour(new Date(now.getTime() + 3600000)), duration: 15 }),
    mk({ title: 'Entreno de pierna', category: 'deporte', subcategory: 'deporte-gym', status: 'planned', priority: 1,
         start: onTheHour(new Date(now.getTime() + 2 * 3600000)), duration: 60 }),
    mk({ title: 'Leer 20 páginas', category: 'personal', status: 'done',
         start: onTheHour(hours(4)), duration: 30, completedAt: hours(3).toISOString() }),
    mk({ title: 'Entregar práctica de Física', category: 'uni', status: 'planned', priority: 1,
         start: tomorrowAt(10), duration: 30 }),
    // Enquistada (pospuesta más de 2 veces)
    mk({ title: 'Preparar la compra semanal', category: 'personal', status: 'planned',
         start: tomorrowAt(18), duration: 30, postponedCount: 3, createdAt: hours(90).toISOString() }),
    // Lista de tareas (sin hora)
    mk({ title: 'Ordenar ropa', category: 'personal', status: 'todo', createdAt: hours(8).toISOString() }),
    mk({ title: 'Renovar el abono de transporte', category: 'personal', status: 'todo', duration: 15, priority: 1 }),
    mk({ title: 'Repasar apuntes de Física', category: 'uni', status: 'todo', duration: 60 }),
    // Inbox
    mk({ title: 'comprar pilas', createdAt: hours(1).toISOString() }),
    mk({ title: 'pedir cita en el dentista', duration: 5, createdAt: hours(5).toISOString() }),
    mk({ title: 'lavar ropa', createdAt: hours(30).toISOString() }), // +24h -> aviso
  ];

  const entry = (type, title, category, h, extra = {}) => ({
    id: uid(), taskId: uid(), title, category, type, at: at(h), ...extra,
  });
  s.log = [
    entry('done', 'Leer 20 páginas', 'personal', 3, { firstTry: true }),
    entry('done', 'Entreno de espalda', 'deporte', 20, { firstTry: true }),
    entry('done', 'Resumen de Historia', 'uni', 26, { firstTry: true }),
    entry('done', 'Pagar el recibo', 'personal', 40, { firstTry: false }),
    entry('done', 'Cardio 30 min', 'deporte', 48, { firstTry: true }),
    entry('failed', 'Ordenar el escritorio', 'personal', 10),
    entry('failed', 'Repasar apuntes', 'uni', 28),
    entry('failed', 'Preparar la compra semanal', 'personal', 50),
    entry('postponed', 'Preparar la compra semanal', 'personal', 12),
  ];
  s.fixed = [
    { id: uid(), title: 'Clase de Álgebra', category: 'uni', days: [0, 2], startMin: 9 * 60, endMin: 11 * 60 },
    {
      id: uid(), title: 'Entreno', category: 'deporte', subcategory: 'deporte-gym', days: [1, 3], startMin: 19 * 60, endMin: 20 * 60 + 30,
      track: true, trackedSince: now.toISOString(),
    },
    // Bloque puntual vigilado: un torneo dentro de 5 días
    {
      id: uid(), kind: 'once', date: localDateStamp(addDays(startOfDay(now), 5)), title: 'Torneo de ping pong',
      category: 'deporte', subcategory: 'deporte-pingpong', days: [], startMin: 10 * 60, endMin: 14 * 60,
      track: true, trackedSince: now.toISOString(),
    },
  ];
  // --- Uni ---
  const alg = uid();
  const fis = uid();
  const inDays = (n, h, m = 0) => {
    const x = addDays(startOfDay(now), n);
    x.setHours(h, m, 0, 0);
    return x.toISOString();
  };
  s.subjects = [
    { id: alg, name: 'Álgebra', code: 'ALG', color: 'sky' },
    { id: fis, name: 'Física', code: 'FIS', color: 'orange' },
  ];
  s.exams = [
    { id: uid(), subjectId: alg, name: 'Parcial 1', date: inDays(-20, 9), weight: 30, minGrade: 4, grade: 6.5 },
    { id: uid(), subjectId: alg, name: 'Parcial 2', date: inDays(3, 9), weight: 30, minGrade: 4, grade: null },
    { id: uid(), subjectId: fis, name: 'Parcial', date: inDays(-10, 16), weight: 40, minGrade: 4, grade: 3.5 },
  ];
  s.assignments = [
    { id: uid(), subjectId: alg, name: 'Hoja de problemas 3', due: inDays(-12, 23), weight: 10, minGrade: null, grade: 8, status: 'delivered', track: false, trackedSince: null, dictator: null, logId: null },
    { id: uid(), subjectId: fis, name: 'Práctica de laboratorio', due: inDays(1, 20), weight: 20, minGrade: null, grade: null, status: 'pending', track: true, trackedSince: now.toISOString(), dictator: null, logId: null },
  ];
  s.labs = [
    { id: uid(), subjectId: fis, name: 'Lab 1 · Péndulo', date: inDays(-6, 12), weight: 10, minGrade: null, grade: 7.5, done: true },
    { id: uid(), subjectId: fis, name: 'Lab 2 · Circuitos', date: inDays(4, 12), weight: 10, minGrade: null, grade: null, done: false },
  ];
  s.topics = [
    ['Matrices', 2], ['Determinantes', 1], ['Espacios vectoriales', 0], ['Diagonalización', 0],
  ].map(([name, level]) => ({ id: uid(), subjectId: alg, name, level }));

  // --- Hábitos ---
  const h1 = uid();
  const h2 = uid();
  s.habits = [
    { id: h1, name: 'Leer 20 minutos', emoji: '', color: 'violet', days: [0, 1, 2, 3, 4, 5, 6], createdAt: addDays(startOfDay(now), -30).toISOString() },
    { id: h2, name: 'Ir al gym', emoji: '', color: 'emerald', days: [0, 2, 4], createdAt: addDays(startOfDay(now), -30).toISOString() },
  ];
  s.habitLog = [];
  for (let i = 0; i < 9; i++) s.habitLog.push({ habitId: h1, date: localDateStamp(addDays(startOfDay(now), -i)) });
  [-2, -4, -7, -9, -11].forEach((n) => s.habitLog.push({ habitId: h2, date: localDateStamp(addDays(startOfDay(now), n)) }));
  // Revisión emocional de los últimos días (la energía baja los días que no lees, para que se vea el cruce)
  s.moodLog = [];
  for (let i = 1; i <= 12; i++) {
    const stamp = localDateStamp(addDays(startOfDay(now), -i));
    const read = s.habitLog.some((r) => r.habitId === h1 && r.date === stamp);
    s.moodLog.push({ date: stamp, mood: read ? 4 : 3, energy: read ? 4 : 2, note: read && i === 1 ? 'Buen día' : '' });
  }

  // Dos evaluaciones de Balance para ver la comparativa
  const sc = (arr) => Object.fromEntries(s.balanceAreas.map((a, i) => [a.id, arr[i]]));
  s.balanceLog = [
    { id: uid(), date: localDateStamp(addDays(startOfDay(now), -32)), scores: sc([5, 4, 5, 6, 4, 6]), note: 'Mes de parciales, poco gym.' },
    { id: uid(), date: localDateStamp(addDays(startOfDay(now), -2)), scores: sc([7, 6, 4, 6, 6, 5]), note: 'Mejor rutina; duermo poco.' },
  ];

  // Gym: rutinas y dos sesiones de ejemplo
  const rid = uid();
  s.gymRoutines = [
    { id: rid, name: 'Empuje', exercises: [
      { id: uid(), name: 'Press banca', sets: 3, note: 'Banco en 3' },
      { id: uid(), name: 'Press militar', sets: 3, note: '' },
      { id: uid(), name: 'Fondos', sets: 3, note: '' },
    ] },
    { id: uid(), name: 'Pierna', exercises: [
      { id: uid(), name: 'Sentadilla', sets: 4, note: '' },
      { id: uid(), name: 'Prensa', sets: 3, note: 'Asiento en 5' },
    ] },
  ];
  s.gymSessions = [14, 7].map((ago, k) => ({
    id: uid(),
    date: localDateStamp(addDays(startOfDay(now), -ago)),
    routineId: rid,
    routineName: 'Empuje',
    minutes: 55,
    exercises: [
      { name: 'Press banca', note: '', sets: [{ kg: 70 + k * 2.5, reps: 8 }, { kg: 70 + k * 2.5, reps: 8 }, { kg: 67.5 + k * 2.5, reps: 9 }] },
      { name: 'Press militar', note: '', sets: [{ kg: 40 + k * 2.5, reps: 8 }, { kg: 40 + k * 2.5, reps: 7 }] },
    ],
  }));

  // Social: dos personas (una cumple pronto)
  const soon = addDays(startOfDay(now), 3);
  s.people = [
    { id: uid(), name: 'Marta', group: 'Amigos', birthday: { d: soon.getDate(), m: soon.getMonth() + 1, y: null }, likes: ['Cine', 'Senderismo'], dislikes: ['Llegar tarde'], gifts: [{ id: uid(), text: 'Libro de fotografía', bought: false }], notes: [], lastContact: localDateStamp(addDays(startOfDay(now), -40)), remindDays: 30 },
    { id: uid(), name: 'Pablo', group: 'Uni', birthday: { d: 2, m: 6, y: 2004 }, likes: ['Ajedrez'], dislikes: [], gifts: [], notes: [], lastContact: localDateStamp(addDays(startOfDay(now), -5)), remindDays: null },
  ];

  return s;
}
