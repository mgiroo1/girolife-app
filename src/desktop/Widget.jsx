import { useMemo, useState } from 'react';
import { CalendarDays, ChevronDown, ExternalLink, Repeat, X } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { fmtDay, startOfDay } from '../lib/dates.js';
import { calendarEvents } from '../lib/uni.js';
import { isDone, isDue } from '../lib/habits.js';
import { localDateStamp } from '../lib/dates.js';
import CalendarView from '../components/CalendarView.jsx';
import HabitsPage from '../pages/HabitsPage.jsx';
import { Segmented } from '../components/ui.jsx';
import { AgendaList } from './Parts.jsx';
import { todayItems } from './today.js';

const api = () => window.giroDesktop;
const noop = () => {};

function Shell({ id, title, icon: Icon, expanded, setExpanded, children, big }) {
  const toggle = (v) => {
    setExpanded(v);
    api() && api().widgetSetExpanded(id, v);
  };
  return (
    <div className="widget-card text-ink pop-in">
      <div className="drag flex items-center gap-2 px-4 pt-3 pb-1.5 shrink-0">
        <Icon size={14} className="text-red-500" />
        <span className="text-[11px] uppercase tracking-widest text-muted flex-1">{title}</span>
        <div className="no-drag flex items-center gap-0.5">
          {expanded && (
            <>
              <button onClick={() => api() && api().openMain(id === 'habits' ? 'habits' : 'calendar')} title="Abrir en GiroLife" className="p-1 rounded-md text-muted hover:text-red-500">
                <ExternalLink size={14} />
              </button>
              <button onClick={() => toggle(false)} title="Plegar" className="p-1 rounded-md text-muted hover:text-red-500">
                <ChevronDown size={15} />
              </button>
            </>
          )}
          <button onClick={() => api() && api().widgetHide(id)} title="Ocultar widget" className="p-1 rounded-md text-muted hover:text-red-500">
            <X size={14} />
          </button>
        </div>
      </div>
      {expanded ? (
        <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3">{big}</div>
      ) : (
        <button onClick={() => toggle(true)} className="flex-1 min-h-0 text-left px-4 pb-3 overflow-hidden hover:bg-white/[0.02] transition-colors">
          {children}
        </button>
      )}
    </div>
  );
}

function CalendarWidget() {
  const s = useStore();
  const now = useNow(30000);
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState('day');
  const day = startOfDay(now);
  const items = useMemo(() => todayItems(s, day), [s.fixed, s.subjects, s.exams, s.labs, s.tasks, s.categories, day.getTime()]);
  const events = useMemo(
    () => calendarEvents(s.subjects, s.exams, s.assignments, s.labs),
    [s.subjects, s.exams, s.assignments, s.labs],
  );
  const planned = s.tasks.filter((t) => (t.status === 'planned' || t.status === 'done') && t.start);

  return (
    <Shell
      id="calendar"
      title="Hoy"
      icon={CalendarDays}
      expanded={expanded}
      setExpanded={setExpanded}
      big={
        <div className="h-full flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-red-500 capitalize">{fmtDay(now, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { v: 'day', l: 'Día' },
                { v: 'week', l: 'Semana' },
              ]}
            />
          </div>
          <div className="flex-1 min-h-0">
            <CalendarView
              tasks={planned}
              fixed={s.fixed}
              events={events}
              mode={mode}
              anchor={day}
              now={now}
              onSlot={noop}
              onTask={noop}
              onFixed={noop}
              onPickDay={noop}
            />
          </div>
        </div>
      }
    >
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-semibold tabular-nums leading-none">{now.getDate()}</span>
        <span className="text-sm text-red-500 capitalize">{fmtDay(now, { weekday: 'long', month: 'short' })}</span>
      </div>
      <div className="mt-2">
        <AgendaList items={items} now={now} limit={3} />
      </div>
    </Shell>
  );
}

function HabitsWidget() {
  const { habits, habitLog } = useStore();
  const now = useNow(30000);
  const [expanded, setExpanded] = useState(false);
  const today = localDateStamp(now);
  const due = habits.filter((h) => isDue(h, now));
  const done = due.filter((h) => isDone(habitLog, h.id, today)).length;
  const pct = due.length ? Math.round((done / due.length) * 100) : 0;
  return (
    <Shell
      id="habits"
      title="Hábitos"
      icon={Repeat}
      expanded={expanded}
      setExpanded={setExpanded}
      big={
        <div className="-mx-3">
          <HabitsPage />
        </div>
      }
    >
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-semibold tabular-nums leading-none">
          {done}
          <span className="text-muted text-xl">/{due.length}</span>
        </span>
        <span className="text-sm text-red-500">hoy</span>
      </div>
      <div className="mt-3 h-1.5 rounded-full bg-raised overflow-hidden">
        <div className="h-full bg-red-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">{due.length ? 'Pulsa para marcarlos' : 'Hoy no toca ninguno'}</p>
    </Shell>
  );
}

export default function Widget({ id }) {
  if (id === 'habits') return <HabitsWidget />;
  return <CalendarWidget />;
}
