import { useMemo } from 'react';
import { ChevronRight, Compass, Dumbbell, GraduationCap, Inbox, ListChecks, Repeat, StickyNote, CalendarDays } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { addDays, fmtDay, isSameDay, localDateStamp, startOfDay } from '../lib/dates.js';
import { dueOnDay } from '../lib/selectors.js';
import { isDone, isDue } from '../lib/habits.js';
import { countdown, upcomingUni } from '../lib/uni.js';
import { PALETTE } from '../lib/categories.js';
import { daysSince, MAX_SCORE } from '../lib/balance.js';
import { AgendaList, HabitChecks } from './Parts.jsx';
import { todayItems } from './today.js';

// Tarjeta de Home: título + «entrar» a la sección; el contenido son los datos mínimos.
function Tile({ title, icon: Icon, onOpen, children, className = '' }) {
  return (
    <section className={`rounded-2xl border border-line bg-surface p-4 flex flex-col min-h-0 ${className}`}>
      <button onClick={onOpen} className="group flex items-center gap-2 mb-2 text-left">
        <Icon size={14} className="text-red-500" />
        <span className="text-[11px] uppercase tracking-widest text-muted flex-1 group-hover:text-ink transition-colors">{title}</span>
        <ChevronRight size={15} className="text-muted group-hover:text-red-500 group-hover:translate-x-0.5 transition-all" />
      </button>
      <div className="flex-1 min-h-0 overflow-hidden">{children}</div>
    </section>
  );
}

const Big = ({ children, sub }) => (
  <div className="flex items-baseline gap-2">
    <span className="text-3xl font-semibold tabular-nums leading-none">{children}</span>
    {sub && <span className="text-sm text-muted">{sub}</span>}
  </div>
);

