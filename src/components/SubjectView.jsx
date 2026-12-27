import { useMemo, useState } from 'react';
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Pencil, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { useMedia } from '../hooks/useMedia.js';
import { addDays, fmtDay, fmtDayLongComma, fmtMonthYear, fmtTime, isSameDay, localDateStamp, startOfWeek } from '../lib/dates.js';
import { countdown, fmtGrade, fmtNum, gradeColor } from '../lib/uni.js';
import { minToHHMM } from '../lib/fixed.js';
import GradeSummary from './GradeSummary.jsx';
import EvalEditor from './EvalEditor.jsx';
import { SubjectEditor, subjectPalette } from './SubjectEditor.jsx';
import { ConfirmButton, Field, Modal, Segmented, inputCls } from './ui.jsx';
import TaskEditor from './TaskEditor.jsx';

const when = (iso) => `${fmtDay(iso, { weekday: 'short', day: 'numeric', month: 'short' })} · ${fmtTime(iso)}`;
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const byDate = (f) => (a, b) => new Date(f(a)) - new Date(f(b));

// Nota con color según su valor (rojo < 5, de naranja a verde hacia el 10) y siempre 2 decimales
function Grade({ value }) {
  return (
    <span className="text-lg font-bold tabular-nums" style={{ color: gradeColor(value) }}>
      {fmtGrade(value)}
    </span>
  );
}

const addBtn = 'inline-flex items-center gap-1.5 rounded-xl border border-line bg-raised px-3 py-2 text-sm';
// Los elementos se ordenan SOLO por fecha: al marcar uno como hecho no cambia de sitio.

