import { useState } from 'react';
import { Check, CalendarClock, Trash2, X } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { overdueTasks } from '../lib/selectors.js';
import { REASONS } from '../lib/constants.js';
import { fmtTime } from '../lib/dates.js';
import DictatorMascot from './DictatorMascot.jsx';
import { Chip } from './ui.jsx';

function Ask({ task, extra }) {
  const { actions } = useStore();
  const [step, setStep] = useState('ask'); // ask | reason
  const [reason, setReason] = useState(null);

  return (
    <div className="rounded-2xl border border-red-500/60 bg-surface shadow-lg shadow-red-900/20 p-4">
      <div className="flex items-start gap-3">
        <DictatorMascot size={44} mood="angry" className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-wider text-red-500 font-semibold">
            El Dictador exige respuesta{extra > 0 ? ` · +${extra} más` : ''}
          </p>
          <p className="font-semibold text-base leading-snug break-words">¿Has hecho «{task.title}»?</p>
          <p className="text-xs text-muted">Estaba prevista a las {fmtTime(task.start)}</p>
        </div>
      </div>

      {step === 'ask' && (
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button
            onClick={() => actions.completeTask(task.id)}
            className="rounded-xl bg-emerald-600 text-white font-medium py-2.5 inline-flex items-center justify-center gap-1.5"
          >
            <Check size={18} /> Sí
          </button>
          <button
            onClick={() => setStep('reason')}
            className="rounded-xl bg-red-600 text-white font-medium py-2.5 inline-flex items-center justify-center gap-1.5"
          >
            <X size={18} /> No
          </button>
        </div>
      )}

      {step === 'reason' && (
        <div className="mt-3 space-y-3">
          <p className="text-sm text-muted">Sin excusas vagas. ¿Por qué?</p>
          <div className="flex flex-wrap gap-2">
            {REASONS.map((r) => (
              <Chip key={r} active={reason === r} onClick={() => setReason(r)}>
                {r}
              </Chip>
            ))}
          </div>
          {reason && (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => actions.failTask(task.id, reason, 'move')}
                className="rounded-xl border border-line bg-raised py-2.5 text-sm font-medium inline-flex items-center justify-center gap-1.5"
              >
                <CalendarClock size={16} /> Mover a mañana
              </button>
              <button
                onClick={() => actions.failTask(task.id, reason, 'delete')}
                className="rounded-xl border border-red-500/50 text-red-500 py-2.5 text-sm font-medium inline-flex items-center justify-center gap-1.5"
              >
                <Trash2 size={16} /> Borrar
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Tarjeta fija arriba: aparece mientras haya tareas vencidas sin resolver
export default function CheckInCard() {
  const { tasks } = useStore();
  const now = useNow(15000);
  const overdue = overdueTasks(tasks, now);
  if (!overdue.length) return null;
  return (
    <div className="sticky top-0 z-20 p-3 bg-bg/90 backdrop-blur">
      <Ask key={overdue[0].id} task={overdue[0]} extra={overdue.length - 1} />
    </div>
  );
}
