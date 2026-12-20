import { Check } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { isDone, isDue } from '../lib/habits.js';
import { localDateStamp } from '../lib/dates.js';
import { minToHHMM } from '../lib/fixed.js';

// Hábitos que tocan hoy, con casilla.
export function HabitChecks({ now, compact = false }) {
  const { habits, habitLog, actions } = useStore();
  const today = localDateStamp(now);
  const list = habits.filter((h) => isDue(h, now));
  if (!list.length) return <p className="text-sm text-muted">Hoy no toca ningún hábito.</p>;
  return (
    <ul className={compact ? 'space-y-1' : 'space-y-1.5'}>
      {list.map((h) => {
        const done = isDone(habitLog, h.id, today);
        return (
          <li key={h.id}>
            <button
              onClick={() => actions.toggleHabit(h.id, today)}
              className="w-full flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-left hover:bg-raised transition-colors"
            >
              <span
                className={`h-5 w-5 shrink-0 rounded-full border-2 flex items-center justify-center transition-colors ${
                  done ? 'bg-red-600 border-red-600 text-black' : 'border-muted/60'
                }`}
              >
                {done && <Check size={12} strokeWidth={3} />}
              </span>
              {h.emoji && <span className="text-base w-5 text-center shrink-0">{h.emoji}</span>}
              <span className={`flex-1 min-w-0 truncate text-sm ${done ? 'line-through text-muted' : ''}`}>{h.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// Línea de la agenda de hoy
export function AgendaList({ items, now, limit, onTask }) {
  const { actions } = useStore();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const shown = limit ? items.filter((i) => i.endMin > nowMin || i.done === false).slice(0, limit) : items;
  if (!shown.length) return <p className="text-sm text-muted">Nada más por hoy.</p>;
  return (
    <ul className="space-y-1">
      {shown.map((it) => {
        const current = it.startMin <= nowMin && nowMin < it.endMin && !it.cancelled;
        return (
          <li
            key={it.key}
            className={`flex items-center gap-2.5 rounded-xl px-2 py-1.5 ${current ? 'bg-red-600/15 ring-1 ring-red-500/40' : ''}`}
          >
            {it.kind === 'task' ? (
              <button
                onClick={() => (it.done ? actions.updateTask(it.id, { status: 'planned' }) : actions.completeTask(it.id))}
                aria-label={it.done ? 'Desmarcar' : 'Marcar hecha'}
                title={it.done ? 'Desmarcar' : 'Marcar hecha'}
                className={`h-4 w-4 shrink-0 rounded-full border flex items-center justify-center ${it.done ? 'bg-red-600 border-red-600 text-black' : 'border-muted/70 hover:border-red-500'}`}
              >
                {it.done && <Check size={10} strokeWidth={3} />}
              </button>
            ) : (
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${it.dot} ${current ? 'pulse-dot' : ''}`} />
            )}
            <span className="text-xs tabular-nums text-muted w-[78px] shrink-0">
              {minToHHMM(it.startMin)}–{minToHHMM(it.endMin)}
            </span>
            <button
              onClick={() => onTask && it.kind === 'task' && onTask(it.id)}
              className={`flex-1 min-w-0 truncate text-sm text-left ${it.done || it.cancelled ? 'line-through text-muted' : ''}`}
            >
              {it.title}
            </button>
            {it.kind === 'task' && <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${it.dot}`} title="Categoría" />}
          </li>
        );
      })}
    </ul>
  );
}
