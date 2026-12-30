import { useState } from 'react';
import { Check, History, Moon, Repeat } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { addDays, isSameDay, localDateStamp, startOfDay, fmtLongDay } from '../lib/dates.js';
import { isDone, isDue } from '../lib/habits.js';
import { tasksOnDay } from '../lib/selectors.js';
import DayCloseModal from '../components/DayCloseModal.jsx';
import MoodCard from '../components/MoodCard.jsx';
import { Card } from '../components/ui.jsx';

// Sección «Cierre del día»: resumen de hoy y acceso directo al cierre (antes estaba escondido).
export default function CierrePage() {
  const { tasks, habits, habitLog, moodLog } = useStore();
  const now = useNow(60000);
  const [open, setOpen] = useState(false);
  const [initialDay, setInitialDay] = useState(null); // 'YYYY-MM-DD' para abrir el cierre de otro día
  const day = startOfDay(now);
  const stamp = localDateStamp(now);

  const doneToday = tasks.filter((t) => t.status === 'done' && t.completedAt && isSameDay(new Date(t.completedAt), now)).length;
  const planned = tasksOnDay(tasks, day);
  const pending = planned.filter((t) => t.status !== 'done').length;
  const due = habits.filter((h) => isDue(h, now));
  const habitsDone = due.filter((h) => isDone(habitLog, h.id, stamp)).length;
  const review = moodLog.find((r) => r.date === stamp);
  const yStamp = localDateStamp(addDays(day, -1));
  const yReview = moodLog.find((r) => r.date === yStamp);
  const openDay = (d) => { setInitialDay(d); setOpen(true); };

  const stats = [
    { l: 'Tareas hechas hoy', v: doneToday, I: Check },
    { l: 'Pendientes de hoy', v: pending, I: Moon },
    { l: 'Hábitos cumplidos', v: `${habitsDone}/${due.length}`, I: Repeat },
  ];

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Cierre del día</h1>
          <p className="text-sm text-red-500">{fmtLongDay(now)}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button
            onClick={() => openDay(yStamp)}
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-raised text-muted hover:text-ink font-medium px-3 py-2 transition-colors"
            title="Cerrar ayer o cualquier otro día (en la ventana puedes cambiar la fecha)"
          >
            <History size={16} /> {yReview ? 'Otro día' : 'Cerrar ayer'}
          </button>
          <button
            onClick={() => openDay(null)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 text-black font-medium px-4 py-2 hover:bg-red-500 transition-colors"
          >
            <Moon size={16} /> {review ? 'Revisar el cierre de hoy' : 'Hacer el cierre de hoy'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {stats.map(({ l, v, I }) => (
          <Card key={l} className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-red-600/15 text-red-500 flex items-center justify-center shrink-0">
              <I size={18} />
            </span>
            <div>
              <p className="text-2xl font-semibold tabular-nums leading-none">{v}</p>
              <p className="text-xs text-muted mt-1">{l}</p>
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="text-[11px] uppercase tracking-wider text-muted mb-1">Revisión de hoy</h2>
        {review ? (
          <p className="text-sm">
            Ánimo <b>{review.mood ?? '—'}</b>/5 · Energía <b>{review.energy ?? '—'}</b>/5
            {review.note ? <span className="text-muted"> · «{review.note}»</span> : null}
          </p>
        ) : (
          <p className="text-sm text-muted">Aún no has hecho el cierre de hoy.</p>
        )}
      </Card>

      <MoodCard />
      <DayCloseModal open={open} onClose={() => setOpen(false)} initialDay={initialDay} />
    </div>
  );
}
