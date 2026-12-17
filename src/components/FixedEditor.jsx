import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { WEEKDAY_LABELS, blockKind, dayIndex, hhmmToMin, minToHHMM, stampToDate } from '../lib/fixed.js';
import { addDays, fmtDay, localDateStamp } from '../lib/dates.js';
import { CategoryPicker } from './CategoryUI.jsx';
import { ConfirmButton, Field, Modal, Segmented, Switch, inputCls } from './ui.jsx';

// Crear / editar un bloque de la Agenda: recurrente (días de la semana) o puntual (una fecha concreta).
export default function FixedEditor({ fixed, initialStart, initialKind = 'weekly', onClose, onSwitchKind }) {
  const { actions, categories } = useStore();
  const cancelledDays = fixed && fixed.overrides
    ? Object.entries(fixed.overrides).filter(([, o]) => o.cancelled).map(([k]) => k).sort()
    : [];
  const [d, setD] = useState(() => {
    if (fixed) {
      return {
        title: fixed.title,
        kind: blockKind(fixed),
        date: fixed.date || '',
        category: fixed.category,
        subcategory: fixed.subcategory || null,
        days: fixed.days,
        start: minToHHMM(fixed.startMin),
        end: minToHHMM(fixed.endMin),
        track: !!fixed.track,
        hasEnd: !!fixed.until,
        until: fixed.until || localDateStamp(addDays(new Date(), 90)),
      };
    }
    const s = initialStart ? new Date(initialStart) : new Date();
    const sm = Math.min(s.getHours() * 60 + (s.getMinutes() >= 30 ? 30 : 0), 22 * 60);
    return { title: '', kind: initialKind, date: localDateStamp(s), category: categories[0]?.id ?? null, subcategory: null, days: [dayIndex(s)], start: minToHHMM(sm), end: minToHHMM(sm + 60), track: false, hasEnd: false, until: localDateStamp(addDays(s, 90)) };
  });
  const set = (patch) => setD((x) => ({ ...x, ...patch }));

  const startMin = d.start ? hhmmToMin(d.start) : 0;
  const endMin = d.end ? hhmmToMin(d.end) : 0;
  const valid = d.title.trim() && (d.kind === 'once' ? !!d.date : d.days.length > 0) && d.start && d.end && endMin > startMin && (d.kind === 'once' || !d.hasEnd || !!d.until);

  const toggleDay = (i) => set({ days: d.days.includes(i) ? d.days.filter((x) => x !== i) : [...d.days, i] });

  const save = () => {
    if (!valid) return;
    actions.saveFixed({
      id: fixed?.id,
      kind: d.kind,
      date: d.kind === 'once' ? d.date : null,
      title: d.title.trim(),
      category: d.category,
      subcategory: d.category ? d.subcategory : null,
      days: d.kind === 'once' ? [] : [...d.days].sort((a, b) => a - b),
      startMin,
      endMin,
      track: d.track,
      until: d.kind === 'weekly' && d.hasEnd && d.until ? d.until : null,
    });
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={fixed ? (d.kind === 'once' ? 'Editar bloque puntual' : 'Editar serie') : 'Nuevo bloque'}>
      {onSwitchKind && (
        <div className="mb-4">
          <Segmented
            value={d.kind}
            onChange={(v) => (v === 'task' ? onSwitchKind('task') : set({ kind: v }))}
            options={[
              { v: 'task', l: 'Tarea' },
              { v: 'weekly', l: 'Recurrente' },
              { v: 'once', l: 'Puntual' },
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
          <CategoryPicker category={d.category} subcategory={d.subcategory} onChange={(v) => set(v)} />
        </Field>

        {d.kind === 'once' ? (
          <Field label="Fecha">
            <input type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} className={inputCls} />
          </Field>
        ) : (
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
        )}

        {d.kind === 'weekly' && (
          <div className="space-y-2">
            <Switch
              checked={d.hasEnd}
              onChange={(v) => set({ hasEnd: v })}
              label="Termina en una fecha"
              desc="Después de ese día el bloque deja de repetirse (p. ej. fin del cuatrimestre)."
            />
            {d.hasEnd && (
              <Field label="Último día">
                <input type="date" value={d.until} onChange={(e) => set({ until: e.target.value })} className={inputCls} />
              </Field>
            )}
          </div>
        )}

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

        {cancelledDays.length > 0 && (
          <Field label="Días cancelados">
            <div className="flex flex-wrap gap-2">
              {cancelledDays.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => actions.overrideFixed(fixed.id, k, null)}
                  className="rounded-full border border-line bg-raised px-3 py-1 text-xs text-muted"
                  title="Restaurar este día"
                >
                  {fmtDay(stampToDate(k), { weekday: 'short', day: 'numeric', month: 'short' })} · restaurar
                </button>
              ))}
            </div>
          </Field>
        )}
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
        <p className="text-xs text-muted mt-3">Necesita nombre, {d.kind === 'once' ? 'una fecha' : 'al menos un día'} y que termine después de empezar.</p>
      )}
      <p className="text-xs text-muted mt-2">
        {d.kind === 'once' ? 'Solo aparece ese día.' : 'Se repite cada semana.'} Sin confirmación es solo informativo y no cuenta para las estadísticas.
      </p>
    </Modal>
  );
}
