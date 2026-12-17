import { useState } from 'react';
import { Check, CalendarClock, CalendarDays, ChevronUp, Trash2, X } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { overdueDue, overdueTasks } from '../lib/selectors.js';
import { blockKind, overdueFixed, stampToDate } from '../lib/fixed.js';
import { overdueAssignments } from '../lib/uni.js';
import { addDays, endOf, fmtDay, fmtTime, isSameDay, localDateStamp, startOfDay, withDay } from '../lib/dates.js';
import DictatorMascot from './DictatorMascot.jsx';
import { inputCls } from './ui.jsx';

// item: { kind: 'task' | 'fixed' | 'assignment', id, title, start, ... }
// «No» -> sin excusas: mover a mañana, elegir otra fecha o borrar.
function Ask({ item, extra, onEngage, onHide }) {
  const { actions, fixed, assignments } = useStore();
  const [step, setStep] = useState('ask'); // ask | actions
  const [picking, setPicking] = useState(false);
  const [date, setDate] = useState('');
  const isFixed = item.kind === 'fixed';
  const isAssign = item.kind === 'assignment';
  // «para hoy / ayer / el miércoles a las 20:00h»
  const startD = new Date(item.start);
  const day = isSameDay(startD, new Date())
    ? 'hoy'
    : isSameDay(startD, addDays(new Date(), -1))
      ? 'ayer'
      : `el ${fmtDay(startD, { weekday: 'long' })}`;
  const when = item.dateOnly ? day : `${day} a las ${fmtTime(startD)}h`;
  const tomorrow = localDateStamp(addDays(startOfDay(new Date()), 1));

  const yes = () =>
    isFixed
      ? actions.completeFixed(item.fixedId, item.dateKey)
      : isAssign
        ? actions.deliverAssignment(item.assignmentId)
        : actions.completeTask(item.id);

  // Pasar a otro día (mañana u otra fecha elegida), según el tipo de elemento
  const moveTo = (stamp) => {
    if (isFixed) {
      const f = fixed.find((x) => x.id === item.fixedId);
      if (!f) return;
      if (blockKind(f) === 'once') actions.saveFixed({ ...f, date: stamp });
      else actions.overrideFixed(f.id, item.dateKey, { ...(f.overrides?.[item.dateKey] || {}), moveTo: stamp });
    } else if (isAssign) {
      const x = assignments.find((y) => y.id === item.assignmentId);
      if (x) actions.saveAssignment({ ...x, due: withDay(x.due, stampToDate(stamp)) });
    } else {
      actions.failTask(item.id, stamp === tomorrow ? 'move' : 'date', stamp);
    }
  };
  const remove = () => {
    if (isFixed) {
      const f = fixed.find((x) => x.id === item.fixedId);
      if (!f) return;
      if (blockKind(f) === 'once') actions.deleteFixed(f.id);
      else actions.overrideFixed(f.id, item.dateKey, { cancelled: true });
    } else if (isAssign) actions.deleteAssignment(item.assignmentId);
    else actions.failTask(item.id, 'delete');
  };

  return (
    <div className="rounded-2xl border border-red-500/60 bg-surface shadow-lg shadow-red-900/20 p-4">
      <div className="flex items-start gap-3">
        <DictatorMascot size={44} mood="angry" mark="?" className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-wider text-red-500 font-semibold">
            El Dictador exige respuesta{extra > 0 ? ` · +${extra} más` : ''}
          </p>
          <p className="font-semibold text-base leading-snug break-words">
            {isAssign ? `¿Has entregado «${item.title}»?` : `¿Has hecho «${item.title}»?`}
          </p>
          <p className="text-xs text-muted">
            {isFixed ? 'Bloque · ' : isAssign ? 'Entrega · ' : ''}
            {isAssign || item.dateOnly ? 'Vencía' : 'Estaba prevista para'} {when}
          </p>
        </div>
        <button
          onClick={onHide}
          aria-label="Ocultar"
          title="Ocultar (vuelve con el huevo de la cabecera)"
          className="shrink-0 -mt-1 -mr-1 p-1.5 rounded-lg text-muted hover:text-ink"
        >
          <ChevronUp size={18} />
        </button>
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
            onClick={() => {
              onEngage?.();
              setStep('actions');
            }}
            className="rounded-xl bg-red-600 text-white font-medium py-2.5 inline-flex items-center justify-center gap-1.5"
          >
            <X size={18} /> No
          </button>
        </div>
      )}

      {step === 'actions' && (
        <div className="mt-3 space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => moveTo(tomorrow)}
              className="rounded-xl border border-line bg-raised py-2.5 px-1 text-xs font-medium inline-flex flex-col items-center justify-center gap-1"
            >
              <CalendarClock size={16} /> Mover a mañana
            </button>
            <button
              onClick={() => setPicking((v) => !v)}
              className={`rounded-xl border py-2.5 px-1 text-xs font-medium inline-flex flex-col items-center justify-center gap-1 ${
                picking ? 'border-red-500 bg-red-600/15 text-red-500' : 'border-line bg-raised'
              }`}
            >
              <CalendarDays size={16} /> Elegir otra fecha
            </button>
            <button
              onClick={remove}
              className="rounded-xl border border-red-500/50 text-red-500 py-2.5 px-1 text-xs font-medium inline-flex flex-col items-center justify-center gap-1"
            >
              <Trash2 size={16} /> Borrar
            </button>
          </div>
          {picking && (
            <div className="flex gap-2">
              <input
                type="date"
                min={tomorrow}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputCls}
                aria-label="Nueva fecha"
              />
              <button
                onClick={() => date && moveTo(date)}
                disabled={!date}
                className="shrink-0 rounded-xl bg-red-600 text-white font-medium px-4 disabled:opacity-40"
              >
                Mover
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Pendientes de respuesta: tareas vencidas + bloques fijos vigilados que ya terminaron
export function useCheckIns() {
  const { tasks, fixed, fixedLog, assignments, subjects } = useStore();
  const now = useNow(15000);
  return [
    ...overdueTasks(tasks, now).map((t) => ({
      kind: 'task',
      id: t.id,
      title: t.title,
      start: t.start,
      end: endOf(t).toISOString(),
    })),
    ...overdueDue(tasks, now).map((t) => {
      const day = stampToDate(t.due);
      return { kind: 'task', id: t.id, title: t.title, dateOnly: true, start: day.toISOString(), end: addDays(day, 1).toISOString() };
    }),
    ...overdueFixed(fixed, fixedLog, now),
    ...overdueAssignments(assignments, subjects, now),
  ].sort((a, b) => new Date(a.end) - new Date(b.end));
}

// Botón-alarma (huevo con «!») que reaparece cuando la tarjeta se oculta
export function AlarmButton({ count, onClick, className = '' }) {
  return (
    <button
      onClick={onClick}
      aria-label="El Dictador exige respuesta"
      className={`relative p-1 rounded-lg ${className}`}
    >
      <span className="alarm-shake block">
        <DictatorMascot size={24} mood="angry" mark="!" />
      </span>
      {count > 1 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
          {count}
        </span>
      )}
    </button>
  );
}

// Tarjeta flotante arriba. La controla App: se oculta sola a los 5 s y se recupera con el AlarmButton.
export default function CheckInCard({ items, open, onEngage, onHide }) {
  if (!open || !items.length) return null;
  return (
    <div className="sticky top-0 z-20 p-3 bg-bg/90 backdrop-blur">
      <Ask key={items[0].id} item={items[0]} extra={items.length - 1} onEngage={onEngage} onHide={onHide} />
    </div>
  );
}
