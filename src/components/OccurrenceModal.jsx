import { useState } from 'react';
import { Ban, RotateCcw } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { fmtDay } from '../lib/dates.js';
import { blockKind, hhmmToMin, minToHHMM, stampToDate } from '../lib/fixed.js';
import FixedEditor from './FixedEditor.jsx';
import { Field, Modal, inputCls } from './ui.jsx';

// Al pulsar un bloque en un día concreto:
//  · Puntual -> se edita directamente.
//  · Recurrente -> «Solo este día» (cancelar/festivo o cambiar hora/fecha) o «Toda la serie».
export default function OccurrenceModal({ occ, onClose }) {
  const { fixed, actions } = useStore();
  const block = fixed.find((f) => f.id === occ.id);
  const [step, setStep] = useState(blockKind(occ) === 'once' ? 'series' : 'choose');
  const [date, setDate] = useState(occ.date);
  const [start, setStart] = useState(minToHHMM(occ.startMin));
  const [end, setEnd] = useState(minToHHMM(occ.endMin));

  if (!block) return null;
  if (step === 'series') return <FixedEditor fixed={block} onClose={onClose} />;

  const dayLabel = fmtDay(stampToDate(occ.date), { weekday: 'long', day: 'numeric', month: 'long' });
  const valid = date && start && end && hhmmToMin(end) > hhmmToMin(start);
  const override = (o) => {
    actions.overrideFixed(block.id, occ.occKey, o);
    onClose();
  };
  const saveChange = () => {
    if (!valid) return;
    const o = { startMin: hhmmToMin(start), endMin: hhmmToMin(end) };
    if (date !== occ.occKey) o.moveTo = date;
    override(o);
  };

  return (
    <Modal open onClose={onClose} title={occ.title}>
      <p className="text-sm text-muted capitalize mb-4">
        {dayLabel} · {minToHHMM(occ.startMin)}–{minToHHMM(occ.endMin)}
        {occ.cancelled ? ' · cancelado' : occ.modified ? ' · cambiado' : ''}
      </p>

      {step === 'choose' && (
        <div className="space-y-2">
          <button
            onClick={() => setStep('day')}
            className="w-full text-left rounded-xl border border-line bg-raised px-4 py-3"
          >
            <span className="block font-medium text-sm">Solo este día</span>
            <span className="block text-xs text-muted">Cambiar la hora o fecha, o marcarlo como cancelado / festivo.</span>
          </button>
          <button
            onClick={() => setStep('series')}
            className="w-full text-left rounded-xl border border-line bg-raised px-4 py-3"
          >
            <span className="block font-medium text-sm">Toda la serie</span>
            <span className="block text-xs text-muted">Modificar o borrar el bloque recurrente para siempre.</span>
          </button>
        </div>
      )}

      {step === 'day' && (
        <div className="space-y-4">
          {occ.cancelled ? (
            <button
              onClick={() => override(null)}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/50 text-emerald-500 py-2.5 text-sm font-medium"
            >
              <RotateCcw size={16} /> Restaurar este día
            </button>
          ) : (
            <>
              <button
                onClick={() => override({ cancelled: true })}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-500/50 text-red-500 py-2.5 text-sm font-medium"
              >
                <Ban size={16} /> Cancelar solo este día (festivo)
              </button>

              <div className="border-t border-line pt-4 space-y-3">
                <p className="text-[11px] uppercase tracking-wider text-muted">O cambiarlo solo esta vez</p>
                <Field label="Fecha">
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Empieza">
                    <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className={inputCls} />
                  </Field>
                  <Field label="Termina">
                    <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={inputCls} />
                  </Field>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={saveChange}
                    disabled={!valid}
                    className="flex-1 rounded-xl bg-red-600 text-white font-medium py-2.5 disabled:opacity-40"
                  >
                    Guardar cambio
                  </button>
                  {occ.modified && (
                    <button onClick={() => override(null)} className="rounded-xl border border-line px-3 py-2.5 text-sm text-muted">
                      Quitar cambio
                    </button>
                  )}
                </div>
                {!valid && <p className="text-xs text-muted">Debe terminar después de empezar.</p>}
              </div>
            </>
          )}
          <button onClick={() => setStep('choose')} className="text-xs text-muted">
            ← Volver
          </button>
        </div>
      )}
    </Modal>
  );
}
