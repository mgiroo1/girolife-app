// Estado global + acciones. Persiste a través de services/storage.js.
import { isDone, isDue } from '../lib/habits.js';
import { stampToDate } from '../lib/fixed.js';
import { isDayCheck } from '../lib/mood.js';
import { blankSets, isGymHabit, sessionFromActive } from '../lib/gym.js';
import { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { TOPIC_PROMPT_EVENT } from '../lib/events.js';
import { STORAGE_KEY, emptyState, loadState, parseStored, saveState, uid } from '../services/storage.js';
import { addDays, localDateStamp, startOfDay, withDay } from '../lib/dates.js';
import { seedData } from '../lib/seed.js';

const Ctx = createContext(null);

const SECTION_LISTS = ['transactions', 'budgetRecurring', 'readingLog', 'englishSessions', 'englishTasks', 'books', 'writings'];

const newTask = (title) => ({
  id: uid(),
  title,
  category: null,
  subcategory: null,
  start: null,
  duration: null,
  priority: 2,
  status: 'inbox',
  createdAt: new Date().toISOString(),
  completedAt: null,
  postponedCount: 0,
});

// Sin categoría -> Inbox · con categoría y sin hora -> "todo" (lista de Tareas) · con hora -> "planned".
const normalizeTask = (t) => {
  if (t.status === 'done') return t;
  if (!t.category) return { ...t, subcategory: null, status: 'inbox' };
  if (t.category && t.start) return { ...t, status: 'planned' };
  if (t.category) return { ...t, status: 'todo' };
  return { ...t, status: 'inbox' };
};

// Al completar una tarea vinculada a un tema del temario: «Sin empezar» pasa a «Estudiando» (nunca baja de nivel)
const bumpTopics = (topics, task) =>
  task.topicId ? topics.map((tp) => (tp.id === task.topicId && tp.level === 0 ? { ...tp, level: 1 } : tp)) : topics;

const tomorrowSameTime = (start) =>
  withDay(start || new Date().toISOString(), addDays(startOfDay(new Date()), 1));

const logEntry = (t, type, extra = {}) => ({
  id: uid(),
  taskId: t.id,
  title: t.title,
  category: t.category,
  subcategory: t.subcategory || null,
  type,
  at: new Date().toISOString(),
  ...extra,
});

const upsert = (list, item) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? { ...x, ...item } : x)) : [...list, item];

// Entrada del histórico del Dictador para una entrega vigilada (cuenta en la disciplina)
const uniLogEntry = (s, x, type, extra = {}) => ({
  id: uid(),
  taskId: `as-${x.id}`,
  title: `Entrega: ${x.name}`,
  category: s.categories.some((c) => c.id === 'uni') ? 'uni' : null,
  subcategory: null,
  type,
  at: new Date().toISOString(),
  ...extra,
});

