import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { blankSets, cleanSets, lastSets } from '../lib/gym.js';
import { ConfirmButton, Modal, inputCls } from './ui.jsx';
import SetsEditor from './SetsEditor.jsx';

const toDraft = (e) => ({
  id: Math.random().toString(36).slice(2),
  name: e.name,
  note: e.note || '',
  sets: e.sets.map((s) => ({ kg: s.kg ?? '', reps: s.reps ?? '', done: false })),
});

// Editar un entreno pasado (fecha, nombre, ejercicios y series) o borrarlo
export default function SessionEditor({ session, onClose }) {
  const { gymSessions, actions } = useStore();
  const [date, setDate] = useState(session.date);
  const [title, setTitle] = useState(session.routineName);
  const [exercises, setExercises] = useState(() => session.exercises.map(toDraft));
  const [newEx, setNewEx] = useState('');
  const prevs = useMemo(
    () => exercises.map((e) => lastSets(gymSessions, e.name, { before: date, excludeId: session.id })),
    [exercises, gymSessions, date, session.id],
  );
  const patch = (i, ex) => setExercises((l) => l.map((e, j) => (j === i ? ex : e)));
  const addEx = () => {
    if (!newEx.trim()) return;
    setExercises((l) => [...l, { id: Math.random().toString(36).slice(2), name: newEx.trim(), note: '', sets: blankSets(3) }]);
    setNewEx('');
  };
  const save = () => {
    const cleaned = exercises
      .map((e) => ({ name: e.name, note: e.note, sets: cleanSets(e.sets) }))
      .filter((e) => e.sets.length);
    actions.saveGymSession({ ...session, date, routineName: title.trim() || 'Entreno', exercises: cleaned });
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="Editar entreno" wide>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <input className={inputCls} value={title} maxLength={30} onChange={(e) => setTitle(e.target.value)} aria-label="Nombre" />
          <input type="date" className={inputCls} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Fecha" />
        </div>
        {exercises.map((e, i) => (
          <SetsEditor
            key={e.id}
            exercise={e}
            prev={prevs[i]}
            onChange={(ex) => patch(i, ex)}
            onRemove={() => setExercises((l) => l.filter((_, j) => j !== i))}
          />
        ))}
        <div className="flex gap-2">
          <input
            className={inputCls}
            value={newEx}
            onChange={(e) => setNewEx(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addEx()}
            placeholder="Añadir ejercicio"
          />
          <button onClick={addEx} aria-label="Añadir ejercicio" className="shrink-0 rounded-xl bg-red-600 text-white p-2.5">
            <Plus size={18} />
          </button>
        </div>
        <div className="flex items-center justify-between gap-2 pt-1">
          <ConfirmButton
            onConfirm={() => {
              actions.deleteGymSession(session.id);
              onClose();
            }}
            icon={<Trash2 size={15} />}
            confirmLabel="¿Borrar entreno?"
          >
            Borrar
          </ConfirmButton>
          <button onClick={save} className="rounded-xl bg-red-600 text-white font-medium px-5 py-2.5">
            Guardar cambios
          </button>
        </div>
      </div>
    </Modal>
  );
}
