import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { uid } from '../services/storage.js';
import { ConfirmButton, Modal, inputCls } from './ui.jsx';

// Crear / editar una plantilla de entreno: nombre + ejercicios (series objetivo y nota opcional)
export default function RoutineEditor({ routine, onClose }) {
  const { actions } = useStore();
  const [name, setName] = useState(routine?.name || '');
  const [exercises, setExercises] = useState(routine?.exercises?.map((e) => ({ ...e })) || []);
  const patch = (i, p) => setExercises((l) => l.map((e, j) => (j === i ? { ...e, ...p } : e)));
  const move = (i, d) =>
    setExercises((l) => {
      const n = [...l];
      const j = i + d;
      if (j < 0 || j >= n.length) return l;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const valid = name.trim() && exercises.some((e) => e.name.trim());
  const save = () => {
    actions.saveGymRoutine({
      id: routine?.id,
      name: name.trim(),
      exercises: exercises
        .filter((e) => e.name.trim())
        .map((e) => ({ id: e.id, name: e.name.trim(), sets: Math.max(1, Math.min(20, Number(e.sets) || 3)), note: (e.note || '').trim() })),
    });
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={routine ? 'Editar rutina' : 'Nueva rutina'} wide>
      <div className="space-y-3">
        <input className={inputCls} value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="Nombre (p. ej. Pierna, Empuje, Tirón)" />

        {exercises.map((e, i) => (
          <div key={e.id} className="rounded-xl border border-line bg-raised/40 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <input className={inputCls} value={e.name} maxLength={40} onChange={(ev) => patch(i, { name: ev.target.value })} placeholder="Ejercicio" />
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="20"
                className={`${inputCls} !w-16 text-center shrink-0`}
                value={e.sets}
                onChange={(ev) => patch(i, { sets: ev.target.value })}
                aria-label="Series objetivo"
                title="Series objetivo"
              />
            </div>
            <input className={inputCls} value={e.note || ''} maxLength={80} onChange={(ev) => patch(i, { note: ev.target.value })} placeholder="Nota opcional (p. ej. asiento en 4)" />
            <div className="flex items-center justify-end gap-1">
              <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir" className="p-1.5 rounded-lg text-muted disabled:opacity-30">
                <ArrowUp size={16} />
              </button>
              <button onClick={() => move(i, 1)} disabled={i === exercises.length - 1} aria-label="Bajar" className="p-1.5 rounded-lg text-muted disabled:opacity-30">
                <ArrowDown size={16} />
              </button>
              <button onClick={() => setExercises((l) => l.filter((_, j) => j !== i))} aria-label="Quitar ejercicio" className="p-1.5 rounded-lg text-muted hover:text-red-500">
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}

        <button
          onClick={() => setExercises((l) => [...l, { id: uid(), name: '', sets: 3, note: '' }])}
          className="w-full rounded-xl border border-dashed border-line py-2.5 text-sm text-muted inline-flex items-center justify-center gap-1.5"
        >
          <Plus size={15} /> Ejercicio
        </button>

        <div className="flex items-center justify-between gap-2 pt-1">
          {routine ? (
            <ConfirmButton
              onConfirm={() => {
                actions.deleteGymRoutine(routine.id);
                onClose();
              }}
              icon={<Trash2 size={15} />}
              confirmLabel="¿Borrar?"
            >
              Borrar
            </ConfirmButton>
          ) : (
            <span />
          )}
          <button onClick={save} disabled={!valid} className="rounded-xl bg-red-600 text-white font-medium px-5 py-2.5 disabled:opacity-40">
            Guardar
          </button>
        </div>
      </div>
    </Modal>
  );
}
