import { useMemo } from 'react';
import { BookOpen, ChevronRight, Compass, Languages, Wallet, Dumbbell, GraduationCap, Inbox, ListChecks, Repeat, CalendarDays } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { addDays, fmtDay, isSameDay, localDateStamp, startOfDay, startOfWeek, fmtLongDay } from '../lib/dates.js';
import { dueOnDay } from '../lib/selectors.js';
import { isDone, isDue } from '../lib/habits.js';
import { countdown, upcomingUni } from '../lib/uni.js';
import { PALETTE, resolveCat } from '../lib/categories.js';
import { daysSince, MAX_SCORE } from '../lib/balance.js';
import { AgendaList, HabitChecks } from './Parts.jsx';
import BookCover from '../components/BookCover.jsx';
import MoodChart, { ENERGY, MOOD, fmt1, moodSeries } from '../components/MoodChart.jsx';
import { MonthChart } from '../pages/HabitsPage.jsx';
import { Radar } from '../pages/BalancePage.jsx';
import { todayItems } from './today.js';
import { DEFAULT_ENGLISH_GOAL, bookPct, budgetSummary, englishStreak, englishWeek, eur0 } from '../lib/sections.js';

// Tarjeta de Home: título + «entrar» a la sección; el contenido son los datos mínimos.
function Tile({ title, icon: Icon, onOpen, children, className = '' }) {
  // Clic en cualquier parte de la tarjeta que no sea un botón/casilla/campo → abre la sección
  const open = (e) => {
    if (e.target.closest('button, a, input, select, textarea, label')) return;
    onOpen();
  };
  return (
    <section
      onClick={open}
      className={`group/tile rounded-2xl border border-line bg-surface p-4 flex flex-col min-h-0 cursor-pointer transition-all duration-200 ease-out hover:border-red-500/50 hover:bg-raised/40 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/40 ${className}`}
    >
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

// Día asignado de una tarea (si lo tiene): fecha de inicio o «para el día»
const when = (t) => {
  const d = t.start ? new Date(t.start) : t.due ? new Date(`${t.due}T12:00:00`) : null;
  return d && !Number.isNaN(d.getTime()) ? fmtDay(d, { weekday: 'short', day: 'numeric' }) : '';
};

export default function HomePage({ go, onEditTask }) {
  const s = useStore();
  const { tasks, habits, habitLog, subjects, exams, assignments, labs, gymSessions, gymRoutines, balanceLog, balanceAreas, categories } = s;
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
  const prevBalance = balanceLog.length > 1 ? balanceLog[balanceLog.length - 2] : null;

  // Semana: nº de cosas por día
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(day, i);
    return { d, n: todayItems(s, d).length };
  });

  // Progreso del tiempo: día, semana (lunes a domingo) y año
  const dayPct = ((now - day) / 86400000) * 100;
  const wStart = startOfWeek(now);
  const weekPct = ((now - wStart) / (7 * 86400000)) * 100;
  const yStart = new Date(now.getFullYear(), 0, 1);
  const yEnd = new Date(now.getFullYear() + 1, 0, 1);
  const yearPct = ((now - yStart) / (yEnd - yStart)) * 100;
  const progress = [
    { l: 'Día', v: dayPct },
    { l: 'Semana', v: weekPct },
    { l: 'Año', v: yearPct },
  ];

  // Widgets de las secciones nuevas
  const bud = budgetSummary(s.transactions, now, s.settings.budgetCats || []);
  const enGoal = Number(s.settings.englishGoal) || DEFAULT_ENGLISH_GOAL;
  const enWeek = englishWeek(s.englishSessions, now, enGoal);
  const enStreak = englishStreak(s.englishSessions, now);
  const reading = s.books.filter((b) => b.status === 'reading');
  const moodWeek = useMemo(() => moodSeries(s.moodLog, 'week', now), [s.moodLog, now.getDate()]);
  const mean = (k) => { const v = moodWeek.map((p) => p[k]).filter((x) => x != null); return v.length ? v.reduce((a, c) => a + c, 0) / v.length : null; };
  const moodAvg = mean('mood');
  const energyAvg = mean('energy');

  const hour = now.getHours();
  const greet = hour < 6 ? 'Buenas noches' : hour < 13 ? 'Buenos días' : hour < 21 ? 'Buenas tardes' : 'Buenas noches';

  return (
    <div className="h-full overflow-y-auto p-5">
      <div className="flex items-end justify-between mb-4 pop-in">
        <div>
          <h1 className="text-2xl font-semibold">{greet}</h1>
          <p className="text-sm text-red-500">{fmtLongDay(now)}</p>
        </div>
        <div className="text-5xl font-semibold tabular-nums tracking-tight">
          {now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>

      <div className="stagger grid gap-4 grid-cols-2 xl:grid-cols-3 grid-flow-dense auto-rows-[minmax(175px,auto)]">
        <Tile title="Hoy" icon={CalendarDays} onOpen={() => go('calendar')} className="xl:row-span-2">
          <AgendaList items={items} now={now} limit={7} onTask={(id) => onEditTask(tasks.find((t) => t.id === id))} />
          {dueList.length > 0 && (
            <p className="mt-2 text-xs text-muted">
              + {dueList.length} {dueList.length === 1 ? 'tarea' : 'tareas'} para hoy sin hora
            </p>
          )}
        </Tile>

        <Tile title="Semana y progreso" icon={CalendarDays} onOpen={() => go('calendar')}>
          <div className="grid grid-cols-7 gap-1 mb-3">
            {week.map(({ d, n }, i) => {
              const today = isSameDay(d, now);
              return (
                <div key={i} className="flex flex-col items-center gap-0.5">
                  <span className="text-[10px] text-muted uppercase">{fmtDay(d, { weekday: 'short' }).slice(0, 3)}</span>
                  <span
                    className={`h-8 w-8 rounded-xl flex items-center justify-center text-sm tabular-nums ${
                      today ? 'bg-red-600 text-black font-semibold' : n ? 'bg-raised' : 'text-muted'
                    }`}
                  >
                    {d.getDate()}
                  </span>
                  <span className="text-[10px] text-muted">{n ? n : '·'}</span>
                </div>
              );
            })}
          </div>
          <div className="space-y-1.5">
            {progress.map((p) => (
              <div key={p.l} className="flex items-center gap-2 text-xs">
                <span className="w-12 text-muted">{p.l}</span>
                <div className="flex-1 h-2 rounded-full bg-raised overflow-hidden">
                  <div className="h-full bg-red-500 rounded-full transition-all duration-700" style={{ width: `${p.v.toFixed(1)}%` }} />
                </div>
                <span className="w-10 text-right tabular-nums">{Math.floor(p.v)}%</span>
              </div>
            ))}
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

        <Tile title="Hábitos" icon={Repeat} onOpen={() => go('habits')} className="xl:row-span-2">
          <Big sub="hoy">
            {doneHabits}
            <span className="text-muted text-xl">/{dueHabits.length}</span>
          </Big>
          <div className="mt-2 max-h-[150px] overflow-y-auto">
            <HabitChecks now={now} compact />
          </div>
          <div className="mt-3 w-full">
            <MonthChart habits={habits} habitLog={habitLog} month={new Date(now.getFullYear(), now.getMonth(), 1)} now={now} bare />
          </div>
        </Tile>

        <Tile title="Tareas" icon={ListChecks} onOpen={() => go('tasks')}>
          <Big sub={inbox ? `pendientes · ${inbox} en inbox` : 'pendientes'}>{pending}</Big>
          <ul className="mt-2 space-y-1">
            {topTodos.map((t) => {
              const cat = resolveCat(categories, t.category, t.subcategory);
              return (
                <li key={t.id} className="flex items-center gap-2 text-sm text-muted">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${cat ? cat.dot : 'bg-muted/50'}`} title={cat ? cat.full : 'Sin categoría'} />
                  <span className="truncate flex-1 min-w-0">{t.title}</span>
                  {when(t) && <span className="shrink-0 text-xs text-red-500 capitalize tabular-nums">{when(t)}</span>}
                </li>
              );
            })}
          </ul>
          {inbox > 0 && (
            <p className="mt-1 text-xs text-red-500 inline-flex items-center gap-1">
              <Inbox size={12} /> {inbox} sin clasificar
            </p>
          )}
        </Tile>

        <Tile title="Balance" icon={Compass} onOpen={() => go('balance')} className="col-span-2">
          {lastBalance && balanceAreas.length >= 3 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
              <div>
                <div className="w-full"><Radar areas={balanceAreas} current={lastBalance} previous={prevBalance} /></div>
                <p className="text-center text-xs text-muted -mt-1">
                  {balAvg !== null ? `${balAvg.toFixed(1).replace('.', ',')} de media · ` : ''}hace {daysSince(lastBalance.date, now)} días
                </p>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs mb-1">
                  <span className="text-muted uppercase tracking-wider text-[10px]">Esta semana</span>
                  <span style={{ color: MOOD }}>Ánimo {fmt1(moodAvg)}</span>
                  <span style={{ color: ENERGY }}>Energía {fmt1(energyAvg)}</span>
                </div>
                {moodWeek.some((p) => p.mood != null || p.energy != null) ? (
                  <MoodChart series={moodWeek} mode="week" />
                ) : (
                  <p className="text-sm text-muted py-8 text-center">Sin datos esta semana. Se rellenan en el «Cierre del día».</p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted">Aún sin evaluaciones.</p>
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
        <Tile title="Budget" icon={Wallet} onOpen={() => go('budget')}>
          <Big sub="balance">{eur0(bud.balance)}</Big>
          <p className="mt-1.5 text-sm tabular-nums">
            <span className="text-emerald-400">+{eur0(bud.income)}</span>
            <span className="text-muted"> ingresos · </span>
            <span className="text-red-400">−{eur0(bud.expense)}</span>
            <span className="text-muted"> gastos</span>
          </p>
          <div className="mt-3">
            <div className="flex justify-between text-xs text-muted mb-1">
              <span>Ahorro del mes</span>
              <span className="tabular-nums">{bud.income > 0 ? `${bud.saved >= 0 ? '+' : '−'}${eur0(Math.abs(bud.saved))} (${Math.round(bud.savedPct * 100)}%)` : '—'}</span>
            </div>
            <div className="h-1.5 rounded-full bg-raised overflow-hidden">
              <div className={`h-full rounded-full transition-[width] duration-700 ${bud.saved < 0 ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(Math.max(bud.savedPct, 0), 1) * 100}%` }} />
            </div>
          </div>
        </Tile>
        <Tile title="English" icon={Languages} onOpen={() => go('english')}>
          <Big sub={`/ ${enGoal} min`}>{enWeek.minutes}</Big>
          <div className="mt-3 h-1.5 rounded-full bg-raised overflow-hidden">
            <div className="h-full rounded-full bg-red-500 transition-[width] duration-700" style={{ width: `${enWeek.pct * 100}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted">{enStreak ? `🔥 racha de ${enStreak} ${enStreak === 1 ? 'día' : 'días'}` : 'Sin racha todavía'}</p>
        </Tile>
        <Tile title="Reading List" icon={BookOpen} onOpen={() => go('reading')}>
          {reading.length ? (
            <div className="flex gap-4 h-full min-h-[150px]">
              <BookCover book={reading[0]} className="h-full min-h-[150px] max-h-[230px] w-auto aspect-[2/3] shrink-0 rounded-xl object-cover shadow-md shadow-black/50" />
              <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-widest text-red-500">Leyendo ahora</p>
                  <p className="mt-1 font-medium leading-snug line-clamp-2">{reading[0].title}</p>
                  {reading[0].author && <p className="text-xs text-muted truncate mt-0.5">{reading[0].author}</p>}
                </div>
                <div>
                  <p className="text-sm tabular-nums">{reading[0].page || 0} / {reading[0].pages || '?'} págs · {Math.round(bookPct(reading[0]) * 100)}%</p>
                  <div className="mt-1.5 h-1.5 rounded-full bg-raised overflow-hidden">
                    <div className="h-full rounded-full bg-red-500 transition-[width] duration-700" style={{ width: `${bookPct(reading[0]) * 100}%` }} />
                  </div>
                </div>
                <p className="text-xs text-muted">{reading.length > 1 ? `+${reading.length - 1} más en curso` : '\u00a0'}</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted">Ningún libro en curso.</p>
          )}
        </Tile>
      </div>
    </div>
  );
}
