import { useState } from 'react';
import { AlertTriangle, ChevronLeft, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { DURATIONS } from '../lib/constants.js';
import { ageLabel } from '../lib/dates.js';
import { draftFromTask, patchFromDraft } from '../lib/draft.js';
import { inboxTasks, isStale } from '../lib/selectors.js';
import DictatorMascot from '../components/DictatorMascot.jsx';
import TaskForm from '../components/TaskForm.jsx';
import { ConfirmButton } from '../components/ui.jsx';
import { CatTag } from '../components/CategoryUI.jsx';
import { resolveCat } from '../lib/categories.js';

function InboxRow({ task, now }) {
  const { actions, categories } = useStore();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => draftFromTask(task));
  const stale = isStale(task, now);
  const cat = resolveCat(categories, task.category, task.subcategory);
  const dur = DURATIONS.find((d) => d.v === task.duration);

  const save = () => {
    if (!draft.title.trim()) return;
    // Con categoría pasa a la lista de Tareas; con categoría + fecha, al calendario.
    actions.updateTask(task.id, patchFromDraft(draft));
    setOpen(false);
  };

  return (
    <li
      className={`rounded-2xl border p-3 bg-surface ${stale ? 'border-red-500 !bg-red-500/10' : 'border-line'}`}
    >
      {stale && (
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-red-600 text-white text-xs font-semibold px-2.5 py-1 animate-pulse">
          <AlertTriangle size={13} /> +24 h sin clasificar
        </div>
      )}
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="font-medium break-words">{task.title}</p>
          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-muted">
            <span>{ageLabel(now - new Date(task.createdAt))}</span>
            <CatTag cat={cat} />
            {dur && <span className="rounded-full border border-line px-2 py-0.5">{dur.l}</span>}
          </div>
        </div>
        <button
          onClick={() => setOpen((o) => !o)}
          className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm border ${
            open ? 'bg-raised border-line' : 'border-red-500/50 text-red-500'
          }`}
        >
          <SlidersHorizontal size={15} /> Clasificar
        </button>
        <ConfirmButton
          onConfirm={() => actions.deleteTask(task.id)}
          icon={<Trash2 size={15} />}
          confirmLabel="¿Borrar?"
          className="shrink-0"
        >
          <span className="sr-only">Borrar</span>
        </ConfirmButton>
      </div>

      {open && (
        <div className="mt-4 pt-4 border-t border-line">
          <TaskForm draft={draft} onChange={setDraft} showTitle />
          <div className="flex gap-2 mt-4">
            <button onClick={save} className="flex-1 rounded-xl bg-red-600 text-white font-medium py-2.5">
              Guardar
            </button>
            <button
              onClick={() => {
                setDraft(draftFromTask(task));
                setOpen(false);
              }}
              className="rounded-xl border border-line px-4 py-2.5 text-muted"
            >
              Cancelar
            </button>
          </div>
          <p className="text-xs text-muted mt-2">
            Con categoría pasa a la lista de Tareas. Si además le pones fecha y hora, va al calendario.
          </p>
        </div>
      )}
    </li>
  );
}

export default function InboxPage({ onBack }) {
  const { tasks } = useStore();
  const now = useNow(60000);
  const list = inboxTasks(tasks, now);
  const staleCount = list.filter((t) => isStale(t, now)).length;

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-2 mb-1">
        {onBack && (
          <button onClick={onBack} aria-label="Volver a Tareas" className="p-1.5 -ml-1.5 rounded-lg text-muted hover:text-ink">
            <ChevronLeft size={22} />
          </button>
        )}
        <h1 className="text-xl font-semibold">Inbox</h1>
        {list.length > 0 && (
          <span className="min-w-[24px] h-6 px-2 rounded-full bg-red-600 text-white text-xs font-bold flex items-center justify-center">
            {list.length}
          </span>
        )}
      </div>
      <p className="text-sm text-muted mb-4">
        {list.length
          ? staleCount
            ? `${staleCount} llevan más de 24 h sin clasificar. Eso no se hace.`
            : 'Notas sin clasificar. Dales categoría, o bórralas.'
          : 'Todo lo que captures con el botón + aterriza aquí.'}
      </p>

      {list.length ? (
        <ul className="space-y-3">
          {list.map((t) => (
            <InboxRow key={t.id} task={t} now={now} />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center text-center py-16 gap-3">
          <DictatorMascot mood="pleased" size={90} />
          <p className="font-medium">Inbox vacío.</p>
          <p className="text-sm text-muted">Eso me gusta. Que no se acumule.</p>
        </div>
      )}
    </div>
  );
}
