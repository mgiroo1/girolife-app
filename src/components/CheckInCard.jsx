import { useState } from 'react';
import { Check, CalendarClock, Trash2, X } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { overdueTasks } from '../lib/selectors.js';
import { overdueFixed } from '../lib/fixed.js';
import { REASONS } from '../lib/constants.js';
import { endOf, fmtDay, fmtTime, isSameDay } from '../lib/dates.js';
import DictatorMascot from './DictatorMascot.jsx';
import { Chip } from './ui.jsx';

// item: { kind: 'task' | 'fixed', id, title, start, ... }
function Ask({ item, extra }) {
  const { actions } = useStore();
  const [step, setStep] = useState('ask'); // ask | reason
  const [reason, setReason] = useState(null);
  const isFixed = item.kind === 'fixed';
  const when = isSameDay(new Date(item.start), new Date())
    ? fmtTime(item.start)
    : `${fmtDay(item.start, { weekday: 'long' })} ${fmtTime(item.start)}`;

  const yes = () => (isFixed ? actions.completeFixed(item.fixedId, item.dateKey) : actions.completeTask(item.id));

  return (
    <div className="rounded-2xl border border-red-500/60 bg-surface shadow-lg shadow-red-900/20 p-4">
      <div className="flex items-start gap-3">
        <DictatorMascot size={44} mood="angry" className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-wider text-red-500 font-semibold">
            El Dictador exige respuesta{extra > 0 ? ` · +${extra} más` : ''}
          </p>
          <p className="font-semibold text-base leading-snug break-words">¿Has hecho «{item.title}»?</p>
          <p className="text-xs text-muted">
            {isFixed ? 'Horario fijo · ' : ''}Estaba prevista a las {when}
          </p>
        </div>
      </div>

      {step === 'ask' && (
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button
            onClick={yes}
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
              <Chip
                key={r}
                active={reason === r}
                onClick={() => {
                  // Bloque fijo: el motivo basta (no se mueve ni se borra). Tarea: se elige después qué hacer.
                  if (isFixed) actions.failFixed(item.fixedId, item.dateKey, r);
                  else setReason(r);
                }}
              >
                {r}
              </Chip>
            ))}
          </div>
          {!isFixed && reason && (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => actions.failTask(item.id, reason, 'move')}
                className="rounded-xl border border-line bg-raised py-2.5 text-sm font-medium inline-flex items-center justify-center gap-1.5"
              >
                <CalendarClock size={16} /> Mover a mañana
              </button>
              <button
                onClick={() => actions.failTask(item.id, reason, 'delete')}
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

// Tarjeta fija arriba: aparece mientras haya tareas (o bloques fijos vigilados) vencidos sin resolver
export default function CheckInCard() {
  const { tasks, fixed, fixedLog } = useStore();
  const now = useNow(15000);
  const items = [
    ...overdueTasks(tasks, now).map((t) => ({
      kind: 'task',
      id: t.id,
      title: t.title,
      start: t.start,
      end: endOf(t).toISOString(),
    })),
    ...overdueFixed(fixed, fixedLog, now),
  ].sort((a, b) => new Date(a.end) - new Date(b.end));
  if (!items.length) return null;
  return (
    <div className="sticky top-0 z-20 p-3 bg-bg/90 backdrop-blur">
      <Ask key={items[0].id} item={items[0]} extra={items.length - 1} />
    </div>
  );
}
