import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, fmtDay, isSameDay, startOfDay, startOfWeek } from '../lib/dates.js';

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

// Calendario mensual: solo números; hoy con círculo rojo; el día elegido con aro.
export default function MonthCalendar({ value, now, onPick }) {
  const [month, setMonth] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1));
  useEffect(() => {
    setMonth(new Date(value.getFullYear(), value.getMonth(), 1));
  }, [value]);

  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const offset = (month.getDay() + 6) % 7;
  const weeks = Math.ceil((offset + daysInMonth) / 7);
  const gridStart = startOfWeek(month);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
  const shift = (n) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <div className="rounded-2xl border border-line bg-surface p-3">
      <div className="flex items-center justify-between mb-2">
        <button onClick={() => shift(-1)} aria-label="Mes anterior" className="p-2 rounded-lg text-muted hover:text-ink">
          <ChevronLeft size={18} />
        </button>
        <button
          onClick={() => onPick(startOfDay(now))}
          className="text-sm font-semibold capitalize tracking-wide"
          aria-label="Ir a hoy"
        >
          {fmtDay(month, { month: 'long', year: 'numeric' })}
        </button>
        <button onClick={() => shift(1)} aria-label="Mes siguiente" className="p-2 rounded-lg text-muted hover:text-ink">
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center mb-1">
        {WEEKDAYS.map((w) => (
          <span key={w} className="text-[11px] text-muted py-1">
            {w}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-1 place-items-center">
        {cells.map((d) => {
          const inMonth = d.getMonth() === month.getMonth();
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
