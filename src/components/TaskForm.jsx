import { DURATIONS, PRIORITIES } from '../lib/constants.js';
import { Chip, Field, inputCls } from './ui.jsx';
import { CategoryPicker } from './CategoryUI.jsx';

// Formulario controlado (draft). Lo usan el Inbox (clasificar) y el editor del calendario.
export default function TaskForm({ draft, onChange, showTitle = false }) {
  const set = (patch) => onChange({ ...draft, ...patch });

  // Fecha de calendario + hora opcional. Solo fecha → día límite (draft.due); fecha y hora → draft.start.
  const date = draft.start ? draft.start.slice(0, 10) : draft.due || '';
  const time = draft.start ? draft.start.slice(11, 16) : '';
  const setWhen = (d, tm) => {
    if (!d) return set({ start: '', due: '' });
    if (tm) return set({ start: `${d}T${tm}`, due: '' });
    set({ start: '', due: d });
  };

  return (
    <div className="space-y-4">
      {showTitle && (
        <Field label="Tarea">
          <input
            value={draft.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="¿Qué hay que hacer?"
            className={inputCls}
          />
        </Field>
      )}

      <Field label="Categoría">
        <CategoryPicker
          category={draft.category}
          subcategory={draft.subcategory}
          onChange={(v) => set(v)}
        />
      </Field>

      <Field label="Fecha">
        <div className="flex gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setWhen(e.target.value, time)}
            className={inputCls}
          />
          <input
            type="time"
            value={time}
            disabled={!date}
            onChange={(e) => setWhen(date, e.target.value)}
            aria-label="Hora (opcional)"
            className={`${inputCls} max-w-[8.5rem] disabled:opacity-40`}
          />
        </div>
        <p className="text-xs text-muted mt-1.5">La hora es opcional: sin hora queda como día límite.</p>
        {date && (
          <div className="flex flex-wrap gap-2 mt-2">
            <Chip onClick={() => setWhen('', '')}>Quitar fecha</Chip>
          </div>
        )}
      </Field>

      <Field label="Duración estimada">
        <div className="flex flex-wrap gap-2">
          {DURATIONS.map((d) => (
            <Chip
              key={d.v}
              active={draft.duration === d.v}
              onClick={() => set({ duration: draft.duration === d.v ? null : d.v })}
            >
              {d.l}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label="Prioridad">
        <div className="flex gap-2">
          {PRIORITIES.map((p) => (
            <Chip key={p.v} active={draft.priority === p.v} onClick={() => set({ priority: p.v })}>
              {p.l}
            </Chip>
          ))}
        </div>
      </Field>
    </div>
  );
}
