import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ExternalLink, Repeat, X } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { fmtDay, localDateStamp, startOfDay, fmtLongDay } from '../lib/dates.js';
import { calendarEvents } from '../lib/uni.js';
import { isDone, isDue } from '../lib/habits.js';
import CalendarView from '../components/CalendarView.jsx';
import HabitsPage from '../pages/HabitsPage.jsx';
import { Segmented } from '../components/ui.jsx';
import { AgendaList } from './Parts.jsx';
import { todayItems } from './today.js';

const api = () => window.giroDesktop;
const noop = () => {};
const META = {
  calendar: { title: 'Hoy', icon: CalendarDays, app: 'calendar' },
  habits: { title: 'Hábitos', icon: Repeat, app: 'habits' },
};

// ---------- Widget de escritorio: pequeño y fijo. Al pulsarlo se abre su ventana central ----------
function WidgetShell({ id, children }) {
  const { title, icon: Icon } = META[id];
  return (
    <div className="widget-card text-ink pop-in">
      {/* La zona de arrastre y los botones son hermanos (no anidados): un botón dentro de la zona
          de arrastre deja de recibir clics en Electron tras pasar el ratón por encima */}
      <div className="relative flex items-center gap-2 px-4 pt-3 pb-1.5 shrink-0">
        <div className="drag absolute inset-y-0 left-0 right-12" />
        <Icon size={14} className="text-red-500 pointer-events-none" />
        <span className="text-[11px] uppercase tracking-widest text-muted flex-1 pointer-events-none">{title}</span>
        <button
          onClick={() => api() && api().widgetHide(id)}
          title="Ocultar widget"
          className="relative p-1 rounded-md text-muted hover:text-red-500 transition-colors"
        >
          <X size={14} />
        </button>
      </div>
      <button
        onClick={() => api() && api().panelOpen(id)}
        className="flex-1 min-h-0 flex flex-col items-stretch text-left px-4 pb-3 overflow-hidden hover:bg-white/[0.02] transition-colors"
      >
        {children}
      </button>
    </div>
  );
}

function CalendarWidget() {
  const s = useStore();
  const now = useNow(30000);
  const day = startOfDay(now);
  const items = useMemo(() => todayItems(s, day), [s.fixed, s.subjects, s.exams, s.labs, s.tasks, s.categories, day.getTime()]);
  return (
    <WidgetShell id="calendar">
      <div className="flex items-baseline gap-2 shrink-0">
        <span className="text-3xl font-semibold tabular-nums leading-none">{now.getDate()}</span>
        <span className="text-sm text-red-500 capitalize">{fmtDay(now, { weekday: 'long', month: 'short' })}</span>
      </div>
      <div className="mt-2 flex-1 min-h-0 overflow-y-auto pr-1 widget-scroll">
        <AgendaList items={items} now={now} />
      </div>
    </WidgetShell>
  );
}

function HabitsWidget() {
  const { habits, habitLog } = useStore();
  const now = useNow(30000);
  const today = localDateStamp(now);
  const due = habits.filter((h) => isDue(h, now));
  const done = due.filter((h) => isDone(habitLog, h.id, today)).length;
  const pct = due.length ? Math.round((done / due.length) * 100) : 0;
  return (
    <WidgetShell id="habits">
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
      <p className="mt-2 text-xs text-muted">{due.length ? 'Pulsa para abrir' : 'Hoy no toca ninguno'}</p>
    </WidgetShell>
  );
}

export default function Widget({ id }) {
  return id === 'habits' ? <HabitsWidget /> : <CalendarWidget />;
}

// ---------- Ventana central ----------
function CalendarPanel() {
  const s = useStore();
  const now = useNow(30000);
  const [mode, setMode] = useState('day');
  const day = startOfDay(now);
  const events = useMemo(() => calendarEvents(s.subjects, s.exams, s.assignments, s.labs), [s.subjects, s.exams, s.assignments, s.labs]);
  const planned = s.tasks.filter((t) => (t.status === 'planned' || t.status === 'done') && t.start);
  return (
    <div className="h-full flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-sm text-red-500">{fmtLongDay(now)}</span>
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
  );
}

export function Panel({ id }) {
  const { title, icon: Icon, app } = META[id] || META.calendar;
  const close = () => api() && api().panelClose(id);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="widget-card text-ink pop-in">
      <div className="relative flex items-center gap-2 px-4 pt-3 pb-2 shrink-0">
        <div className="drag absolute inset-y-0 left-0 right-20" />
        <Icon size={15} className="text-red-500 pointer-events-none" />
        <span className="text-[11px] uppercase tracking-widest text-muted flex-1 pointer-events-none">{title}</span>
        <div className="relative flex items-center gap-0.5">
          <button
            onClick={() => {
              api() && api().openMain(app);
              close();
            }}
            title="Abrir en GiroLife"
            className="p-1 rounded-md text-muted hover:text-red-500 transition-colors"
          >
            <ExternalLink size={15} />
          </button>
          <button onClick={close} title="Cerrar (Esc)" className="p-1 rounded-md text-muted hover:text-red-500">
            <X size={16} />
          </button>
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3">
        {id === 'habits' ? <HabitsPage /> : <CalendarPanel />}
      </div>
    </div>
  );
}
