import { useState } from 'react';
import { Check, ChevronRight, Inbox, Plus, X } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { DURATIONS, PRIORITIES } from '../lib/constants.js';
import { isSameDay } from '../lib/dates.js';
import { dueLabel, isStale, todoTasks } from '../lib/selectors.js';
import { closestFirst, passesFilter } from '../lib/taskFilter.js';
import TaskEditor from '../components/TaskEditor.jsx';
import { Card } from '../components/ui.jsx';
import { CatTag, CategoryFilter, isHidden } from '../components/CategoryUI.jsx';
import { resolveCat } from '../lib/categories.js';
import InboxPage from './InboxPage.jsx';

// Lista general de tareas SIN hora (p. ej. "Ordenar ropa") + acceso al Inbox.
// filter: filtro temporal (solo en Tareas de escritorio) · preset: { catId, subId } viene de «+N más → ver en Lista»
export default function TasksPage({ embedded = false, filter = null, preset = null, onClearPreset = null }) {
  const { tasks, categories, actions } = useStore();
  const now = useNow(60000);
  const [view, setView] = useState('list');
  const [hidden, setHidden] = useState([]);
  const [editor, setEditor] = useState(null); // { task, key }

  if (view === 'inbox') return <InboxPage onBack={() => setView('list')} />;

  const inbox = tasks.filter((t) => t.status === 'inbox');
  const stale = inbox.filter((t) => isStale(t, now)).length;
  const base = filter
    ? tasks.filter((t) => (t.status === 'todo' || t.status === 'planned') && t.category && passesFilter(t, filter, now)).sort(closestFirst)
    : todoTasks(tasks);
  const todos = base
    .filter((t) => !isHidden(hidden, t))
    .filter((t) => !preset || (t.category === preset.catId && (!preset.subId || t.subcategory === preset.subId)));
  const presetCat = preset ? categories.find((c) => c.id === preset.catId) : null;
  const presetLabel = presetCat ? [presetCat.label, presetCat.subs?.find((x) => x.id === preset.subId)?.label].filter(Boolean).join(' › ') : '';
  const doneToday = tasks.filter(
    (t) => t.status === 'done' && !t.start && t.completedAt && isSameDay(new Date(t.completedAt), now),
  );

  return (
    <div className={embedded ? 'space-y-4' : 'p-4 md:p-6 max-w-3xl xl:max-w-6xl mx-auto space-y-4'}>
      {!embedded && (
        <>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Tareas</h1>
        <button
          onClick={() => setEditor({ task: null, key: Date.now() })}
          className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-white px-3 py-1.5 text-sm"
        >
          <Plus size={15} /> Nueva tarea
        </button>
      </div>

      {/* Inbox como botón */}
      <button
        onClick={() => setView('inbox')}
        className={`w-full flex items-center gap-3 rounded-2xl border p-3 bg-surface text-left ${
          stale ? 'border-red-500' : 'border-line'
        }`}
      >
        <span className="h-10 w-10 rounded-xl bg-raised flex items-center justify-center shrink-0">
          <Inbox size={20} className={inbox.length ? 'text-red-500' : 'text-muted'} />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-medium">Inbox</span>
          <span className="block text-xs text-muted">
            {inbox.length
              ? stale
                ? `${inbox.length} sin clasificar · ${stale} con +24 h`
                : `${inbox.length} sin clasificar`
              : 'Todo clasificado'}
          </span>
        </span>
        {inbox.length > 0 && (
          <span
            className={`min-w-[24px] h-6 px-2 rounded-full bg-red-600 text-white text-xs font-bold flex items-center justify-center ${
              stale ? 'animate-pulse' : ''
            }`}
          >
            {inbox.length}
          </span>
        )}
        <ChevronRight size={18} className="text-muted shrink-0" />
      </button>

        </>
      )}

      {preset && presetLabel && (
        <button onClick={onClearPreset} className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/50 bg-red-600/10 px-2.5 py-1 text-xs text-ink">
          {presetLabel} <X size={12} />
        </button>
      )}
      <CategoryFilter hidden={hidden} setHidden={setHidden} />

      {todos.length ? (
        <Card className="!p-0">
          <ul className="divide-y divide-line">
            {todos.map((t) => {
              const cat = resolveCat(categories, t.category, t.subcategory);
              const dur = DURATIONS.find((d) => d.v === t.duration);
              const prio = PRIORITIES.find((p) => p.v === t.priority);
              return (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <button
                    onClick={() => actions.completeTask(t.id)}
                    aria-label="Marcar hecha"
                    className="h-6 w-6 shrink-0 rounded-full border border-line hover:border-emerald-500 flex items-center justify-center"
                  />
                  <button onClick={() => setEditor({ task: t, key: t.id })} className="flex-1 min-w-0 text-left">
                    <div className="text-sm break-words">{t.title}</div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-muted">
                      <CatTag cat={cat} />
                      {dur && <span>{dur.l}</span>}
                      {t.due && (
                        <span className={dueLabel(t.due, now).urgent ? 'text-red-500 font-medium' : ''}>{dueLabel(t.due, now).text}</span>
                      )}
                      {t.priority === 1 && <span className="text-red-500">{prio.l}</span>}
                      {t.postponedCount > 0 && <span>↻ {t.postponedCount}</span>}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : (
        <div className="flex flex-col items-center text-center py-12 gap-3">
          <p className="font-medium">{filter ? 'Ninguna tarea con este filtro.' : 'Sin tareas pendientes.'}</p>
          <p className="text-sm text-muted">Añade una con «Nueva tarea» o clasifica algo del Inbox.</p>
        </div>
      )}

      {doneToday.length > 0 && (
        <div>
          <h2 className="text-[11px] uppercase tracking-wider text-muted mb-2">Hechas hoy ({doneToday.length})</h2>
          <ul className="space-y-1">
            {doneToday.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-1 py-1.5">
                <button
                  onClick={() => actions.updateTask(t.id, { status: 'planned' })}
                  aria-label="Reabrir"
                  className="h-6 w-6 shrink-0 rounded-full bg-emerald-600 text-white flex items-center justify-center"
                >
                  <Check size={14} />
                </button>
                <span className="text-sm text-muted line-through truncate">{t.title}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {editor && <TaskEditor key={editor.key} task={editor.task} initialStart={null} onClose={() => setEditor(null)} />}
    </div>
  );
}
