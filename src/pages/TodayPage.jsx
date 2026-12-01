import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Clock, Moon, Plus } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { CATEGORIES, CATEGORY_KEYS, PRIORITIES } from '../lib/constants.js';
import { addDays, endOf, fmtDay, fmtTime, isSameDay, startOfDay, startOfWeek } from '../lib/dates.js';
import { sortTasks } from '../lib/selectors.js';
import CalendarView from '../components/CalendarView.jsx';
import TaskEditor from '../components/TaskEditor.jsx';
import { Card, Chip } from '../components/ui.jsx';

const MINUTE_FILTERS = [5, 15, 30];

function Segmented({ value, onChange, options }) {
  return (
    <div className="inline-flex rounded-xl border border-line bg-raised p-0.5">
      {options.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          className={`px-3 py-1 text-sm rounded-[10px] ${value === o.v ? 'bg-red-600 text-white' : 'text-muted'}`}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

export default function TodayPage({ onCloseDay }) {
  const { tasks, actions } = useStore();
  const now = useNow(30000);

  const [mode, setMode] = useState('day');
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [cats, setCats] = useState(CATEGORY_KEYS);
  const [mins, setMins] = useState(null);
  const [sort, setSort] = useState('time');
  const [editor, setEditor] = useState(null); // { task, start, key }

  const toggleCat = (k) => setCats((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]));

  const visible = useMemo(
    () => tasks.filter((t) => (t.status === 'planned' || t.status === 'done') && t.start && cats.includes(t.category)),
    [tasks, cats],
  );
  const dayList = useMemo(
    () =>
      sortTasks(
        visible.filter((t) => isSameDay(new Date(t.start), anchor)),
        sort,
      ),
    [visible, anchor, sort],
  );
  const shortTasks = useMemo(
    () =>
      mins
        ? tasks
            .filter(
              (t) =>
                t.status !== 'done' && t.duration && t.duration <= mins && (!t.category || cats.includes(t.category)),
            )
            .sort((a, b) => a.duration - b.duration)
        : [],
    [tasks, mins, cats],
  );

  const step = mode === 'week' ? 7 : 1;
  const weekStart = startOfWeek(anchor);
  const label =
    mode === 'week'
      ? `${weekStart.getDate()} – ${addDays(weekStart, 6).getDate()} ${fmtDay(addDays(weekStart, 6), { month: 'long' })}`
      : fmtDay(anchor, { weekday: 'long', day: 'numeric', month: 'long' });

  const openNew = (start) => {
    let s = start;
    if (!s) {
      s = new Date(anchor);
      if (isSameDay(anchor, now)) s.setHours(now.getHours() + 1, 0, 0, 0);
      else s.setHours(9, 0, 0, 0);
    }
    setEditor({ task: null, start: s.toISOString(), key: Date.now() });
  };
  const openEdit = (t) => setEditor({ task: t, start: null, key: t.id });

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Hoy</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={onCloseDay}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/50 text-red-500 px-3 py-1.5 text-sm"
          >
            <Moon size={15} /> Cierre del día
          </button>
          <button
            onClick={() => openNew()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-white px-3 py-1.5 text-sm"
          >
            <Plus size={15} /> Bloque
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button onClick={() => setAnchor(addDays(anchor, -step))} className="p-2 rounded-lg hover:bg-raised" aria-label="Anterior">
            <ChevronLeft size={18} />
          </button>
          <button onClick={() => setAnchor(startOfDay(new Date()))} className="px-3 py-1 text-sm rounded-lg border border-line">
            Hoy
          </button>
          <button onClick={() => setAnchor(addDays(anchor, step))} className="p-2 rounded-lg hover:bg-raised" aria-label="Siguiente">
            <ChevronRight size={18} />
          </button>
          <span className="ml-2 text-sm font-medium capitalize">{label}</span>
        </div>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { v: 'day', l: 'Día' },
            { v: 'week', l: 'Semana' },
          ]}
        />
      </div>

      {/* Filtros rápidos */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORY_KEYS.map((k) => (
          <Chip key={k} active={cats.includes(k)} activeClass={CATEGORIES[k].chip} onClick={() => toggleCat(k)}>
            {CATEGORIES[k].label}
          </Chip>
        ))}
        <span className="mx-1 h-5 w-px bg-line" />
        <span className="text-xs text-muted inline-flex items-center gap-1">
          <Clock size={13} /> Tengo
        </span>
        {MINUTE_FILTERS.map((m) => (
          <Chip key={m} active={mins === m} onClick={() => setMins(mins === m ? null : m)}>
            {m}m
          </Chip>
        ))}
      </div>

      {mins && (
        <Card>
          <h2 className="text-sm font-semibold mb-2">Con {mins} minutos puedes hacer:</h2>
          {shortTasks.length ? (
            <ul className="divide-y divide-line">
              {shortTasks.map((t) => (
                <li key={t.id} className="flex items-center gap-2 py-2">
                  <button
                    onClick={() => actions.completeTask(t.id)}
                    aria-label="Marcar hecha"
                    className="h-6 w-6 rounded-full border border-line flex items-center justify-center hover:border-emerald-500"
                  >
                    <Check size={13} className="text-muted" />
                  </button>
                  <span className="flex-1 min-w-0 truncate text-sm">{t.title}</span>
                  <span className="text-xs text-muted">{t.duration} min</span>
                  <span className="text-xs text-muted">{t.status === 'inbox' ? 'Inbox' : t.start && fmtTime(t.start)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Nada tan corto pendiente. Sin excusas, entonces.</p>
          )}
        </Card>
      )}

      <CalendarView
        tasks={visible}
        mode={mode}
        anchor={anchor}
        now={now}
        onSlot={(d) => openNew(d)}
        onTask={openEdit}
        onPickDay={(d) => {
          setAnchor(d);
          if (mode === 'week') setMode('day');
        }}
      />

      {/* Lista del día */}
      <Card>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold capitalize">
            {isSameDay(anchor, now) ? 'Tareas de hoy' : `Tareas · ${fmtDay(anchor, { weekday: 'long', day: 'numeric', month: 'short' })}`}
          </h2>
          <Segmented
            value={sort}
            onChange={setSort}
            options={[
              { v: 'time', l: 'Hora' },
              { v: 'priority', l: 'Prioridad' },
            ]}
          />
        </div>
        {dayList.length ? (
          <ul className="divide-y divide-line">
            {dayList.map((t) => {
              const done = t.status === 'done';
              const overdue = !done && endOf(t) <= now;
              const cat = CATEGORIES[t.category];
              const prio = PRIORITIES.find((p) => p.v === t.priority);
              return (
                <li key={t.id} className="flex items-center gap-3 py-2.5">
                  <button
                    onClick={() => (done ? actions.updateTask(t.id, { status: 'planned' }) : actions.completeTask(t.id))}
                    aria-label={done ? 'Reabrir' : 'Marcar hecha'}
                    className={`h-6 w-6 shrink-0 rounded-full border flex items-center justify-center ${
                      done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-line hover:border-emerald-500'
                    }`}
                  >
                    {done && <Check size={14} />}
                  </button>
                  <button onClick={() => openEdit(t)} className="flex-1 min-w-0 text-left">
                    <div className={`text-sm truncate ${done ? 'line-through text-muted' : ''}`}>{t.title}</div>
                    <div className="text-xs text-muted flex items-center gap-2">
                      <span>
                        {fmtTime(t.start)}
                        {t.duration ? ` · ${t.duration} min` : ''}
                      </span>
                      {overdue && <span className="text-red-500 font-medium">Vencida</span>}
                      {!done && t.priority === 1 && <span className="text-red-500">{prio.l}</span>}
                      {t.postponedCount > 0 && <span>↻ {t.postponedCount}</span>}
                    </div>
                  </button>
                  {cat && <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${cat.dot}`} title={cat.label} />}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nada planificado este día (con los filtros actuales).</p>
        )}
      </Card>

      {editor && (
        <TaskEditor key={editor.key} task={editor.task} initialStart={editor.start} onClose={() => setEditor(null)} />
      )}
    </div>
  );
}