// ---------- Exámenes ----------
function ExamsTab({ subject }) {
  const { exams } = useStore();
  const now = useNow(60000);
  const [editor, setEditor] = useState(null);
  const list = useMemo(() => exams.filter((e) => e.subjectId === subject.id).sort(byDate((e) => e.date)), [exams, subject.id]);
  return (
    <div className="space-y-3">
      <button onClick={() => setEditor({ item: null, key: Date.now() })} className={addBtn}>
        <Plus size={15} /> Examen
      </button>
      {list.length ? (
        <ul className="rounded-2xl border border-line bg-surface divide-y divide-line">
          {list.map((e) => (
            <li key={e.id}>
              <button onClick={() => setEditor({ item: e, key: e.id })} className="w-full text-left px-4 py-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{e.name}</div>
                  <div className="text-xs text-muted">
                    {when(e.date)}{e.endMin != null ? `–${minToHHMM(e.endMin)}` : ''}
                    {e.weight != null ? ` · ${fmtNum(e.weight)}%` : ''}
                    {e.minGrade != null ? ` · mín. ${fmtGrade(e.minGrade)}` : ''}
                  </div>
                </div>
                {e.grade != null ? (
                  <Grade value={e.grade} />
                ) : (
                  <span className="text-xs rounded-full border border-line px-2 py-1 text-muted whitespace-nowrap">{countdown(e.date, now)}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Sin exámenes. Añade el primero.</p>
      )}
      {editor && <EvalEditor key={editor.key} kind="exam" subject={subject} item={editor.item} onClose={() => setEditor(null)} />}
    </div>
  );
}

// ---------- Entregas ----------
function AssignmentsTab({ subject }) {
  const { assignments, actions } = useStore();
  const now = useNow(60000);
  const [editor, setEditor] = useState(null);
  const list = useMemo(() => assignments.filter((a) => a.subjectId === subject.id).sort(byDate((a) => a.due)), [assignments, subject.id]);
  return (
    <div className="space-y-3">
      <button onClick={() => setEditor({ item: null, key: Date.now() })} className={addBtn}>
        <Plus size={15} /> Entrega
      </button>
      {list.length ? (
        <ul className="rounded-2xl border border-line bg-surface divide-y divide-line">
          {list.map((a) => {
            const done = a.status === 'delivered';
            const overdue = !done && new Date(a.due) <= now;
            return (
              <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                <button
                  onClick={() => (done ? actions.undeliverAssignment(a.id) : actions.deliverAssignment(a.id))}
                  aria-label={done ? 'Marcar pendiente' : 'Marcar entregada'}
                  className={`h-6 w-6 shrink-0 rounded-full border flex items-center justify-center transition-all duration-200 active:scale-90 ${
                    done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-line hover:border-emerald-500'
                  }`}
                >
                  {done && <Check size={14} />}
                </button>
                <button onClick={() => setEditor({ item: a, key: a.id })} className="flex-1 min-w-0 text-left">
                  <div className={`text-sm font-medium truncate ${done ? 'line-through text-muted' : ''}`}>{a.name}</div>
                  <div className="text-xs text-muted flex flex-wrap items-center gap-x-2">
                    <span>{when(a.due)}</span>
                    {a.weight != null && <span>{fmtNum(a.weight)}%</span>}
                    {a.minGrade != null && <span>mín. {fmtGrade(a.minGrade)}</span>}
                    {a.track && (
                      <span className="inline-flex items-center gap-0.5 text-red-500">
                        <ShieldAlert size={12} /> vigilada
                      </span>
                    )}
                  </div>
                </button>
                {a.grade != null ? (
                  <Grade value={a.grade} />
                ) : done ? null : (
                  <span className={`text-xs rounded-full border px-2 py-1 whitespace-nowrap ${overdue ? 'border-red-500 text-red-500' : 'border-line text-muted'}`}>
                    {overdue ? 'Vencida' : countdown(a.due, now)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted">Sin entregas. Añade la primera.</p>
      )}
      {editor && <EvalEditor key={editor.key} kind="assignment" subject={subject} item={editor.item} onClose={() => setEditor(null)} />}
    </div>
  );
}

// ---------- Lab ----------
function LabsTab({ subject }) {
  const { labs, actions } = useStore();
  const now = useNow(60000);
  const [editor, setEditor] = useState(null);
  const list = useMemo(() => labs.filter((l) => l.subjectId === subject.id).sort(byDate((l) => l.date)), [labs, subject.id]);
  return (
    <div className="space-y-3">
      <button onClick={() => setEditor({ item: null, key: Date.now() })} className={addBtn}>
        <Plus size={15} /> Lab
      </button>
      {list.length ? (
        <ul className="rounded-2xl border border-line bg-surface divide-y divide-line">
          {list.map((l) => (
            <li key={l.id} className="flex items-center gap-3 px-4 py-3">
              <button
                onClick={() => actions.saveLab({ ...l, done: !l.done })}
                aria-label={l.done ? 'Marcar pendiente' : 'Marcar realizado'}
                className={`h-6 w-6 shrink-0 rounded-full border flex items-center justify-center transition-all duration-200 active:scale-90 ${
                  l.done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-line hover:border-emerald-500'
                }`}
              >
                {l.done && <Check size={14} />}
              </button>
              <button onClick={() => setEditor({ item: l, key: l.id })} className="flex-1 min-w-0 text-left">
                <div className={`text-sm font-medium truncate ${l.done ? 'line-through text-muted' : ''}`}>{l.name}</div>
                <div className="text-xs text-muted">
                  {when(l.date)}{l.endMin != null ? `–${minToHHMM(l.endMin)}` : ''}
                  {l.weight != null ? ` · ${fmtNum(l.weight)}%` : ''}
                  {l.minGrade != null ? ` · mín. ${fmtGrade(l.minGrade)}` : ''}
                </div>
              </button>
              {l.grade != null ? (
                <Grade value={l.grade} />
              ) : l.done ? null : (
                <span className="text-xs rounded-full border border-line px-2 py-1 text-muted whitespace-nowrap">{countdown(l.date, now)}</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Sin sesiones de lab. Añade la primera.</p>
      )}
      {editor && <EvalEditor key={editor.key} kind="lab" subject={subject} item={editor.item} onClose={() => setEditor(null)} />}
    </div>
  );
}

// ---------- Temario ----------
const LEVELS = [
  { v: 0, l: 'Sin empezar', on: 'bg-raised text-ink border-ink/40' },
  { v: 1, l: 'Estudiando', on: 'bg-amber-500/20 text-amber-500 border-amber-500/60' },
  { v: 2, l: 'Estudiado', on: 'bg-emerald-500/20 text-emerald-500 border-emerald-500/60' },
];

export const topicProgress = (topics) =>
  topics.length ? Math.round((topics.reduce((s, t) => s + t.level / 2, 0) / topics.length) * 100) : 0;

// Programar un tema del temario como bloque de estudio en el calendario
const DURATIONS = [{ m: 30, l: '30 min' }, { m: 60, l: '1 h' }, { m: 90, l: '1 h 30' }, { m: 120, l: '2 h' }];
function ScheduleTopicModal({ subject, topic, onClose }) {
  const { actions, categories } = useStore();
  const uni = categories.find((c) => c.id === 'uni') || categories[0];
  const study = uni?.subs?.find((x) => /estudio/i.test(x.label)) || null;
  const [title, setTitle] = useState(`${subject.code || subject.name} · ${topic.name}`);
  const [category, setCategory] = useState(uni?.id ?? null);
  const [sub, setSub] = useState(study?.id ?? '');
  const [date, setDate] = useState(localDateStamp(new Date()));
  const [time, setTime] = useState('10:00');
  const [duration, setDuration] = useState(60);
  const cat = categories.find((c) => c.id === category);
  const ok = title.trim() && category && /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time) && duration > 0;
  const save = () => {
    if (!ok) return;
    actions.createTask({
      title: title.trim(),
      category,
      subcategory: sub || null,
      start: new Date(`${date}T${time}:00`).toISOString(),
      duration: Number(duration),
      priority: 2,
      topicId: topic.id,
      subjectId: subject.id,
    });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="Programar en calendario">
      <div className="space-y-3">
        <Field label="Título">
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} aria-label="Título del bloque" className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Categoría">
            <select value={category ?? ''} onChange={(e) => { setCategory(e.target.value); setSub(''); }} aria-label="Categoría" className={inputCls}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </Field>
          <Field label="Subcategoría">
            <select value={sub} onChange={(e) => setSub(e.target.value)} aria-label="Subcategoría" className={inputCls}>
              <option value="">—</option>
              {(cat?.subs || []).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
          </Field>
          <Field label="Fecha"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Fecha" className={inputCls} /></Field>
          <Field label="Hora de inicio"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Hora" className={inputCls} /></Field>
        </div>
        <Field label="Duración">
          <div className="flex flex-wrap gap-1.5 items-center">
            {DURATIONS.map((d) => (
              <button key={d.m} type="button" onClick={() => setDuration(d.m)} className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${duration === d.m ? 'bg-red-600 border-red-600 text-white' : 'bg-raised border-line text-muted hover:text-ink'}`}>{d.l}</button>
            ))}
            <span className="inline-flex items-center gap-1 text-sm text-muted">
              <input type="number" min="5" step="5" value={duration} onChange={(e) => setDuration(Number(e.target.value))} aria-label="Minutos" className="w-20 rounded-xl bg-raised border border-line px-2 py-1.5 text-ink" /> min
            </span>
          </div>
        </Field>
        <button disabled={!ok} onClick={save} className="w-full rounded-xl bg-red-600 text-white py-2.5 font-medium disabled:opacity-40">Programar</button>
      </div>
    </Modal>
  );
}

function TopicsTab({ subject }) {
  const { topics, tasks, actions } = useStore();
  const [sched, setSched] = useState(null); // tema que se está programando
  const [editTask, setEditTask] = useState(null);
  const now = useNow(60000);
  // Próximo bloque de estudio pendiente por tema
  const nextBlock = useMemo(() => {
    const m = new Map();
    tasks
      .filter((t) => t.topicId && t.status !== 'done' && t.start)
      .sort((a, b) => new Date(a.start) - new Date(b.start))
      .forEach((t) => { if (!m.has(t.topicId)) m.set(t.topicId, t); });
    return m;
  }, [tasks]);
  // Tiempo y sesiones completadas por tema
  const studied = useMemo(() => {
    const m = new Map();
    tasks.filter((t) => t.topicId && t.status === 'done').forEach((t) => {
      const c = m.get(t.topicId) || { min: 0, n: 0 };
      c.min += Number(t.duration) || 0; c.n += 1; m.set(t.topicId, c);
    });
    return m;
  }, [tasks]);
  const fmtStudy = (c) => {
    const h = Math.floor(c.min / 60), mm = c.min % 60;
    const t = h && mm ? `${h}h ${String(mm).padStart(2, '0')}` : h ? `${h}h` : `${mm} min`;
    return `${t} · ${c.n} ses.`;
  };
  const [name, setName] = useState('');
  const list = topics.filter((t) => t.subjectId === subject.id);
  const pct = topicProgress(list);
  const add = () => {
    // Se pueden pegar varios temas separados por saltos de línea o punto y coma
    const names = name.split(/[\n;]+/).map((x) => x.trim()).filter(Boolean);
    if (!names.length) return;
    actions.addTopics(subject.id, names);
    setName('');
  };
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-end justify-between mb-2">
          <span className="text-sm font-semibold">Progreso del temario</span>
          <span className="text-2xl font-bold tabular-nums">{pct}%</span>
        </div>
        <div className="h-2.5 rounded-full bg-raised overflow-hidden">
          <div className="h-full rounded-full bg-red-500 transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-xs text-muted mt-2">
          {list.filter((t) => t.level === 2).length} estudiados · {list.filter((t) => t.level === 1).length} estudiando ·{' '}
          {list.filter((t) => t.level === 0).length} sin empezar
        </p>
      </div>

      <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder="Tema nuevo (varios con «;»)"
          className={inputCls}
        />
        <button onClick={add} aria-label="Añadir tema" className="shrink-0 rounded-xl bg-red-600 text-white px-3">
          <Plus size={18} />
        </button>
      </div>

      {list.length ? (
        <ul className="rounded-2xl border border-line bg-surface divide-y divide-line">
          {list.map((t) => (
            <li key={t.id} className="px-4 py-3 space-y-2">
              <div className="flex items-center gap-2">
                <span className="flex-1 min-w-0 text-sm font-medium break-words">{t.name}</span>
                {studied.get(t.id) && studied.get(t.id).n > 0 && (
                  <span title="Tiempo y sesiones completadas" className="shrink-0 text-[11px] text-muted tabular-nums">{fmtStudy(studied.get(t.id))}</span>
                )}
                {nextBlock.get(t.id) && (
                  <button
                    onClick={() => setEditTask(nextBlock.get(t.id))}
                    title="Editar el bloque de estudio"
                    className="shrink-0 rounded-full border border-red-500/40 bg-red-600/10 px-2.5 py-0.5 text-[11px] text-red-400 tabular-nums hover:bg-red-600/20"
                  >
                    {fmtDay(nextBlock.get(t.id).start, { weekday: 'short', day: 'numeric' }).replace(/\.$/, '')} · {fmtTime(nextBlock.get(t.id).start)}
                  </button>
                )}
                <button onClick={() => setSched(t)} aria-label={`Programar ${t.name} en calendario`} title="Programar en calendario" className="shrink-0 rounded-lg border border-line p-1.5 text-muted hover:text-red-500 hover:border-red-500/50">
                  <CalendarPlus size={13} />
                </button>
                <ConfirmButton
                  icon={<Trash2 size={13} />}
                  confirmLabel="¿Borrar?"
                  onConfirm={() => actions.deleteTopic(t.id)}
                  className="!px-2 !py-1.5"
                >
                  <span className="sr-only">Borrar {t.name}</span>
                </ConfirmButton>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {LEVELS.map((l) => (
                  <button
                    key={l.v}
                    onClick={() => actions.setTopic(t.id, { level: l.v })}
                    className={`rounded-lg border py-1.5 text-xs transition-all duration-200 ease-out active:scale-95 ${t.level === l.v ? `${l.on} font-semibold scale-[1.03]` : 'border-line text-muted hover:border-muted/60'}`}
                  >
                    {l.l}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Sin temas. Añade los de la asignatura para seguir tu progreso.</p>
      )}
      {sched && <ScheduleTopicModal subject={subject} topic={sched} onClose={() => setSched(null)} />}
      {editTask && <TaskEditor key={editTask.id} task={editTask} initialStart={null} onClose={() => setEditTask(null)} />}
    </div>
  );
}

// ---------- Calendario de la asignatura ----------
const KIND_DOT = { exam: 'bg-rose-500', lab: 'bg-sky-500', assignment: 'bg-amber-500' };
const KIND_NAME = { exam: 'Examen', lab: 'Lab', assignment: 'Entrega' };
const WD = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

function SubjectCalendar({ subject }) {
  const { exams, labs, assignments } = useStore();
  const now = useNow(60000);
  const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [sel, setSel] = useState(() => new Date(now));
  const events = useMemo(() => {
    const e = [];
    exams.filter((x) => x.subjectId === subject.id).forEach((x) => e.push({ kind: 'exam', name: x.name, at: x.date, done: x.grade != null }));
    labs.filter((x) => x.subjectId === subject.id).forEach((x) => e.push({ kind: 'lab', name: x.name, at: x.date, done: !!x.done }));
    assignments.filter((x) => x.subjectId === subject.id).forEach((x) => e.push({ kind: 'assignment', name: x.name, at: x.due, done: x.status === 'delivered' }));
    return e.sort(byDate((x) => x.at));
  }, [exams, labs, assignments, subject.id]);
  const byDay = useMemo(() => {
    const m = new Map();
    events.forEach((x) => {
      const k = dayKey(new Date(x.at));
      m.set(k, [...(m.get(k) || []), x]);
    });
    return m;
  }, [events]);

  const daysIn = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const offset = (cursor.getDay() + 6) % 7;
  const weeks = Math.ceil((offset + daysIn) / 7);
  const gridStart = startOfWeek(cursor);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
  const shift = (n) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
  const dayEvents = byDay.get(dayKey(sel)) || [];
  const next = events.filter((x) => new Date(x.at) >= now && !x.done).slice(0, 3);

  return (
    <div className="rounded-2xl border border-line bg-surface p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] uppercase tracking-wider text-muted">Calendario</h2>
        <div className="flex items-center gap-1">
          <button onClick={() => shift(-1)} aria-label="Mes anterior" className="p-1.5 rounded-lg text-muted hover:text-ink">
            <ChevronLeft size={16} />
          </button>
          <button
            onClick={() => {
              setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
              setSel(new Date(now));
            }}
            className="text-sm font-semibold min-w-[120px] text-center"
          >
            {fmtMonthYear(cursor)}
          </button>
          <button onClick={() => shift(1)} aria-label="Mes siguiente" className="p-1.5 rounded-lg text-muted hover:text-ink">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div>
        <div className="grid grid-cols-7 text-center text-[10px] text-muted mb-0.5">
          {WD.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {cells.map((d) => {
            const inMonth = d.getMonth() === cursor.getMonth();
            const isSel = isSameDay(d, sel);
            const today = isSameDay(d, now);
            const ev = byDay.get(dayKey(d)) || [];
            return (
              <button
                key={d.getTime()}
                onClick={() => setSel(d)}
                className={`relative mx-auto h-10 w-10 rounded-xl text-xs tabular-nums transition-colors ${
                  isSel ? 'bg-red-600 text-white font-bold' : today ? 'border border-red-500 text-red-500 font-semibold' : inMonth ? 'hover:bg-raised' : 'text-muted/40'
                }`}
              >
                {d.getDate()}
                {ev.length > 0 && (
                  <span className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
                    {ev.slice(0, 3).map((x, i) => (
                      <span key={i} className={`h-1.5 w-1.5 rounded-full ${KIND_DOT[x.kind]} ${x.done ? 'opacity-40' : ''}`} />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-2 flex items-center gap-3 text-[10px] text-muted">
          {Object.keys(KIND_DOT).map((k) => (
            <span key={k} className="inline-flex items-center gap-1">
              <span className={`h-2 w-2 rounded-full ${KIND_DOT[k]}`} /> {KIND_NAME[k]}
            </span>
          ))}
        </p>
      </div>
      <div className="border-t border-line pt-3 space-y-1.5">
        <p className="text-xs text-muted">{fmtDayLongComma(sel)}</p>
        {dayEvents.length ? (
          dayEvents.map((x, i) => (
            <p key={i} className="flex items-center gap-2 text-sm">
              <span className={`h-2 w-2 rounded-full ${KIND_DOT[x.kind]}`} />
              <span className={`flex-1 min-w-0 truncate ${x.done ? 'line-through text-muted' : ''}`}>
                <span className="text-muted">{KIND_NAME[x.kind]} · </span>
                {x.name}
              </span>
              <span className="text-xs text-muted tabular-nums">{fmtTime(x.at)}</span>
            </p>
          ))
        ) : (
          <p className="text-sm text-muted">Nada este día.</p>
        )}
        {next.length > 0 && (
          <div className="pt-2 space-y-1">
            <p className="text-[11px] uppercase tracking-wider text-muted">Lo próximo</p>
            {next.map((x, i) => (
              <p key={i} className="flex items-center gap-2 text-xs">
                <span className={`h-1.5 w-1.5 rounded-full ${KIND_DOT[x.kind]}`} />
                <span className="flex-1 min-w-0 truncate">{x.name}</span>
                <span className="text-muted">{countdown(x.at, now)}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Panel({ title, children, className = '', delay = 0 }) {
  return (
    <section className={`fade-up rounded-2xl border border-line bg-surface p-4 space-y-3 ${className}`} style={{ animationDelay: `${delay}ms` }}>
      <h2 className="text-[11px] uppercase tracking-wider text-muted">{title}</h2>
      {children}
    </section>
  );
}

// ---------- Vista de asignatura ----------
export default function SubjectView({ subject, onBack }) {
  const { exams, assignments, labs } = useStore();
  const wide = useMedia('(min-width: 1280px)');
  const [tab, setTab] = useState('exams');
  const [editing, setEditing] = useState(false);
  const p = subjectPalette(subject);
  const closed = !!subject.closed;
  const ex = exams.filter((x) => x.subjectId === subject.id);
  const as = assignments.filter((x) => x.subjectId === subject.id);
  const lb = labs.filter((x) => x.subjectId === subject.id);

  return (
    <div className="fade-up p-4 md:p-6 max-w-3xl xl:max-w-[1800px] mx-auto space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={onBack} aria-label="Volver a Uni" className="p-1.5 -ml-1.5 rounded-lg text-muted hover:text-ink">
          <ChevronLeft size={22} />
        </button>
        <span className={`rounded-lg border px-2 py-1 text-xs font-bold tracking-wider ${p.chip}`}>{subject.code}</span>
        <h1 className="flex-1 min-w-0 text-xl font-semibold truncate">{subject.name}</h1>
        {closed && <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">Finalizada</span>}
        <button onClick={() => setEditing(true)} aria-label="Editar asignatura" className="p-2 rounded-lg text-muted hover:text-ink">
          <Pencil size={17} />
        </button>
      </div>

      {wide ? (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] gap-4 items-start">
          <div className="space-y-4">
            <div className="fade-up rounded-2xl border border-line bg-surface p-4">
              <GradeSummary exams={ex} assignments={as} labs={lb} closed={!!closed} />
            </div>
            {!closed && <SubjectCalendar subject={subject} />}
          </div>
          <div className="space-y-4">
            <Panel title="📄 Exámenes" delay={60}>
              <ExamsTab subject={subject} />
            </Panel>
            <Panel title="🔬 Labs" delay={110}>
              <LabsTab subject={subject} />
            </Panel>
            <Panel title="📍 Entregas" delay={160}>
              <AssignmentsTab subject={subject} />
            </Panel>
          </div>
          <div>
            <Panel title="📚 Temario" delay={210}>
              <TopicsTab subject={subject} />
            </Panel>
          </div>
        </div>
      ) : (
        <>
          <div className="fade-up rounded-2xl border border-line bg-surface p-4">
            <GradeSummary exams={ex} assignments={as} labs={lb} closed={!!closed} />
          </div>
          {!closed && <SubjectCalendar subject={subject} />}
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { v: 'exams', l: '📄 Exámenes' },
              { v: 'labs', l: '🔬 Labs' },
              { v: 'assignments', l: '📍 Entregas' },
              { v: 'topics', l: '📚 Temario' },
            ]}
          />
          <div key={tab} className="fade-up">
            {tab === 'exams' && <ExamsTab subject={subject} />}
            {tab === 'assignments' && <AssignmentsTab subject={subject} />}
            {tab === 'labs' && <LabsTab subject={subject} />}
            {tab === 'topics' && <TopicsTab subject={subject} />}
          </div>
        </>
      )}

      {editing && <SubjectEditor subject={subject} onClose={() => setEditing(false)} onSaved={(k) => k === 'deleted' && onBack()} />}
    </div>
  );
}