function reducer(s, a) {
  switch (a.type) {
    case 'ADD_INBOX':
      return { ...s, tasks: [newTask(a.title), ...s.tasks] };

    case 'CREATE':
      return { ...s, tasks: [normalizeTask({ ...newTask(a.task.title), ...a.task }), ...s.tasks] };

    case 'UPDATE': {
      const prev = s.tasks.find((t) => t.id === a.id);
      const closing = prev && prev.status !== 'done' && a.patch.status === 'done';
      return {
        ...s,
        topics: closing ? bumpTopics(s.topics, prev) : s.topics,
        tasks: s.tasks.map((t) => {
          if (t.id !== a.id) return t;
          const next = { ...t, ...a.patch };
          if (a.patch.status === 'planned') next.completedAt = null; // reabrir
          return normalizeTask(next);
        }),
      };
    }

    case 'DELETE':
      return { ...s, tasks: s.tasks.filter((t) => t.id !== a.id) };

    case 'COMPLETE': {
      const t = s.tasks.find((x) => x.id === a.id);
      if (!t || t.status === 'done') return s;
      const entry = logEntry(t, 'done', { firstTry: (t.postponedCount || 0) === 0 });
      return {
        ...s,
        topics: bumpTopics(s.topics, t),
        tasks: s.tasks.map((x) => (x.id === t.id ? { ...x, status: 'done', completedAt: entry.at } : x)),
        log: [...s.log, entry],
      };
    }

    // "No" en el check-in (sin excusas): mover a mañana | mover a otra fecha | borrar
    case 'FAIL': {
      const t = s.tasks.find((x) => x.id === a.id);
      if (!t) return s;
      const entry = logEntry(t, 'failed');
      if (a.action === 'delete') {
        return { ...s, tasks: s.tasks.filter((x) => x.id !== t.id), log: [...s.log, entry] };
      }
      const tomorrowStamp = localDateStamp(addDays(startOfDay(new Date()), 1));
      // Tarea con solo fecha límite: se mueve la fecha; con hora: se mueve el día manteniendo la hora
      const patch = !t.start && t.due
        ? { due: a.action === 'date' && a.date ? a.date : tomorrowStamp }
        : {
            start:
              a.action === 'date' && a.date
                ? withDay(t.start || new Date().toISOString(), stampToDate(a.date))
                : tomorrowSameTime(t.start),
          };
      return {
        ...s,
        tasks: s.tasks.map((x) =>
          x.id === t.id ? { ...x, ...patch, postponedCount: (x.postponedCount || 0) + 1 } : x,
        ),
        log: [...s.log, entry],
      };
    }

    // Reprogramar en un clic (cierre del día), sin motivo
    case 'RESCHEDULE': {
      const t = s.tasks.find((x) => x.id === a.id);
      if (!t) return s;
      return {
        ...s,
        tasks: s.tasks.map((x) =>
          x.id === t.id
            ? { ...x, start: tomorrowSameTime(x.start), postponedCount: (x.postponedCount || 0) + 1 }
            : x,
        ),
        log: [...s.log, logEntry(t, 'postponed')],
      };
    }

    case 'FIXED_SAVE': {
      const prev = s.fixed.find((x) => x.id === a.fixed.id);
      // trackedSince: desde cuándo vigila el Dictador este bloque (no se piden cuentas de antes)
      const trackedSince = a.fixed.track
        ? prev?.track && prev.trackedSince
          ? prev.trackedSince
          : new Date().toISOString()
        : null;
      const f = { ...(prev ? { from: prev.from, icsUid: prev.icsUid } : {}), ...a.fixed, overrides: a.fixed.overrides ?? prev?.overrides ?? {}, track: !!a.fixed.track, trackedSince };
      return { ...s, fixed: prev ? s.fixed.map((x) => (x.id === f.id ? f : x)) : [...s.fixed, f] };
    }
    // Cambiar o cancelar UNA sola ocurrencia de un bloque recurrente (override = null -> quitar el cambio)
    // Importación de calendario (.ics): añade solo los bloques cuyo icsUid aún no existe
    case 'FIXED_IMPORT': {
      const have = new Set(s.fixed.map((x) => x.icsUid).filter(Boolean));
      const add = a.blocks.filter((b) => !b.icsUid || !have.has(b.icsUid));
      return add.length ? { ...s, fixed: [...s.fixed, ...add] } : s;
    }
    case 'FIXED_OVERRIDE': {
      const f = s.fixed.find((x) => x.id === a.id);
      if (!f) return s;
      const overrides = { ...(f.overrides || {}) };
      if (a.override) overrides[a.key] = a.override;
      else delete overrides[a.key];
      let next = { ...s, fixed: s.fixed.map((x) => (x.id === f.id ? { ...x, overrides } : x)) };
      // Si se cancela un día que ya estaba marcado, se retira la marca (y su apunte en el histórico)
      const rec = a.override?.cancelled && s.fixedLog.find((r) => r.fixedId === f.id && r.date === a.key);
      if (rec) {
        next = {
          ...next,
          fixedLog: s.fixedLog.filter((r) => r.id !== rec.id),
          log: s.log.filter((l) => l.id !== rec.logId),
        };
      }
      return next;
    }
    case 'FIXED_DELETE':
      return {
        ...s,
        fixed: s.fixed.filter((x) => x.id !== a.id),
        fixedLog: s.fixedLog.filter((r) => r.fixedId !== a.id),
      };

    // Bloque fijo vigilado: marcar hecho / fallado un día concreto (cuenta en las estadísticas)
    case 'FIXED_DONE':
    case 'FIXED_FAIL': {
      const f = s.fixed.find((x) => x.id === a.fixedId);
      if (!f || s.fixedLog.some((r) => r.fixedId === f.id && r.date === a.date)) return s;
      const done = a.type === 'FIXED_DONE';
      const entry = {
        id: uid(),
        taskId: `fx-${f.id}`,
        fixedId: f.id,
        title: f.title,
        category: f.category,
        subcategory: f.subcategory || null,
        type: done ? 'done' : 'failed',
        at: new Date().toISOString(),
        ...(done ? { firstTry: true } : { reason: a.reason }),
      };
      return {
        ...s,
        fixedLog: [
          ...s.fixedLog,
          { id: uid(), fixedId: f.id, date: a.date, status: done ? 'done' : 'failed', logId: entry.id },
        ],
        log: [...s.log, entry],
      };
    }
    case 'FIXED_UNDO': {
      const rec = s.fixedLog.find((r) => r.fixedId === a.fixedId && r.date === a.date);
      if (!rec) return s;
      return {
        ...s,
        fixedLog: s.fixedLog.filter((r) => r.id !== rec.id),
        log: s.log.filter((l) => l.id !== rec.logId),
      };
    }

    // --- Categorías y subcategorías (Ajustes) ---
    case 'CAT_UPSERT': {
      const label = a.label.trim();
      if (!label) return s;
      const exists = s.categories.some((c) => c.id === a.id);
      return {
        ...s,
        categories: exists
          ? s.categories.map((c) => (c.id === a.id ? { ...c, label, color: a.color } : c))
          : [...s.categories, { id: a.id, label, color: a.color, subs: [] }],
      };
    }
    // Borrar una categoría: sus tareas/bloques/histórico pasan a "Sin categoría" (las tareas, al Inbox)
    case 'CAT_DELETE': {
      const strip = (x) => (x.category === a.id ? { ...x, category: null, subcategory: null } : x);
      return {
        ...s,
        categories: s.categories.filter((c) => c.id !== a.id),
        tasks: s.tasks.map((t) => normalizeTask(strip(t))),
        fixed: s.fixed.map(strip),
        log: s.log.map(strip),
      };
    }
    case 'SUB_UPSERT': {
      const label = a.label.trim();
      if (!label) return s;
      return {
        ...s,
        categories: s.categories.map((c) => {
          if (c.id !== a.catId) return c;
          const exists = c.subs.some((x) => x.id === a.id);
          const sub = { id: a.id, label, color: a.color || null };
          return { ...c, subs: exists ? c.subs.map((x) => (x.id === a.id ? sub : x)) : [...c.subs, sub] };
        }),
      };
    }
    // Borrar una subcategoría: lo que la usaba se queda en la categoría padre, sin subcategoría
    case 'SUB_DELETE': {
      const strip = (x) =>
        x.category === a.catId && x.subcategory === a.id ? { ...x, subcategory: null } : x;
      return {
        ...s,
        categories: s.categories.map((c) =>
          c.id === a.catId ? { ...c, subs: c.subs.filter((x) => x.id !== a.id) } : c,
        ),
        tasks: s.tasks.map(strip),
        fixed: s.fixed.map(strip),
        log: s.log.map(strip),
      };
    }

    // --- Uni ---
    case 'SUBJECT_SAVE':
      return { ...s, subjects: upsert(s.subjects, a.subject) };
    case 'SUBJECT_DELETE':
      return {
        ...s,
        subjects: s.subjects.filter((x) => x.id !== a.id),
        exams: s.exams.filter((x) => x.subjectId !== a.id),
        assignments: s.assignments.filter((x) => x.subjectId !== a.id),
        labs: s.labs.filter((x) => x.subjectId !== a.id),
        topics: s.topics.filter((x) => x.subjectId !== a.id),
      };
    case 'EXAM_SAVE':
      return { ...s, exams: upsert(s.exams, a.exam) };
    case 'EXAM_DELETE':
      return { ...s, exams: s.exams.filter((x) => x.id !== a.id) };

    case 'LAB_SAVE':
      return { ...s, labs: upsert(s.labs, a.lab) };
    case 'LAB_DELETE':
      return { ...s, labs: s.labs.filter((x) => x.id !== a.id) };

    case 'ASSIGN_SAVE': {
      const prev = s.assignments.find((x) => x.id === a.assignment.id);
      // Igual que los bloques fijos vigilados: no se piden cuentas de antes de activar la vigilancia
      const trackedSince = a.assignment.track
        ? prev?.track && prev.trackedSince
          ? prev.trackedSince
          : new Date().toISOString()
        : null;
      const next = {
        ...(prev || { status: 'pending', dictator: null, logId: null }),
        ...a.assignment,
        track: !!a.assignment.track,
        trackedSince,
      };
      // Si cambia la fecha límite de una entrega ya "fallada", vuelve a vigilarse
      if (prev && prev.due !== next.due && next.dictator === 'failed') next.dictator = null;
      return { ...s, assignments: upsert(s.assignments, next) };
    }
    case 'ASSIGN_DELETE':
      return { ...s, assignments: s.assignments.filter((x) => x.id !== a.id) };
    // Entregada (en el check-in o a mano). Si está vigilada, cuenta como cumplida para el Dictador.
    case 'ASSIGN_DELIVER': {
      const x = s.assignments.find((y) => y.id === a.id);
      if (!x || x.status === 'delivered') return s;
      const log = [...s.log];
      let logId = x.logId;
      if (x.track && !x.dictator) {
        const entry = uniLogEntry(s, x, 'done', { firstTry: true });
        log.push(entry);
        logId = entry.id;
      }
      return {
        ...s,
        log,
        assignments: s.assignments.map((y) =>
          y.id === x.id ? { ...y, status: 'delivered', dictator: x.track ? y.dictator || 'ok' : y.dictator, logId } : y,
        ),
      };
    }
    case 'ASSIGN_UNDELIVER': {
      const x = s.assignments.find((y) => y.id === a.id);
      if (!x) return s;
      return {
        ...s,
        log: x.dictator === 'ok' ? s.log.filter((l) => l.id !== x.logId) : s.log,
        assignments: s.assignments.map((y) =>
          y.id === x.id ? { ...y, status: 'pending', dictator: y.dictator === 'ok' ? null : y.dictator, logId: y.dictator === 'ok' ? null : y.logId } : y,
        ),
      };
    }
    // "No" en el check-in de una entrega vigilada: motivo y cuenta como fallo (queda pendiente, sin volver a preguntar)
    case 'ASSIGN_FAIL': {
      const x = s.assignments.find((y) => y.id === a.id);
      if (!x || x.dictator) return s;
      const entry = uniLogEntry(s, x, 'failed', { reason: a.reason });
      return {
        ...s,
        log: [...s.log, entry],
        assignments: s.assignments.map((y) => (y.id === x.id ? { ...y, dictator: 'failed', logId: entry.id } : y)),
      };
    }

    // --- Balance (Wheel of Life) ---
    case 'BAL_AREA_SAVE': {
      const exists = s.balanceAreas.some((x) => x.id === a.id);
      return {
        ...s,
        balanceAreas: exists
          ? s.balanceAreas.map((x) => (x.id === a.id ? { ...x, name: a.name } : x))
          : [...s.balanceAreas, { id: a.id, name: a.name }],
      };
    }
    case 'BAL_AREA_DELETE':
      return { ...s, balanceAreas: s.balanceAreas.filter((x) => x.id !== a.id) };
    // Una evaluación por día: guardar otra el mismo día la sustituye
    case 'BAL_REVIEW_SAVE': {
      const rest = s.balanceLog.filter((r) => r.date !== a.review.date);
      return { ...s, balanceLog: [...rest, a.review].sort((x, y) => x.date.localeCompare(y.date)) };
    }
    case 'BAL_REVIEW_DELETE':
      return { ...s, balanceLog: s.balanceLog.filter((r) => r.id !== a.id) };

    // --- Gym ---
    case 'GYM_ROUTINE_SAVE': {
      const exists = s.gymRoutines.some((r) => r.id === a.routine.id);
      return {
        ...s,
        gymRoutines: exists ? s.gymRoutines.map((r) => (r.id === a.routine.id ? a.routine : r)) : [...s.gymRoutines, a.routine],
      };
    }
    case 'GYM_ROUTINE_DELETE':
      return { ...s, gymRoutines: s.gymRoutines.filter((r) => r.id !== a.id) };
    case 'GYM_START': {
      const r = s.gymRoutines.find((x) => x.id === a.id);
      if (!r || s.gymActive) return s;
      return {
        ...s,
        gymActive: {
          id: uid(),
          routineId: r.id,
          routineName: r.name,
          date: localDateStamp(new Date()),
          startedAt: new Date().toISOString(),
          exercises: r.exercises.map((e) => ({ id: uid(), name: e.name, note: e.note || '', sets: blankSets(e.sets) })),
        },
      };
    }
    case 'GYM_ACTIVE':
      return { ...s, gymActive: a.active };
    // Terminar y guardar: crea la sesión y, si hay un hábito de gym/deporte pendiente ese día, lo marca
    case 'GYM_FINISH': {
      const session = s.gymActive && sessionFromActive(s.gymActive);
      if (!session) return s;
      const day = stampToDate(session.date);
      const marks = s.habits
        .filter((h) => isGymHabit(h) && isDue(h, day) && !isDone(s.habitLog, h.id, session.date))
        .map((h) => ({ habitId: h.id, date: session.date }));
      return {
        ...s,
        gymActive: null,
        gymSessions: [...s.gymSessions.filter((x) => x.id !== session.id), session],
        habitLog: marks.length ? [...s.habitLog, ...marks] : s.habitLog,
      };
    }
    case 'GYM_SESSION_SAVE': {
      const exists = s.gymSessions.some((x) => x.id === a.session.id);
      return {
        ...s,
        gymSessions: exists ? s.gymSessions.map((x) => (x.id === a.session.id ? a.session : x)) : [...s.gymSessions, a.session],
      };
    }
    case 'GYM_SESSION_DELETE':
      return { ...s, gymSessions: s.gymSessions.filter((x) => x.id !== a.id) };

    // --- Notas rápidas ---
    case 'NOTE_ADD':
      return { ...s, notes: [{ id: uid(), text: a.text, at: new Date().toISOString() }, ...s.notes] };
    case 'NOTE_DELETE':
      return { ...s, notes: s.notes.filter((n) => n.id !== a.id) };
    case 'NOTES_CLEAR':
      return { ...s, notes: [] };

    // --- Listas de las secciones Budget / English / Lectura ---
    case 'LIST_SAVE': {
      if (!SECTION_LISTS.includes(a.list)) return s;
      const cur = s[a.list];
      const exists = cur.some((x) => x.id === a.item.id);
      return { ...s, [a.list]: exists ? cur.map((x) => (x.id === a.item.id ? a.item : x)) : [a.item, ...cur] };
    }
    case 'LIST_DELETE':
      return SECTION_LISTS.includes(a.list) ? { ...s, [a.list]: s[a.list].filter((x) => x.id !== a.id) } : s;
    // Reading: borrar un libro borra también su registro de lectura
    case 'BOOK_DELETE':
      return { ...s, books: s.books.filter((x) => x.id !== a.id), readingLog: s.readingLog.filter((x) => x.bookId !== a.id) };

    // Movimientos mensuales: crea los que tocan (una sola vez por mes, aunque luego se borren)
    case 'RECURRING_SYNC': {
      const today = a.today; // 'YYYY-MM-DD'
      const curM = today.slice(0, 7);
      const added = [];
      const recs = s.budgetRecurring.map((r) => {
        const gen = new Set(r.generated || []);
        let [y, m] = r.from.split('-').map(Number);
        let changed = false;
        while (`${y}-${String(m).padStart(2, '0')}` <= curM) {
          const key = `${y}-${String(m).padStart(2, '0')}`;
          const dim = new Date(y, m, 0).getDate();
          const date = `${key}-${String(Math.min(r.day, dim)).padStart(2, '0')}`;
          if (!gen.has(key) && date <= today) {
            added.push({ id: uid(), type: r.type, amount: r.amount, category: r.category, note: r.note, date, recurringId: r.id });
            gen.add(key);
            changed = true;
          }
          m += 1;
          if (m > 12) { m = 1; y += 1; }
        }
        return changed ? { ...r, generated: [...gen] } : r;
      });
      return added.length ? { ...s, transactions: [...added, ...s.transactions], budgetRecurring: recs } : s;
    }

    case 'TOPIC_ADD':
      return { ...s, topics: [...s.topics, ...a.topics] };
    case 'TOPIC_SAVE':
      return { ...s, topics: s.topics.map((t) => (t.id === a.id ? { ...t, ...a.patch } : t)) };
    case 'TOPIC_DELETE':
      return { ...s, topics: s.topics.filter((t) => t.id !== a.id) };

    // --- Hábitos ---
    case 'HABIT_SAVE':
      return { ...s, habits: upsert(s.habits, a.habit) };
    case 'HABIT_DELETE':
      return { ...s, habits: s.habits.filter((h) => h.id !== a.id), habitLog: s.habitLog.filter((r) => r.habitId !== a.id) };
    case 'HABIT_TOGGLE': {
      const has = s.habitLog.some((r) => r.habitId === a.habitId && r.date === a.date);
      return {
        ...s,
        habitLog: has
          ? s.habitLog.filter((r) => !(r.habitId === a.habitId && r.date === a.date))
          : [...s.habitLog, { habitId: a.habitId, date: a.date }],
      };
    }

    // Orden manual de asignaturas y hábitos (el orden del array es el que se ve)
    case 'REORDER': {
      const order = new Map(a.ids.map((id, i) => [id, i]));
      const by = (x, y) => (order.get(x.id) ?? 1e9) - (order.get(y.id) ?? 1e9);
      return { ...s, [a.list]: [...s[a.list]].sort(by) };
    }

    // Cierre del día: guarda la revisión (ánimo/energía/resumen) y marca «Day check» si tocaba hoy
    case 'DAY_REVIEW': {
      const has = a.mood != null || a.energy != null || (a.note || '').trim();
      const rest = s.moodLog.filter((r) => r.date !== a.date);
      const moodLog = has
        ? [...rest, { date: a.date, mood: a.mood ?? null, energy: a.energy ?? null, note: (a.note || '').trim() }]
        : rest;
      const dc = s.habits.find(isDayCheck);
      const day = stampToDate(a.date);
      const mark = dc && !isDone(s.habitLog, dc.id, a.date);
      return {
        ...s,
        moodLog,
        habitLog: mark ? [...s.habitLog, { habitId: dc.id, date: a.date }] : s.habitLog,
      };
    }

    case 'SETTINGS':
      return { ...s, settings: { ...s.settings, ...a.patch } };
    case 'REPLACE':
      return a.state;
    case 'RESET':
      return emptyState();
    case 'DEMO':
      return seedData();
    default:
      return s;
  }
}

