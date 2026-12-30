import { useRef } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, fmtLongDay, localDateStamp, startOfDay } from '../lib/dates.js';

// Selector de día:  [‹]  Miércoles, 30 de diciembre  [›]  [Hoy]
// `day` y `today` son fechas; `onChange(fecha)` recibe siempre el inicio de un día (nunca posterior a hoy).
export default function DayNav({ day, today, onChange, className = '' }) {
  const ref = useRef(null);
  const key = localDateStamp(day);
  const todayKey = localDateStamp(today);
  const isToday = key === todayKey;
  const go = (d) => onChange(localDateStamp(d) >= todayKey ? startOfDay(today) : startOfDay(d));
  const btn = 'p-1.5 rounded-lg border border-line bg-raised text-muted hover:text-ink transition-colors';
  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <button type="button" onClick={() => go(addDays(day, -1))} aria-label="Día anterior" className={btn}>
        <ChevronLeft size={16} />
      </button>
      <button
        type="button"
        onClick={() => (ref.current?.showPicker ? ref.current.showPicker() : ref.current?.focus())}
        aria-label="Elegir día"
        title="Elegir otro día"
        className="relative inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-red-500 hover:bg-raised transition-colors min-w-[11rem] justify-center"
      >
        <CalendarDays size={14} className="opacity-70" /> {fmtLongDay(day)}
        <input
          ref={ref}
          type="date"
          value={key}
          max={todayKey}
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => e.target.value && go(new Date(`${e.target.value}T00:00:00`))}
          className="absolute inset-0 opacity-0 pointer-events-none"
        />
      </button>
      <button type="button" onClick={() => go(addDays(day, 1))} disabled={isToday} aria-label="Día siguiente" className={`${btn} disabled:opacity-30`}>
        <ChevronRight size={16} />
      </button>
      {!isToday && (
        <button type="button" onClick={() => go(today)} className="text-xs rounded-lg border border-line px-2.5 py-1.5 text-muted hover:text-ink transition-colors">
          Hoy
        </button>
      )}
    </div>
  );
}
