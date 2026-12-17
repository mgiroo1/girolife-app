import { useState } from 'react';
import { Check, RotateCcw, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { draftFromTask, patchFromDraft } from '../lib/draft.js';
import { toLocalInput } from '../lib/dates.js';
import TaskForm from './TaskForm.jsx';
import FixedEditor from './FixedEditor.jsx';
import { ConfirmButton, Modal, Segmented } from './ui.jsx';

// Crear / editar un bloque del calendario. Se monta con `key` para reiniciar el borrador.
export default function TaskEditor({ task, initialStart, onClose }) {
  const { actions, categories } = useStore();
  const [kind, setKind] = useState('task');
  const [draft, setDraft] = useState(() =>
    task
      ? draftFromTask(task)
      : { ...draftFromTask(null), category: (categories.find((c) => c.id === 'personal') || categories[0])?.id ?? null, start: toLocalInput(initialStart) },
  );

  const valid = draft.title.trim() && draft.category;

  const save = () => {
    if (!valid) return;
    const patch = patchFromDraft(draft);
    if (task) actions.updateTask(task.id, patch);
    else actions.createTask(patch);
    onClose();
  };

  if (kind !== 'task') {
    return <FixedEditor fixed={null} initialStart={initialStart} initialKind={kind} onClose={onClose} onSwitchKind={setKind} />;
  }

  return (
    <Modal open onClose={onClose} title={task ? 'Editar bloque' : 'Nuevo bloque'}>
      {!task && initialStart && (
        <div className="mb-4">
          <Segmented
            value="task"
            onChange={setKind}
            options={[
              { v: 'task', l: 'Tarea' },
              { v: 'weekly', l: 'Recurrente' },
              { v: 'once', l: 'Puntual' },
            ]}
          />
        </div>
      )}
      <TaskForm draft={draft} onChange={setDraft} showTitle />

      <div className="flex flex-wrap items-center gap-2 mt-6">
        <button
          onClick={save}
          disabled={!valid}
          className="flex-1 min-w-[120px] rounded-xl bg-red-600 text-white font-medium py-2.5 disabled:opacity-40"
        >
          Guardar
        </button>
        {task && task.status !== 'done' && (
          <button
            onClick={() => {
              actions.completeTask(task.id);
              onClose();
            }}
            className="rounded-xl border border-emerald-500/50 text-emerald-500 px-3 py-2.5 text-sm inline-flex items-center gap-1.5"
          >
            <Check size={16} /> Hecha
          </button>
        )}
        {task && task.status === 'done' && (
          <button
            onClick={() => {
              actions.updateTask(task.id, { status: 'planned' });
              onClose();
            }}
            className="rounded-xl border border-line text-muted px-3 py-2.5 text-sm inline-flex items-center gap-1.5"
          >
            <RotateCcw size={16} /> Reabrir
          </button>
        )}
        {task && (
          <ConfirmButton
            icon={<Trash2 size={16} />}
            onConfirm={() => {
              actions.deleteTask(task.id);
              onClose();
            }}
          >
            Borrar
          </ConfirmButton>
        )}
      </div>
      {!valid && <p className="text-xs text-muted mt-3">Necesita título y categoría.</p>}
      {valid && !draft.start && (
        <p className="text-xs text-muted mt-3">
          {draft.due ? 'Con fecha límite y sin hora: irá a la lista de Tareas y a «Hoy» ese día.' : 'Sin hora: se guardará en la lista de Tareas.'}
        </p>
      )}
    </Modal>
  );
}