export function StoreProvider({ children }) {
  // Primera vez (nada guardado) -> datos de ejemplo
  const [state, dispatch] = useReducer(reducer, null, () => loadState() ?? seedData());

  useEffect(() => {
    saveState(state);
  }, [state]);

  // Movimientos mensuales de Budget: al abrir y cada vez que cambia la lista de recurrentes
  const recurringKey = state.budgetRecurring.map((r) => r.id).join(',');
  useEffect(() => {
    if (state.budgetRecurring.length) dispatch({ type: 'RECURRING_SYNC', today: localDateStamp() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recurringKey]);

  // Varias ventanas (versión PC: ventana principal + widgets) comparten los datos:
  // cuando otra ventana guarda, esta recarga el estado.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      const next = parseStored(e.newValue);
      if (next) dispatch({ type: 'REPLACE', state: next });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Estado actual accesible desde las acciones (sin recrearlas)
  const stateRef = useRef(state);
  stateRef.current = state;
  // Al completar un bloque de un tema que ya estaba «Estudiando» (nivel 1) → aviso para pasarlo a «Estudiado»
  const promptTopic = (task) => {
    if (!task || !task.topicId || task.status === 'done') return;
    const tp = stateRef.current.topics.find((x) => x.id === task.topicId);
    if (tp && tp.level === 1 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(TOPIC_PROMPT_EVENT, { detail: { topicId: tp.id } }));
    }
  };

  const actions = useMemo(
    () => ({
      addInbox: (title) => dispatch({ type: 'ADD_INBOX', title }),
      createTask: (task) => dispatch({ type: 'CREATE', task }),
      updateTask: (id, patch) => {
        if (patch && patch.status === 'done') promptTopic(stateRef.current.tasks.find((t) => t.id === id));
        dispatch({ type: 'UPDATE', id, patch });
      },
      deleteTask: (id) => dispatch({ type: 'DELETE', id }),
      completeTask: (id) => {
        promptTopic(stateRef.current.tasks.find((t) => t.id === id));
        dispatch({ type: 'COMPLETE', id });
      },
      failTask: (id, action, date) => dispatch({ type: 'FAIL', id, action, date }),
      rescheduleTask: (id) => dispatch({ type: 'RESCHEDULE', id }),
      saveFixed: (fixed) => dispatch({ type: 'FIXED_SAVE', fixed: { ...fixed, id: fixed.id || uid() } }),
      importFixed: (blocks) => dispatch({ type: 'FIXED_IMPORT', blocks }),
      overrideFixed: (id, key, override) => dispatch({ type: 'FIXED_OVERRIDE', id, key, override }),
      deleteFixed: (id) => dispatch({ type: 'FIXED_DELETE', id }),
      completeFixed: (fixedId, date) => dispatch({ type: 'FIXED_DONE', fixedId, date }),
      failFixed: (fixedId, date, reason) => dispatch({ type: 'FIXED_FAIL', fixedId, date, reason }),
      undoFixed: (fixedId, date) => dispatch({ type: 'FIXED_UNDO', fixedId, date }),
      saveCategory: ({ id, label, color }) => {
        const cid = id || uid();
        dispatch({ type: 'CAT_UPSERT', id: cid, label, color });
        return cid;
      },
      deleteCategory: (id) => dispatch({ type: 'CAT_DELETE', id }),
      saveSub: (catId, { id, label, color }) =>
        dispatch({ type: 'SUB_UPSERT', catId, id: id || uid(), label, color }),
      deleteSub: (catId, id) => dispatch({ type: 'SUB_DELETE', catId, id }),
      saveBalanceArea: ({ id, name }) => dispatch({ type: 'BAL_AREA_SAVE', id: id || uid(), name }),
      deleteBalanceArea: (id) => dispatch({ type: 'BAL_AREA_DELETE', id }),
      saveBalanceReview: ({ date, scores, note }) =>
        dispatch({ type: 'BAL_REVIEW_SAVE', review: { id: uid(), date, scores, note: (note || '').trim() } }),
      deleteBalanceReview: (id) => dispatch({ type: 'BAL_REVIEW_DELETE', id }),
      saveGymRoutine: (routine) => dispatch({ type: 'GYM_ROUTINE_SAVE', routine: { ...routine, id: routine.id || uid() } }),
      deleteGymRoutine: (id) => dispatch({ type: 'GYM_ROUTINE_DELETE', id }),
      startWorkout: (id) => dispatch({ type: 'GYM_START', id }),
      setGymActive: (active) => dispatch({ type: 'GYM_ACTIVE', active }),
      cancelWorkout: () => dispatch({ type: 'GYM_ACTIVE', active: null }),
      finishWorkout: () => dispatch({ type: 'GYM_FINISH' }),
      saveGymSession: (session) => dispatch({ type: 'GYM_SESSION_SAVE', session }),
      deleteGymSession: (id) => dispatch({ type: 'GYM_SESSION_DELETE', id }),
      addNote: (text) => text.trim() && dispatch({ type: 'NOTE_ADD', text: text.trim() }),
      deleteNote: (id) => dispatch({ type: 'NOTE_DELETE', id }),
      clearNotes: () => dispatch({ type: 'NOTES_CLEAR' }),
      saveItem: (list, item) => dispatch({ type: 'LIST_SAVE', list, item: { id: uid(), ...item } }),
      syncRecurring: () => dispatch({ type: 'RECURRING_SYNC', today: localDateStamp() }),
      deleteBook: (id) => dispatch({ type: 'BOOK_DELETE', id }),
      deleteItem: (list, id) => dispatch({ type: 'LIST_DELETE', list, id }),
      saveDayReview: (review) => dispatch({ type: 'DAY_REVIEW', ...review }),
      reorderSubjects: (ids) => dispatch({ type: 'REORDER', list: 'subjects', ids }),
      reorderHabits: (ids) => dispatch({ type: 'REORDER', list: 'habits', ids }),
      saveSubject: (subject) => dispatch({ type: 'SUBJECT_SAVE', subject: { ...subject, id: subject.id || uid() } }),
      deleteSubject: (id) => dispatch({ type: 'SUBJECT_DELETE', id }),
      saveExam: (exam) => dispatch({ type: 'EXAM_SAVE', exam: { ...exam, id: exam.id || uid() } }),
      deleteExam: (id) => dispatch({ type: 'EXAM_DELETE', id }),
      saveLab: (lab) => dispatch({ type: 'LAB_SAVE', lab: { ...lab, id: lab.id || uid() } }),
      deleteLab: (id) => dispatch({ type: 'LAB_DELETE', id }),
      saveAssignment: (assignment) =>
        dispatch({ type: 'ASSIGN_SAVE', assignment: { ...assignment, id: assignment.id || uid() } }),
      deleteAssignment: (id) => dispatch({ type: 'ASSIGN_DELETE', id }),
      deliverAssignment: (id) => dispatch({ type: 'ASSIGN_DELIVER', id }),
      undeliverAssignment: (id) => dispatch({ type: 'ASSIGN_UNDELIVER', id }),
      failAssignment: (id, reason) => dispatch({ type: 'ASSIGN_FAIL', id, reason }),
      addTopics: (subjectId, names) =>
        dispatch({
          type: 'TOPIC_ADD',
          topics: names.map((name) => ({ id: uid(), subjectId, name, level: 0 })),
        }),
      setTopic: (id, patch) => dispatch({ type: 'TOPIC_SAVE', id, patch }),
      deleteTopic: (id) => dispatch({ type: 'TOPIC_DELETE', id }),
      saveHabit: (habit) =>
        dispatch({
          type: 'HABIT_SAVE',
          habit: { ...habit, id: habit.id || uid(), createdAt: habit.createdAt || new Date().toISOString() },
        }),
      deleteHabit: (id) => dispatch({ type: 'HABIT_DELETE', id }),
      toggleHabit: (habitId, date) => dispatch({ type: 'HABIT_TOGGLE', habitId, date }),
      setSettings: (patch) => dispatch({ type: 'SETTINGS', patch }),
      replaceAll: (next) => dispatch({ type: 'REPLACE', state: next }),
      reset: () => dispatch({ type: 'RESET' }),
      loadDemo: () => dispatch({ type: 'DEMO' }),
    }),
    [],
  );

  const value = useMemo(
    () => ({ state, categories: state.categories, moodLog: state.moodLog, gymRoutines: state.gymRoutines, gymSessions: state.gymSessions, gymActive: state.gymActive, notes: state.notes, transactions: state.transactions, readingLog: state.readingLog, budgetRecurring: state.budgetRecurring, englishSessions: state.englishSessions, englishTasks: state.englishTasks, writings: state.writings, books: state.books, balanceAreas: state.balanceAreas, balanceLog: state.balanceLog, subjects: state.subjects, exams: state.exams, assignments: state.assignments, labs: state.labs, topics: state.topics, habits: state.habits, habitLog: state.habitLog, tasks: state.tasks, log: state.log, fixed: state.fixed, fixedLog: state.fixedLog, settings: state.settings, actions }),
    [state, actions],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore debe usarse dentro de <StoreProvider>');
  return v;
};
