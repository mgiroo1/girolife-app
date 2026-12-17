import { useMemo, useState } from 'react';
import { CalendarClock, Check, ChevronRight, Clock, Moon, Plus, Repeat, X } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { PRIORITIES } from '../lib/constants.js';
import { endOf, fmtDay, fmtTime, isSameDay, startOfDay } from '../lib/dates.js';
import { PALETTE, resolveCat } from '../lib/categories.js';
import { uniBlocksOn } from '../lib/uni.js';
import { dueOnDay, sortTasks, tasksOnDay } from '../lib/selectors.js';
import { fixedOnDay, minToHHMM } from '../lib/fixed.js';
import OccurrenceModal from '../components/OccurrenceModal.jsx';
import UpcomingUni from '../components/UpcomingUni.jsx';
import UpcomingBirthdays from '../components/UpcomingBirthdays.jsx';
import MonthCalendar from '../components/MonthCalendar.jsx';
import ScheduleView from '../components/ScheduleView.jsx';
import TaskEditor from '../components/TaskEditor.jsx';
import { Card, Chip, Segmented } from '../components/ui.jsx';

const MINUTE_FILTERS = [5, 15, 30];

export default function TodayPage({ onCloseDay, onOpenUni, onOpenSocial }) {
  const { tasks, categories, fixed, fixedLog, subjects, exams, labs, actions } = useStore();
  const now = useNow(30000);

  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [mins, setMins] = useState(null);
  const [sort, setSort] = useState('time');
  const [editor, setEditor] = useState(null); // { task, start, key }
  const [occModal, setOccModal] = useState(null); // { occ, key }
  const fixedToday = useMemo(() => fixedOnDay(fixed, anchor), [fixed, anchor]);
  // Agenda del día: bloques fijos/puntuales + exámenes y labs (puntuales, informativos), por hora
  const agenda = useMemo(
    () =>
      [
        ...fixedToday.map((f) => ({ type: 'fixed', f, startMin: f.startMin })),
        ...uniBlocksOn(subjects, exams, labs, anchor).map((u) => ({ type: 'uni', u, startMin: u.startMin })),
      ].sort((a, b) => a.startMin - b.startMin),
    [fixedToday, subjects, exams, labs, anchor],
  );

  const dueList = useMemo(() => dueOnDay(tasks, anchor), [tasks, anchor]);
  const dayList = useMemo(() => sortTasks(tasksOnDay(tasks, anchor), sort), [tasks, anchor, sort]);
  const shortTasks = useMemo(
    () =>
      mins
        ? tasks
            .filter((t) => t.status !== 'done' && t.duration && t.duration <= mins)
            .sort((a, b) => a.duration - b.duration)
        : [],
    [tasks, mins],
  );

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
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Hoy</h1>
        <button
          onClick={() => openNew()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-white px-3 py-1.5 text-sm"
        >
          <Plus size={15} /> Bloque
        </button>
      </div>

      {/* 0. Exámenes y entregas de los próximos 7 días */}
      <UpcomingUni now={now} onOpen={onOpenUni} />
      <UpcomingBirthdays now={now} onOpen={onOpenSocial} />

      {/* 1. Calendario mensual */}
      <MonthCalendar value={anchor} now={now} onPick={setAnchor} />

      {/* 2. Horario ampliado (se abre solo él) */}
      <button
        onClick={() => setScheduleOpen(true)}
        className="w-full flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 text-left active:scale-[0.99] transition-transform"
      >
        <span className="h-10 w-10 rounded-xl bg-red-600/15 text-red-500 flex items-center justify-center shrink-0">
          <CalendarClock size={20} />
        </span>
        <span className="flex-1 font-semibold tracking-widest">SEMANAL</span>
        <ChevronRight size={18} className="text-muted" />
      </button>

      {/* Agenda / Bloques del día: recurrentes y puntuales (casilla solo si el Dictador lo vigila) */}
      {agenda.length > 0 && (
        <Card>
          <h2 className="text-[11px] uppercase tracking-wider text-muted mb-2 flex items-center gap-1.5">
            <Repeat size={12} /> Agenda / Bloques
          </h2>
          <ul className="space-y-1.5">
            {agenda.map((it) => {
              if (it.type === 'uni') {
                const u = it.u;
                const p = PALETTE[u.subject?.color] || PALETTE.slate;
                return (
                  <li key={u.key} className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${p.fixed} ${u.done ? 'opacity-55' : ''}`}>
                    <span className="h-7 w-7 shrink-0 flex items-center justify-center">
                      <span title="Informativo" className="h-2 w-2 rounded-full bg-muted/50" />
                    </span>
                    <button onClick={onOpenUni} className="flex-1 min-w-0 flex items-center gap-3 text-left">
                      <span className="text-xs tabular-nums text-muted w-[84px] shrink-0">
                        {minToHHMM(u.startMin)}–{minToHHMM(u.endMin)}
                      </span>
                      <span className={`flex-1 min-w-0 truncate text-sm ${u.done ? 'line-through text-muted' : ''}`}>
                        {u.subject ? `${u.subject.code} · ` : ''}
                        {u.name}
                      </span>
                      <span className="text-[10px] uppercase tracking-wide border border-current rounded-full px-1.5 py-0.5 shrink-0 opacity-80">
                        {u.kind === 'exam' ? 'Examen' : 'Lab'}
                      </span>
                      <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${p.dot}`} />
                    </button>
                  </li>
                );
              }
              const f = it.f;
              const cat = resolveCat(categories, f.category, f.subcategory);
              const rec = fixedLog.find((r) => r.fixedId === f.id && r.date === f.occKey);
              const markable = f.track && !f.cancelled;
              const dueNow = markable && !rec && new Date(f.end) <= now;
              const future = startOfDay(anchor) > startOfDay(now);
              return (
                <li
                  key={`${f.id}-${f.occKey}`}
                  className={`flex items-center gap-3 rounded-xl border border-dashed px-3 py-2 ${
                    cat ? cat.fixed : 'border-line'
                  } ${f.cancelled ? 'opacity-55' : ''}`}
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(135deg, rgb(var(--c-ink) / 0.05) 0 6px, transparent 6px 12px)',
                  }}
                >
                  {/* Hueco fijo a la izquierda: misma alineación con o sin casilla */}
                  <span className="h-7 w-7 shrink-0 flex items-center justify-center">
                    {markable ? (
                      <button
                        onClick={() => (rec ? actions.undoFixed(f.id, f.occKey) : actions.completeFixed(f.id, f.occKey))}
                        disabled={future && !rec}
                        aria-label={rec ? 'Quitar la marca' : 'Marcar como hecho'}
                        className={`h-7 w-7 rounded-full border-2 flex items-center justify-center disabled:opacity-40 ${
                          rec?.status === 'done'
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : rec?.status === 'failed'
                              ? 'bg-red-600 border-red-600 text-white'
                              : 'border-ink/60 bg-bg/40 hover:border-emerald-500'
                        }`}
                      >
                        {rec?.status === 'done' && <Check size={15} />}
                        {rec?.status === 'failed' && <X size={15} />}
                      </button>
                    ) : (
                      <span
                        title={f.cancelled ? 'Cancelado' : 'Informativo: no requiere confirmación'}
                        className="h-2 w-2 rounded-full bg-muted/50"
                      />
                    )}
                  </span>
                  <button onClick={() => setOccModal({ occ: f, key: `${f.id}-${f.occKey}` })} className="flex-1 min-w-0 flex items-center gap-3 text-left">
                    <span className="text-xs tabular-nums text-muted w-[84px] shrink-0">
                      {minToHHMM(f.startMin)}–{minToHHMM(f.endMin)}
                    </span>
                    <span
                      className={`flex-1 min-w-0 truncate text-sm ${
                        rec?.status === 'done' || f.cancelled ? 'line-through text-muted' : ''
                      }`}
                    >
                      {f.title}
                    </span>
                    {dueNow && <span className="text-xs text-red-500 font-medium shrink-0">Vencida</span>}
                    {cat && <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${cat.dot}`} />}
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {/* 3b. Tareas con fecha límite ese día, sin hora */}
      {dueList.length > 0 && (
        <Card>
          <h2 className="text-[11px] uppercase tracking-wider text-muted mb-2">Para este día · sin hora</h2>
          <ul className="space-y-1.5">
            {dueList.map((t) => (
              <li key={t.id} className="flex items-center gap-3">
                <button
                  onClick={() => actions.completeTask(t.id)}
                  aria-label="Marcar hecha"
                  className="h-6 w-6 shrink-0 rounded-full border border-line hover:border-emerald-500"
                />
                <button onClick={() => openEdit(t)} className="flex-1 min-w-0 text-left text-sm truncate">
                  {t.title}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* 4. Lista del día seleccionado */}
      <Card>
        <div className="flex items-center justify-between gap-2 mb-2">
          <h2 className="text-sm font-semibold capitalize">
            {isSameDay(anchor, now)
              ? 'Tareas de hoy'
              : `Tareas · ${fmtDay(anchor, { weekday: 'long', day: 'numeric', month: 'short' })}`}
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
              const cat = resolveCat(categories, t.category, t.subcategory);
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
                  {cat && <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${cat.dot}`} title={cat.full} />}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nada planificado este día.</p>
        )}
      </Card>

      {/* 3. Tengo X minutos */}
      <div className="flex flex-wrap items-center gap-2">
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
                  <span className="text-xs text-muted">
                    {t.status === 'inbox' ? 'Inbox' : t.status === 'todo' ? 'Tareas' : fmtTime(t.start)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Nada tan corto pendiente. Sin excusas, entonces.</p>
          )}
        </Card>
      )}

      {/* 5. Cierre del día, abajo del todo */}
      <button
        onClick={onCloseDay}
        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-red-500/50 text-red-500 py-3 font-medium"
      >
        <Moon size={17} /> Cierre del día
      </button>

      {scheduleOpen && (
        <ScheduleView
          tasks={tasks}
          fixed={fixed}
          now={now}
          anchor={anchor}
          setAnchor={setAnchor}
          onClose={() => setScheduleOpen(false)}
          onSlot={(d) => openNew(d)}
          onTask={openEdit}
          onFixed={(f) => setOccModal({ occ: f, key: `${f.id}-${f.occKey}` })}
          onNew={() => openNew()}
        />
      )}
      {editor && (
        <TaskEditor key={editor.key} task={editor.task} initialStart={editor.start} onClose={() => setEditor(null)} />
      )}
      {occModal && <OccurrenceModal key={occModal.key} occ={occModal.occ} onClose={() => setOccModal(null)} />}
    </div>
  );
}
