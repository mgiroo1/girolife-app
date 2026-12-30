import { useState } from 'react';
import { Check, Moon, Repeat } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { isSameDay, localDateStamp, startOfDay } from '../lib/dates.js';
import { isDone, isDue } from '../lib/habits.js';
import { tasksOnDay } from '../lib/selectors.js';
import DayCloseModal from '../components/DayCloseModal.jsx';
import DayNav from '../components/DayNav.jsx';
import MoodCard from '../components/MoodCard.jsx';
import { Card } from '../components/ui.jsx';

// Sección «Cierre del día»: resumen de hoy y acceso directo al cierre (antes estaba escondido).
export default function CierrePage() {
  const { tasks, habits, habitLog, moodLog } = useStore();
  const now = useNow(60000);
  const [open, setOpen] = useState(false);
  const [selKey, setSelKey] = useState(null); // día que se está viendo (null = hoy)
  const today = startOfDay(now);
  const todayKey = localDateStamp(today);
  const stamp = selKey && selKey < todayKey ? selKey : todayKey;
  const isToday = stamp === todayKey;
  const day = new Date(`${stamp}T00:00:00`);

  const doneToday = tasks.filter((t) => t.status === 'done' && t.completedAt && isSameDay(new Date(t.completedAt), day)).length;
  const planned = tasksOnDay(tasks, day);
  const pending = planned.filter((t) => t.status !== 'done').length;
  const due = habits.filter((h) => isDue(h, day));
  const habitsDone = due.filter((h) => isDone(habitLog, h.id, stamp)).length;
  const review = moodLog.find((r) => r.date === stamp);

  const stats = [
    { l: isToday ? 'Tareas hechas hoy' : 'Tareas hechas ese día', v: doneToday, I: Check },
    { l: isToday ? 'Pendientes de hoy' : 'Pendientes de ese día', v: pending, I: Moon },
    { l: 'Hábitos cumplidos', v: `${habitsDone}/${due.length}`, I: Repeat },
  ];

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold">Cierre del día</h1>
          <DayNav day={day} today={today} onChange={(d) => setSelKey(localDateStamp(d))} />
        </div>
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 text-black font-medium px-4 py-2 hover:bg-red-500 transition-colors"
        >
          <Moon size={16} /> {isToday ? (review ? 'Revisar el cierre de hoy' : 'Hacer el cierre de hoy') : review ? 'Revisar el cierre de este día' : 'Hacer el cierre de este día'}
        </button>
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
        <h2 className="text-[11px] uppercase tracking-wider text-muted mb-1">{isToday ? 'Revisión de hoy' : 'Revisión de ese día'}</h2>
        {review ? (
          <p className="text-sm">
            Ánimo <b>{review.mood ?? '—'}</b>/5 · Energía <b>{review.energy ?? '—'}</b>/5
            {review.note ? <span className="text-muted"> · «{review.note}»</span> : null}
          </p>
        ) : (
          <p className="text-sm text-muted">{isToday ? 'Aún no has hecho el cierre de hoy.' : 'Ese día no tiene cierre todavía.'}</p>
        )}
      </Card>

      <MoodCard />
      <DayCloseModal open={open} onClose={() => setOpen(false)} initialDay={stamp} />
    </div>
  );
}
