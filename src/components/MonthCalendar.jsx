import { useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { addDays, fmtDay, isSameDay, startOfDay, startOfWeek } from '../lib/dates.js';

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

// Por defecto: solo la semana (una fila). El botón "Mes" despliega el mes completo.
// Solo números; hoy con círculo rojo; el día elegido con aro.
export default function MonthCalendar({ value, now, onPick }) {
  const [cursor, setCursor] = useState(value);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    setCursor(value);
  }, [value]);

  const month = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  let cells;
  if (expanded) {
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const offset = (month.getDay() + 6) % 7;
    const weeks = Math.ceil((offset + daysInMonth) / 7);
    const gridStart = startOfWeek(month);
    cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
  } else {
    const ws = startOfWeek(cursor);
    cells = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  }

  const shift = (n) =>
    expanded
      ? setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1))
      : setCursor(addDays(cursor, 7 * n));

  return (
    <div className="rounded-2xl border border-line bg-surface p-3">
      <div className="flex items-center justify-between mb-1">
        <button onClick={() => shift(-1)} aria-label="Anterior" className="p-2 rounded-lg text-muted hover:text-ink">
          <ChevronLeft size={18} />
        </button>
        <button
          onClick={() => onPick(startOfDay(now))}
          className="text-sm font-semibold capitalize tracking-wide"
          aria-label="Ir a hoy"
        >
          {fmtDay(month, { month: 'long', year: 'numeric' })}
        </button>
        <div className="flex items-center">
          <button onClick={() => shift(1)} aria-label="Siguiente" className="p-2 rounded-lg text-muted hover:text-ink">
            <ChevronRight size={18} />
          </button>
          <button
            onClick={() => setExpanded((e) => !e)}
            aria-label={expanded ? 'Mostrar solo la semana' : 'Desplegar el mes completo'}
            className="ml-1 inline-flex items-center gap-0.5 rounded-lg border border-line px-2 py-1 text-xs text-muted hover:text-ink"
          >
            Mes {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} className="text-[11px] text-muted py-1">
            {w}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-1 place-items-center">
        {cells.map((d) => {
          const inMonth = !expanded || d.getMonth() === month.getMonth();
          const today = isSameDay(d, now);
          const selected = isSameDay(d, value);
          let cls = inMonth ? 'text-ink' : 'text-muted/40';
          if (today) cls = 'bg-red-600 text-white font-semibold';
          else if (selected) cls += ' ring-1 ring-red-500';
          return (
            <button
              key={d.toISOString()}
              onClick={() => onPick(startOfDay(d))}
              className={`h-9 w-9 rounded-full text-sm flex items-center justify-center transition-colors ${cls}`}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}
