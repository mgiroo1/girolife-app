import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { CATEGORIES, CATEGORY_KEYS } from '../lib/constants.js';
import { WEEKDAY_LABELS, dayIndex, hhmmToMin, minToHHMM } from '../lib/fixed.js';
import { Chip, ConfirmButton, Field, Modal, Segmented, Switch, inputCls } from './ui.jsx';

// Crear / editar un bloque fijo semanal (clases, entrenos…): días, hora de inicio/fin y categoría.
export default function FixedEditor({ fixed, initialStart, onClose, onSwitchKind }) {
  const { actions } = useStore();
  const [d, setD] = useState(() => {
    if (fixed) {
      return {
        title: fixed.title,
        category: fixed.category,
        days: fixed.days,
        start: minToHHMM(fixed.startMin),
        end: minToHHMM(fixed.endMin),
        track: !!fixed.track,
      };
    }
    const s = initialStart ? new Date(initialStart) : new Date();
    const sm = Math.min(s.getHours() * 60 + (s.getMinutes() >= 30 ? 30 : 0), 22 * 60);
    return { title: '', category: 'uni', days: [dayIndex(s)], start: minToHHMM(sm), end: minToHHMM(sm + 60), track: false };
  });
  const set = (patch) => setD((x) => ({ ...x, ...patch }));

  const startMin = d.start ? hhmmToMin(d.start) : 0;
  const endMin = d.end ? hhmmToMin(d.end) : 0;
  const valid = d.title.trim() && d.category && d.days.length > 0 && d.start && d.end && endMin > startMin;

  const toggleDay = (i) => set({ days: d.days.includes(i) ? d.days.filter((x) => x !== i) : [...d.days, i] });

  const save = () => {
    if (!valid) return;
    actions.saveFixed({
      id: fixed?.id,
      title: d.title.trim(),
      category: d.category,
      days: [...d.days].sort((a, b) => a - b),
      startMin,
      endMin,
      track: d.track,
    });
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={fixed ? 'Editar bloque fijo' : 'Nuevo bloque'}>
      {onSwitchKind && (
        <div className="mb-4">
          <Segmented
            value="fixed"
            onChange={onSwitchKind}
            options={[
              { v: 'task', l: 'Tarea' },
              { v: 'fixed', l: 'Fijo semanal' },
            ]}
          />
        </div>
      )}

      <div className="space-y-4">
        <Field label="Nombre">
          <input
            value={d.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="Clase de Álgebra, Entreno…"
            className={inputCls}
          />
        </Field>

        <Field label="Categoría">
          <div className="flex flex-wrap gap-2">
            {CATEGORY_KEYS.map((k) => (
              <Chip
                key={k}
                active={d.category === k}
                activeClass={CATEGORIES[k].chip}
                onClick={() => set({ category: k })}
              >
                {CATEGORIES[k].label}
              </Chip>
            ))}
          </div>
        </Field>

        <Field label="Se repite los días">
          <div className="flex gap-1.5">
            {WEEKDAY_LABELS.map((l, i) => (
              <button
                key={l}
                type="button"
                onClick={() => toggleDay(i)}
                className={`h-10 flex-1 rounded-xl border text-sm font-medium transition-colors ${
                  d.days.includes(i) ? 'bg-red-600 border-red-600 text-white' : 'bg-raised border-line text-muted'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Empieza">
            <input type="time" value={d.start} onChange={(e) => set({ start: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Termina">
            <input type="time" value={d.end} onChange={(e) => set({ end: e.target.value })} className={inputCls} />
          </Field>
        </div>

        <Switch
          checked={d.track}
          onChange={(v) => set({ track: v })}
          label="Requiere confirmación (Modo Dictador)"
          desc="Al terminar, el Dictador te preguntará si fuiste. Cuenta para tu disciplina."
        />
      </div>

      <div className="flex items-center gap-2 mt-6">
        <button
          onClick={save}
          disabled={!valid}
          className="flex-1 rounded-xl bg-red-600 text-white font-medium py-2.5 disabled:opacity-40"
        >
          Guardar
        </button>
        {fixed && (
          <ConfirmButton
            icon={<Trash2 size={16} />}
            onConfirm={() => {
              actions.deleteFixed(fixed.id);
              onClose();
            }}
          >
            Borrar
          </ConfirmButton>
        )}
      </div>
      {!valid && (
        <p className="text-xs text-muted mt-3">Necesita nombre, al menos un día y que termine después de empezar.</p>
      )}
      <p className="text-xs text-muted mt-2">
        Se repite cada semana. Sin confirmación es solo informativo y no cuenta para las estadísticas.
      </p>
    </Modal>
  );
}
