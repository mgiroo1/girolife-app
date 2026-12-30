import { useEffect, useState } from 'react';
import { CalendarClock, Check, ChevronLeft, ChevronRight, Smile, Trash2, Zap } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { resolveCat } from '../lib/categories.js';
import { addDays, ageLabel, fmtLongDay, fmtTime, isSameDay, localDateStamp, startOfDay } from '../lib/dates.js';
import { SCALE_BG } from '../lib/mood.js';
import { isStale, tasksOnDay } from '../lib/selectors.js';
import { Modal } from './ui.jsx';

function Section({ title, count, children }) {
  return (
    <section className="mb-5">
      <h3 className="text-[11px] uppercase tracking-wider text-muted mb-2">
        {title} {count != null && <span className="text-ink">({count})</span>}
      </h3>
      {children}
    </section>
  );
}
const Empty = ({ children }) => <p className="text-sm text-muted">{children}</p>;

// Selector 1–5 con escala de color (rojo → verde)
function Scale({ icon: Icon, label, value, onChange }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex items-center gap-1.5 w-24 shrink-0 text-sm font-medium">
        <Icon size={16} className="text-muted" /> {label}
      </span>
      <div className="flex flex-1 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(value === n ? null : n)}
            aria-label={`${label} ${n}`}
            aria-pressed={value === n}
            className={`h-10 flex-1 rounded-xl border text-sm font-semibold transition-colors ${
              value === n ? `${SCALE_BG[n]} border-transparent ${n === 3 ? 'text-zinc-900' : 'text-white'}` : 'border-line bg-raised text-muted'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

function Row({ task, right }) {
  const { categories } = useStore();
  const cat = resolveCat(categories, task.category, task.subcategory);
  return (
    <li className="flex items-center gap-2 py-1.5">
      <span className={`h-2 w-2 rounded-full shrink-0 ${cat ? cat.dot : 'bg-muted'}`} />
      <span className="flex-1 min-w-0 truncate text-sm">{task.title}</span>
      {(task.start || task.completedAt) && (
        <span className="text-xs text-muted">{fmtTime(task.start || task.completedAt)}</span>
      )}
      {right}
    </li>
  );
}

// Pendientes sin excusas: Mañana · Otra fecha · Borrar
function PendingActions({ task }) {
  const { actions } = useStore();
  const [picking, setPicking] = useState(false);
  const btn = 'shrink-0 inline-flex items-center gap-1 text-xs rounded-lg border border-line px-2 py-1 text-muted hover:text-ink transition-colors';
  const setDate = (v) => {
    if (!v) return;
    const old = new Date(task.start);
    const d = new Date(`${v}T00:00:00`);
    d.setHours(old.getHours(), old.getMinutes(), 0, 0);
    actions.updateTask(task.id, { start: d.toISOString(), postponedCount: (task.postponedCount || 0) + 1 });
    setPicking(false);
  };
  return (
    <span className="flex items-center gap-1">
      <button onClick={() => actions.rescheduleTask(task.id)} className={btn}>
        <CalendarClock size={13} /> Mañana
      </button>
      {picking ? (
        <input type="date" autoFocus onBlur={() => setPicking(false)} onChange={(e) => setDate(e.target.value)} className="rounded-lg bg-raised border border-line px-1.5 py-0.5 text-xs" />
      ) : (
        <button onClick={() => setPicking(true)} className={btn}>Otra fecha</button>
      )}
      <button onClick={() => actions.deleteTask(task.id)} className={`${btn} hover:!text-red-500`} aria-label="Borrar tarea">
        <Trash2 size={13} /> Borrar
      </button>
    </span>
  );
}

// `initialDay` (opcional, 'YYYY-MM-DD'): día que se abre al entrar (p. ej. ayer). Se puede cambiar con ‹ › o con el calendario.
export default function DayCloseModal({ open, onClose, initialDay = null }) {
  const { tasks, moodLog, actions } = useStore();
  const now = useNow(60000);
  const today = startOfDay(now);
  const todayKey = localDateStamp(today);

  // Día que se está cerrando (por defecto hoy; nunca uno futuro). Sirve para cerrar ayer si se pasó la medianoche.
  const [sel, setSel] = useState(null);
  useEffect(() => {
    if (open) setSel(initialDay && initialDay < todayKey ? initialDay : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialDay]);
  const dayKey = sel && sel < todayKey ? sel : todayKey;
  const isToday = dayKey === todayKey;
  const day = new Date(`${dayKey}T00:00:00`);
  const shift = (n) => {
    const k = localDateStamp(addDays(day, n));
    setSel(k >= todayKey ? null : k);
  };

  // Revisión rápida del día (se rellena con lo ya guardado si reabres el cierre)
  const [mood, setMood] = useState(null);
  const [energy, setEnergy] = useState(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!open) return;
    const r = moodLog.find((x) => x.date === dayKey);
    setMood(r?.mood ?? null);
    setEnergy(r?.energy ?? null);
    setNote(r?.note || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dayKey]);
  const closeDay = () => {
    actions.saveDayReview({ date: dayKey, mood, energy, note });
    onClose();
  };
  const tomorrow = addDays(day, 1);

  // Completado ese día, ordenado de la hora más temprana a la más tardía
  const doneToday = tasks
    .filter((t) => t.status === 'done' && t.completedAt && isSameDay(new Date(t.completedAt), day))
    .sort((a, b) => new Date(a.start || a.completedAt) - new Date(b.start || b.completedAt));
  // Pendiente: planificadas hasta hoy (incluye vencidas de días anteriores)
  const pending = tasks
    .filter((t) => t.status === 'planned' && t.start && new Date(t.start) < tomorrow)
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  const stale = tasks.filter((t) => isStale(t, now));
  const tomorrowTasks = tasksOnDay(tasks, tomorrow).sort((a, b) => new Date(a.start) - new Date(b.start));

  return (
    <Modal open={open} onClose={onClose} title="Cierre del día" wide>
      <div className="flex items-center gap-2 mb-5">
        <button type="button" onClick={() => shift(-1)} aria-label="Día anterior" className="p-2 rounded-xl border border-line bg-raised text-muted hover:text-ink">
          <ChevronLeft size={16} />
        </button>
        <div className="flex-1 min-w-0 text-center">
          <p className="text-sm font-semibold">{fmtLongDay(day, true)}</p>
          <input
            type="date"
            value={dayKey}
            max={todayKey}
            onChange={(e) => e.target.value && setSel(e.target.value >= todayKey ? null : e.target.value)}
            aria-label="Elegir día a cerrar"
            className="mt-1 rounded-lg bg-raised border border-line px-2 py-0.5 text-xs text-muted"
          />
        </div>
        <button type="button" onClick={() => shift(1)} disabled={isToday} aria-label="Día siguiente" className="p-2 rounded-xl border border-line bg-raised text-muted hover:text-ink disabled:opacity-30">
          <ChevronRight size={16} />
        </button>
        {!isToday && (
          <button type="button" onClick={() => setSel(null)} className="text-xs rounded-lg border border-line px-2.5 py-1.5 text-muted hover:text-ink">Hoy</button>
        )}
      </div>

      <Section title={isToday ? 'Completado hoy' : 'Completado ese día'} count={doneToday.length}>
        {doneToday.length ? (
          <ul>
            {doneToday.map((t) => (
              <Row
                key={t.id}
                task={t}
                right={<Check size={15} className="text-emerald-500 shrink-0" />}
              />
            ))}
          </ul>
        ) : (
          <Empty>{isToday ? 'Aún no has completado nada hoy.' : 'No completaste nada ese día.'}</Empty>
        )}
      </Section>

      <Section title="Pendiente" count={pending.length}>
        {pending.length ? (
          <>
            <ul>
              {pending.map((t) => (
                <Row
                  key={t.id}
                  task={t}
                  right={<PendingActions task={t} />}
                />
              ))}
            </ul>
            {pending.length > 1 && (
              <button
                onClick={() => pending.forEach((t) => actions.rescheduleTask(t.id))}
                className="mt-2 text-sm rounded-xl border border-red-500/50 text-red-500 px-3 py-2"
              >
                Reprogramar todo a mañana
              </button>
            )}
          </>
        ) : (
          <Empty>Sin pendientes.</Empty>
        )}
      </Section>

      <Section title="Inbox sin clasificar (+24 h)" count={stale.length}>
        {stale.length ? (
          <ul>
            {stale.map((t) => (
              <li key={t.id} className="flex items-center gap-2 py-1.5 text-sm">
                <span className="flex-1 truncate">{t.title}</span>
                <span className="text-xs text-red-500">{ageLabel(now - new Date(t.createdAt))}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Inbox al día.</Empty>
        )}
      </Section>

      <Section title={isToday ? 'Mañana' : 'Día siguiente'} count={tomorrowTasks.length}>
        {tomorrowTasks.length ? (
          <ul>
            {tomorrowTasks.map((t) => (
              <Row key={t.id} task={t} />
            ))}
          </ul>
        ) : (
          <Empty>{isToday ? 'Mañana no tienes nada planificado.' : 'Nada planificado para el día siguiente.'}</Empty>
        )}
      </Section>

      <Section title="Revisión rápida">
        <div className="space-y-3">
          <Scale icon={Smile} label="Ánimo" value={mood} onChange={setMood} />
          <Scale icon={Zap} label="Energía" value={energy} onChange={setEnergy} />
          <input
            value={note}
            maxLength={80}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && closeDay()}
            placeholder={isToday ? 'Resumen / Lo mejor de hoy (opcional)' : 'Resumen / Lo mejor de ese día (opcional)'}
            className="w-full rounded-xl border border-line bg-raised px-3 py-2.5 text-sm outline-none focus:border-red-500"
          />
        </div>
      </Section>

      <button onClick={closeDay} className="w-full rounded-xl bg-red-600 text-white font-medium py-2.5">
        {isToday ? 'Cerrar el día' : 'Cerrar este día'}
      </button>
    </Modal>
  );
}
