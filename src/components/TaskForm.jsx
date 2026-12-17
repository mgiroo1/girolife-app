import { DURATIONS, PRIORITIES } from '../lib/constants.js';
import { addDays, localDateStamp, startOfDay, toLocalInput } from '../lib/dates.js';
import { Chip, Field, inputCls } from './ui.jsx';
import { CategoryPicker } from './CategoryUI.jsx';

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
    set({ start: toLocalInput(d.toISOString()), due: '' });
  };
  const dueIn = (n) => set({ due: localDateStamp(addDays(startOfDay(new Date()), n)), start: '' });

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

      <Field label="Fecha y hora">
        <input
          type="datetime-local"
          value={draft.start}
          onChange={(e) => set({ start: e.target.value, due: e.target.value ? '' : draft.due })}
          className={inputCls}
        />
        <div className="flex flex-wrap gap-2 mt-2">
          <Chip onClick={() => quick('hour')}>En 1 h</Chip>
          <Chip onClick={() => quick('tonight')}>Esta noche</Chip>
          <Chip onClick={() => quick('tomorrow')}>Mañana 9:00</Chip>
          <Chip active={!draft.start && !draft.due} onClick={() => set({ start: '', due: '' })}>
            Sin hora
          </Chip>
        </div>
      </Field>

      <Field label="O solo un día límite (sin hora)">
        <input
          type="date"
          value={draft.due || ''}
          onChange={(e) => set({ due: e.target.value, start: e.target.value ? '' : draft.start })}
          className={inputCls}
        />
        <div className="flex flex-wrap gap-2 mt-2">
          <Chip onClick={() => dueIn(0)}>Hoy</Chip>
          <Chip onClick={() => dueIn(1)}>Mañana</Chip>
          <Chip onClick={() => dueIn(7)}>En una semana</Chip>
          {draft.due && <Chip onClick={() => set({ due: '' })}>Quitar</Chip>}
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
