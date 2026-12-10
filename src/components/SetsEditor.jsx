import { Check, Copy, Plus, Trash2 } from 'lucide-react';
import { fmtSet, prevSet } from '../lib/gym.js';

const numCls =
  'w-full min-w-0 rounded-lg bg-raised border border-line px-2 py-2 text-center text-ink placeholder:text-muted focus:outline-none focus:border-red-500';

// Un ejercicio con sus series (Peso kg × Repeticiones). Valores como texto mientras se escribe.
// prev = { date, sets } de la última sesión de ese ejercicio: se muestra bajo cada serie y se copia con un toque.
export default function SetsEditor({ exercise, onChange, prev, showDone = false, onRemove }) {
  const setAt = (i, patch) =>
    onChange({ ...exercise, sets: exercise.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const copy = (i) => {
    const p = prevSet(prev, i);
    if (p) setAt(i, { kg: p.kg ?? '', reps: p.reps ?? '' });
  };
  const copyAll = () =>
    onChange({
      ...exercise,
      sets: exercise.sets.map((s, i) => {
        const p = prevSet(prev, i);
        return p ? { ...s, kg: p.kg ?? '', reps: p.reps ?? '' } : s;
      }),
    });
  const addSet = () => onChange({ ...exercise, sets: [...exercise.sets, { kg: '', reps: '', done: false }] });

  return (
    <div className="rounded-2xl border border-line bg-surface p-3.5 space-y-2.5">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="font-semibold truncate">{exercise.name || 'Ejercicio'}</p>
          {exercise.note && <p className="text-xs text-muted italic">{exercise.note}</p>}
          {prev && <p className="text-[11px] text-muted">Última vez: {prev.date.split('-').reverse().join('/')}</p>}
        </div>
        {prev && (
          <button onClick={copyAll} className="shrink-0 text-xs text-muted hover:text-ink inline-flex items-center gap-1 border border-line rounded-lg px-2 py-1">
            <Copy size={12} /> Copiar todo
          </button>
        )}
        {onRemove && (
          <button onClick={onRemove} aria-label="Quitar ejercicio" className="shrink-0 p-1.5 text-muted hover:text-red-500">
            <Trash2 size={15} />
          </button>
        )}
      </div>

      <div className="grid grid-cols-[1.5rem_1fr_1fr_auto] gap-x-2 gap-y-1 items-center text-[11px] text-muted px-0.5">
        <span>#</span>
        <span className="text-center">Peso (kg)</span>
        <span className="text-center">Reps</span>
        <span className="w-[68px]" />
      </div>

      {exercise.sets.map((s, i) => {
        const p = prevSet(prev, i);
        return (
          <div key={i} className="space-y-1">
            <div className="grid grid-cols-[1.5rem_1fr_1fr_auto] gap-x-2 items-center">
              <span className={`text-sm tabular-nums ${s.done ? 'text-emerald-500' : 'text-muted'}`}>{i + 1}</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                className={numCls}
                value={s.kg}
                onChange={(e) => setAt(i, { kg: e.target.value })}
                aria-label={`Peso serie ${i + 1}`}
              />
              <input
                type="number"
                inputMode="numeric"
                step="any"
                min="0"
                className={numCls}
                value={s.reps}
                onChange={(e) => setAt(i, { reps: e.target.value })}
                aria-label={`Repeticiones serie ${i + 1}`}
              />
              <div className="flex items-center gap-1 w-[68px] justify-end">
                {showDone && (
                  <button
                    onClick={() => setAt(i, { done: !s.done })}
                    aria-label={`Serie ${i + 1} hecha`}
                    className={`h-8 w-8 rounded-lg border flex items-center justify-center ${
                      s.done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-line text-muted'
                    }`}
                  >
                    <Check size={15} />
                  </button>
                )}
                <button
                  onClick={() => onChange({ ...exercise, sets: exercise.sets.filter((_, j) => j !== i) })}
                  aria-label={`Quitar serie ${i + 1}`}
                  className="h-8 w-8 rounded-lg text-muted hover:text-red-500 flex items-center justify-center"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
            {p && (
              <button onClick={() => copy(i)} className="ml-8 text-xs text-muted hover:text-ink inline-flex items-center gap-1">
                <Copy size={11} /> Anterior: {fmtSet(p)}
              </button>
            )}
          </div>
        );
      })}

      <button onClick={addSet} className="text-sm text-red-500 inline-flex items-center gap-1">
        <Plus size={14} /> Serie
      </button>
    </div>
  );
}
