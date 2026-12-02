import { CATEGORIES, CATEGORY_KEYS, DURATIONS, PRIORITIES } from '../lib/constants.js';
import { toLocalInput } from '../lib/dates.js';
import { Chip, Field, inputCls } from './ui.jsx';

// Formulario controlado (draft). Lo usan el Inbox (clasificar) y el editor del calendario.
export default function TaskForm({ draft, onChange, showTitle = false }) {
  const set = (patch) => onChange({ ...draft, ...patch });

  const quick = (kind) => {
    const d = new Date();
    if (kind === 'hour') d.setHours(d.getHours() + 1, 0, 0, 0);
    if (kind === 'tonight') {
      d.setHours(21, 0, 0, 0);
      if (d < new Date()) d.setDate(d.getDate() + 1);
    }
    if (kind === 'tomorrow') {
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
    }
    set({ start: toLocalInput(d.toISOString()) });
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
        <div className="flex flex-wrap gap-2">
          {CATEGORY_KEYS.map((k) => (
            <Chip
              key={k}
              active={draft.category === k}
              activeClass={CATEGORIES[k].chip}
              onClick={() => set({ category: draft.category === k ? null : k })}
            >
              {CATEGORIES[k].label}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label="Fecha y hora">
        <input
          type="datetime-local"
          value={draft.start}
          onChange={(e) => set({ start: e.target.value })}
          className={inputCls}
        />
        <div className="flex flex-wrap gap-2 mt-2">
          <Chip onClick={() => quick('hour')}>En 1 h</Chip>
          <Chip onClick={() => quick('tonight')}>Esta noche</Chip>
          <Chip onClick={() => quick('tomorrow')}>Mañana 9:00</Chip>
          <Chip active={!draft.start} onClick={() => set({ start: '' })}>
            Sin hora
          </Chip>
        </div>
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