export default function HomePage({ go, onEditTask }) {
  const s = useStore();
  const { tasks, habits, habitLog, subjects, exams, assignments, labs, gymSessions, gymRoutines, notes, balanceLog, balanceAreas } = s;
  const now = useNow(30000);
  const day = startOfDay(now);

  const items = useMemo(() => todayItems(s, day), [s.fixed, s.subjects, s.exams, s.labs, s.tasks, s.categories, day.getTime()]);
  const dueList = useMemo(() => dueOnDay(tasks, day), [tasks, day.getTime()]);
  const uni = useMemo(() => upcomingUni(subjects, exams, assignments, now, 7, labs).slice(0, 4), [subjects, exams, assignments, labs, now]);

  const inbox = tasks.filter((t) => t.status === 'inbox').length;
  const pending = tasks.filter((t) => t.status === 'todo' || t.status === 'inbox').length;
  const topTodos = tasks.filter((t) => t.status === 'todo').slice(0, 4);

  const stamp = localDateStamp(now);
  const dueHabits = habits.filter((h) => isDue(h, now));
  const doneHabits = dueHabits.filter((h) => isDone(habitLog, h.id, stamp)).length;

  const lastSession = [...gymSessions].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const lastBalance = balanceLog[balanceLog.length - 1];
  const balAvg =
    lastBalance && balanceAreas.length
      ? balanceAreas.reduce((a, ar) => a + (Number(lastBalance.scores[ar.id]) || 0), 0) / balanceAreas.length
      : null;
  const lastNote = notes[0];

  // Semana: nº de cosas por día
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(day, i);
    return { d, n: todayItems(s, d).length };
  });

  const hour = now.getHours();
  const greet = hour < 6 ? 'Buenas noches' : hour < 13 ? 'Buenos días' : hour < 21 ? 'Buenas tardes' : 'Buenas noches';

  return (
    <div className="h-full overflow-y-auto p-5">
      <div className="flex items-end justify-between mb-4 pop-in">
        <div>
          <h1 className="text-2xl font-semibold">{greet}</h1>
          <p className="text-sm text-red-500 capitalize">{fmtDay(now, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
        <div className="text-5xl font-semibold tabular-nums tracking-tight">
          {now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>

      <div className="stagger grid gap-4 grid-cols-2 xl:grid-cols-3 auto-rows-[minmax(190px,auto)]">
        <Tile title="Hoy" icon={CalendarDays} onOpen={() => go('calendar')} className="xl:row-span-2">
          <AgendaList items={items} now={now} limit={6} onTask={(id) => onEditTask(tasks.find((t) => t.id === id))} />
          {dueList.length > 0 && (
            <p className="mt-2 text-xs text-muted">
              + {dueList.length} {dueList.length === 1 ? 'tarea' : 'tareas'} para hoy sin hora
            </p>
          )}
        </Tile>

        <Tile title="Semana" icon={CalendarDays} onOpen={() => go('calendar')}>
          <div className="grid grid-cols-7 gap-1.5 h-full items-end">
            {week.map(({ d, n }, i) => {
              const today = isSameDay(d, now);
              return (
                <div key={i} className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-muted uppercase">{fmtDay(d, { weekday: 'short' }).slice(0, 3)}</span>
                  <span
                    className={`h-9 w-9 rounded-xl flex items-center justify-center text-sm tabular-nums ${
                      today ? 'bg-red-600 text-black font-semibold' : n ? 'bg-raised' : 'text-muted'
                    }`}
                  >
                    {d.getDate()}
                  </span>
                  <span className="text-[10px] text-muted">{n ? `${n}` : '·'}</span>
                </div>
              );
            })}
          </div>
        </Tile>

        <Tile title="Uni" icon={GraduationCap} onOpen={() => go('uni')}>
          {uni.length ? (
            <ul className="space-y-1.5">
              {uni.map((x) => {
                const p = PALETTE[x.subject?.color] || PALETTE.slate;
                const c = countdown(x.at, now);
                return (
                  <li key={x.key} className="flex items-center gap-2 text-sm">
                    {x.subject && <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${p.chip}`}>{x.subject.code}</span>}
                    <span className="flex-1 min-w-0 truncate">{x.name}</span>
                    <span className={`text-xs whitespace-nowrap ${x.overdue || c === 'hoy' || c === 'mañana' ? 'text-red-500 font-semibold' : 'text-muted'}`}>
                      {x.overdue ? 'vencida' : c}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted">Sin avisos en 7 días.</p>
          )}
        </Tile>

        <Tile title="Hábitos" icon={Repeat} onOpen={() => go('habits')}>
          <Big sub="hoy">
            {doneHabits}
            <span className="text-muted text-xl">/{dueHabits.length}</span>
          </Big>
          <div className="mt-2 max-h-[110px] overflow-y-auto">
            <HabitChecks now={now} compact />
          </div>
        </Tile>

        <Tile title="Tareas" icon={ListChecks} onOpen={() => go('tasks')}>
          <Big sub={inbox ? `pendientes · ${inbox} en inbox` : 'pendientes'}>{pending}</Big>
          <ul className="mt-2 space-y-1">
            {topTodos.map((t) => (
              <li key={t.id} className="text-sm truncate text-muted">
                · {t.title}
              </li>
            ))}
          </ul>
          {inbox > 0 && (
            <p className="mt-1 text-xs text-red-500 inline-flex items-center gap-1">
              <Inbox size={12} /> {inbox} sin clasificar
            </p>
          )}
        </Tile>

        <Tile title="Gym" icon={Dumbbell} onOpen={() => go('gym')}>
          {lastSession ? (
            <>
              <Big sub="última sesión">{lastSession.routineName || 'Sesión'}</Big>
              <p className="mt-1 text-sm text-muted">
                {fmtDay(new Date(`${lastSession.date}T12:00:00`), { weekday: 'long', day: 'numeric', month: 'short' })}
                {lastSession.minutes ? ` · ${lastSession.minutes} min` : ''}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">Aún sin sesiones.</p>
          )}
          <p className="mt-2 text-xs text-muted">{gymRoutines.length} rutinas</p>
        </Tile>

        <Tile title="Balance" icon={Compass} onOpen={() => go('balance')}>
          {balAvg !== null ? (
            <>
              <Big sub={`/ ${MAX_SCORE} de media`}>{balAvg.toFixed(1).replace('.', ',')}</Big>
              <p className="mt-1 text-xs text-muted">
                Última evaluación hace {daysSince(lastBalance.date, now)} días
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">Aún sin evaluaciones.</p>
          )}
        </Tile>

        <Tile title="Notas" icon={StickyNote} onOpen={() => go('notes')}>
          <Big sub={notes.length === 1 ? 'nota' : 'notas'}>{notes.length}</Big>
          {lastNote && <p className="mt-2 text-sm text-muted line-clamp-2">{lastNote.text}</p>}
        </Tile>
      </div>
    </div>
  );
}
