// Estado global + acciones. Persiste a través de services/storage.js.
import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import { emptyState, loadState, saveState, uid } from '../services/storage.js';
import { addDays, startOfDay, withDay } from '../lib/dates.js';
import { seedData } from '../lib/seed.js';

const Ctx = createContext(null);

const newTask = (title) => ({
  id: uid(),
  title,
  category: null,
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
  if (t.category && t.start) return { ...t, status: 'planned' };
  if (t.category) return { ...t, status: 'todo' };
  return { ...t, status: 'inbox' };
};

const tomorrowSameTime = (start) =>
  withDay(start || new Date().toISOString(), addDays(startOfDay(new Date()), 1));

const logEntry = (t, type, extra = {}) => ({
  id: uid(),
  taskId: t.id,
  title: t.title,
  category: t.category,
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

    case 'UPDATE':
      return {
        ...s,
        tasks: s.tasks.map((t) => {
          if (t.id !== a.id) return t;
          const next = { ...t, ...a.patch };
          if (a.patch.status === 'planned') next.completedAt = null; // reabrir
          return normalizeTask(next);
        }),
      };

    case 'DELETE':
      return { ...s, tasks: s.tasks.filter((t) => t.id !== a.id) };

    case 'COMPLETE': {
      const t = s.tasks.find((x) => x.id === a.id);
      if (!t || t.status === 'done') return s;
      const entry = logEntry(t, 'done', { firstTry: (t.postponedCount || 0) === 0 });
      return {
        ...s,
        tasks: s.tasks.map((x) => (x.id === t.id ? { ...x, status: 'done', completedAt: entry.at } : x)),
        log: [...s.log, entry],
      };
    }

    // "No" en el check-in: motivo + (mover a mañana | borrar)
    case 'FAIL': {
      const t = s.tasks.find((x) => x.id === a.id);
      if (!t) return s;
      const entry = logEntry(t, 'failed', { reason: a.reason });
      if (a.action === 'delete') {
        return { ...s, tasks: s.tasks.filter((x) => x.id !== t.id), log: [...s.log, entry] };
      }
      return {
        ...s,
        tasks: s.tasks.map((x) =>
          x.id === t.id
            ? { ...x, start: tomorrowSameTime(x.start), postponedCount: (x.postponedCount || 0) + 1 }
            : x,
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
      const f = a.fixed;
      const exists = s.fixed.some((x) => x.id === f.id);
      return { ...s, fixed: exists ? s.fixed.map((x) => (x.id === f.id ? f : x)) : [...s.fixed, f] };
    }
    case 'FIXED_DELETE':
      return { ...s, fixed: s.fixed.filter((x) => x.id !== a.id) };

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

  const actions = useMemo(
    () => ({
      addInbox: (title) => dispatch({ type: 'ADD_INBOX', title }),
      createTask: (task) => dispatch({ type: 'CREATE', task }),
      updateTask: (id, patch) => dispatch({ type: 'UPDATE', id, patch }),
      deleteTask: (id) => dispatch({ type: 'DELETE', id }),
      completeTask: (id) => dispatch({ type: 'COMPLETE', id }),
      failTask: (id, reason, action) => dispatch({ type: 'FAIL', id, reason, action }),
      rescheduleTask: (id) => dispatch({ type: 'RESCHEDULE', id }),
      saveFixed: (fixed) => dispatch({ type: 'FIXED_SAVE', fixed: { ...fixed, id: fixed.id || uid() } }),
      deleteFixed: (id) => dispatch({ type: 'FIXED_DELETE', id }),
      setSettings: (patch) => dispatch({ type: 'SETTINGS', patch }),
      replaceAll: (next) => dispatch({ type: 'REPLACE', state: next }),
      reset: () => dispatch({ type: 'RESET' }),
      loadDemo: () => dispatch({ type: 'DEMO' }),
    }),
    [],
  );

  const value = useMemo(
    () => ({ state, tasks: state.tasks, log: state.log, fixed: state.fixed, settings: state.settings, actions }),
    [state, actions],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore debe usarse dentro de <StoreProvider>');
  return v;
};
