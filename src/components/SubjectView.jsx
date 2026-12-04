import { useMemo, useState } from 'react';
import { Check, ChevronLeft, Pencil, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { uid } from '../services/storage.js';
import { fromLocalInput, fmtDay, fmtTime, toLocalInput } from '../lib/dates.js';
import { countdown, fmtNum, parseNum } from '../lib/uni.js';
import { hhmmToMin, minToHHMM } from '../lib/fixed.js';
import GradeSummary from './GradeSummary.jsx';
import { SubjectEditor, subjectPalette } from './SubjectEditor.jsx';
import { ConfirmButton, Field, Modal, Segmented, Switch, inputCls } from './ui.jsx';

const when = (iso) => `${fmtDay(iso, { weekday: 'short', day: 'numeric', month: 'short' })} · ${fmtTime(iso)}`;
const inRange = (n, lo, hi) => n == null || (n >= lo && n <= hi);
// 'YYYY-MM-DDTHH:MM' (datetime-local) -> minutos del día
const startMinOf = (v) => (v && v.length >= 16 ? hhmmToMin(v.slice(11, 16)) : null);
const endOk = (date, end) => !end || startMinOf(date) == null || hhmmToMin(end) > startMinOf(date);

// Campos de inicio (fecha + hora) y fin (hora) de un examen / lab
function TimeFields({ d, set }) {
  const onStart = (v) => {
    const sm = startMinOf(v);
    // Mientras no toques la hora de fin, se propone 2 h después del inicio
    set(d.endTouched || sm == null ? { date: v } : { date: v, end: minToHHMM(Math.min(sm + 120, 1439)) });
  };
  return (
    <>
      <Field label="Fecha y hora de inicio">
        <input type="datetime-local" value={d.date} onChange={(e) => onStart(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Hora de fin">
        <input type="time" value={d.end} onChange={(e) => set({ end: e.target.value, endTouched: true })} className={inputCls} />
      </Field>
    </>
  );
}

// ---------- Exámenes ----------
function ExamEditor({ subject, exam, onClose }) {
  const { actions } = useStore();
  const [d, setD] = useState(() => ({
    name: exam?.name || '',
    date: toLocalInput(exam?.date) || '',
    end: exam?.endMin != null ? minToHHMM(exam.endMin) : '',
    endTouched: exam?.endMin != null,
    weight: exam?.weight != null ? String(exam.weight) : '',
    minGrade: exam?.minGrade != null ? String(exam.minGrade) : '',
    grade: exam?.grade != null ? String(exam.grade) : '',
  }));
  const set = (p) => setD((x) => ({ ...x, ...p }));
  const w = parseNum(d.weight);
  const m = parseNum(d.minGrade);
  const g = parseNum(d.grade);
  const valid = d.name.trim() && d.date && endOk(d.date, d.end) && inRange(w, 0, 100) && inRange(m, 0, 10) && inRange(g, 0, 10);
  const save = () => {
    if (!valid) return;
    actions.saveExam({
      id: exam?.id,
      subjectId: subject.id,
      name: d.name.trim(),
      date: fromLocalInput(d.date),
      endMin: d.end ? hhmmToMin(d.end) : null,
      weight: w,
      minGrade: m,
      grade: g,
    });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={exam ? 'Editar examen' : 'Nuevo examen'}>
      <div className="space-y-4">
        <Field label="Nombre">
          <input value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="Parcial 1" className={inputCls} />
        </Field>
        <TimeFields d={d} set={set} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Peso (%)">
            <input inputMode="decimal" value={d.weight} onChange={(e) => set({ weight: e.target.value })} placeholder="30" className={inputCls} />
          </Field>
          <Field label="Mínima (opcional)">
            <input inputMode="decimal" value={d.minGrade} onChange={(e) => set({ minGrade: e.target.value })} placeholder="4" className={inputCls} />
          </Field>
        </div>
        <Field label="Nota obtenida (0–10, cuando salga)">
          <input inputMode="decimal" value={d.grade} onChange={(e) => set({ grade: e.target.value })} placeholder="—" className={inputCls} />
        </Field>
      </div>
      <div className="flex items-center gap-2 mt-6">
        <button onClick={save} disabled={!valid} className="flex-1 rounded-xl bg-red-600 text-white font-medium py-2.5 disabled:opacity-40">
          Guardar
        </button>
        {exam && (
          <ConfirmButton
            icon={<Trash2 size={16} />}
            onConfirm={() => {
              actions.deleteExam(exam.id);
              onClose();
            }}
          >
            Borrar
          </ConfirmButton>
        )}
      </div>
      {!valid && <p className="text-xs text-muted mt-3">Necesita nombre y fecha; la hora de fin, posterior a la de inicio. Peso 0–100 y notas 0–10.</p>}
    </Modal>
  );
}

function ExamsTab({ subject }) {
  const { exams } = useStore();
  const now = useNow(60000);
  const [editor, setEditor] = useState(null);
  const list = useMemo(
    () => exams.filter((e) => e.subjectId === subject.id).sort((a, b) => new Date(a.date) - new Date(b.date)),
    [exams, subject.id],
  );
  return (
    <div className="space-y-3">
      <button
        onClick={() => setEditor({ exam: null, key: Date.now() })}
        className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-raised px-3 py-2 text-sm"
      >
        <Plus size={15} /> Examen
      </button>
      {list.length ? (
        <ul className="rounded-2xl border border-line bg-surface divide-y divide-line">
          {list.map((e) => {
            const low = e.grade != null && e.minGrade != null && e.grade < e.minGrade;
            return (
              <li key={e.id}>
                <button onClick={() => setEditor({ exam: e, key: e.id })} className="w-full text-left px-4 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{e.name}</div>
                    <div className="text-xs text-muted">
                      {when(e.date)}{e.endMin != null ? `–${minToHHMM(e.endMin)}` : ''}
                      {e.weight != null ? ` · ${fmtNum(e.weight)}%` : ''}
                      {e.minGrade != null ? ` · mín. ${fmtNum(e.minGrade)}` : ''}
                    </div>
                  </div>
                  {e.grade != null ? (
                    <span className={`text-lg font-bold tabular-nums ${low ? 'text-red-500' : 'text-emerald-500'}`}>
                      {fmtNum(e.grade)}
                    </span>
                  ) : (
                    <span className="text-xs rounded-full border border-line px-2 py-1 text-muted whitespace-nowrap">
                      {countdown(e.date, now)}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted">Sin exámenes. Añade el primero.</p>
      )}
      {editor && <ExamEditor key={editor.key} subject={subject} exam={editor.exam} onClose={() => setEditor(null)} />}
    </div>
  );
}

// ---------- Entregas / prácticas ----------
function AssignmentEditor({ subject, item, onClose }) {
  const { actions } = useStore();
  const [d, setD] = useState(() => ({
    name: item?.name || '',
    due: toLocalInput(item?.due) || '',
    weight: item?.weight != null ? String(item.weight) : '',
    minGrade: item?.minGrade != null ? String(item.minGrade) : '',
    grade: item?.grade != null ? String(item.grade) : '',
    delivered: item?.status === 'delivered',
    track: !!item?.track,
  }));
  const set = (p) => setD((x) => ({ ...x, ...p }));
  const w = parseNum(d.weight);
  const m = parseNum(d.minGrade);
  const g = parseNum(d.grade);
  const valid = d.name.trim() && d.due && inRange(w, 0, 100) && inRange(m, 0, 10) && inRange(g, 0, 10);
  const save = () => {
    if (!valid) return;
    const id = item?.id || uid();
    actions.saveAssignment({
      id,
      subjectId: subject.id,
      name: d.name.trim(),
      due: fromLocalInput(d.due),
      weight: w,
      minGrade: m,
      grade: g,
      track: d.track,
    });
    const was = item?.status === 'delivered';
    if (d.delivered && !was) actions.deliverAssignment(id);
    if (!d.delivered && was) actions.undeliverAssignment(id);
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={item ? 'Editar entrega' : 'Nueva entrega'}>
      <div className="space-y-4">
        <Field label="Nombre">
          <input value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="Práctica 2" className={inputCls} />
        </Field>
        <Field label="Fecha y hora límite">
          <input type="datetime-local" value={d.due} onChange={(e) => set({ due: e.target.value })} className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Peso % (opcional)">
            <input inputMode="decimal" value={d.weight} onChange={(e) => set({ weight: e.target.value })} placeholder="10" className={inputCls} />
          </Field>
          <Field label="Mínima (opcional)">
            <input inputMode="decimal" value={d.minGrade} onChange={(e) => set({ minGrade: e.target.value })} placeholder="4" className={inputCls} />
          </Field>
        </div>
        <Field label="Nota obtenida (0–10, opcional)">
          <input inputMode="decimal" value={d.grade} onChange={(e) => set({ grade: e.target.value })} placeholder="—" className={inputCls} />
        </Field>
        <Switch checked={d.delivered} onChange={(v) => set({ delivered: v })} label="Entregada" desc="Marca la entrega como hecha." />
        <Switch
          checked={d.track}
          onChange={(v) => set({ track: v })}
          label="Vigilada por el Dictador"
          desc="Si pasa la hora límite sin entregarla, te pedirá cuentas y cuenta para tu disciplina."
        />
      </div>
      <div className="flex items-center gap-2 mt-6">
        <button onClick={save} disabled={!valid} className="flex-1 rounded-xl bg-red-600 text-white font-medium py-2.5 disabled:opacity-40">
          Guardar
        </button>
        {item && (
          <ConfirmButton
            icon={<Trash2 size={16} />}
            onConfirm={() => {
              actions.deleteAssignment(item.id);
              onClose();
            }}
          >
            Borrar
          </ConfirmButton>
        )}
      </div>
      {!valid && <p className="text-xs text-muted mt-3">Necesita nombre y fecha límite. Peso 0–100 y notas 0–10.</p>}
    </Modal>
  );
}

function AssignmentsTab({ subject }) {
  const { assignments, actions } = useStore();
  const now = useNow(60000);
  const [editor, setEditor] = useState(null);
  const list = useMemo(
    () =>
      assignments
        .filter((a) => a.subjectId === subject.id)
        .sort((a, b) => (a.status === 'delivered') - (b.status === 'delivered') || new Date(a.due) - new Date(b.due)),
    [assignments, subject.id],
  );
  return (
    <div className="space-y-3">
      <button
        onClick={() => setEditor({ item: null, key: Date.now() })}
        className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-raised px-3 py-2 text-sm"
      >
        <Plus size={15} /> Entrega
      </button>
      {list.length ? (
        <ul className="rounded-2xl border border-line bg-surface divide-y divide-line">
          {list.map((a) => {
            const done = a.status === 'delivered';
            const overdue = !done && new Date(a.due) <= now;
            const low = a.grade != null && a.minGrade != null && a.grade < a.minGrade;
            return (
              <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                <button
                  onClick={() => (done ? actions.undeliverAssignment(a.id) : actions.deliverAssignment(a.id))}
                  aria-label={done ? 'Marcar pendiente' : 'Marcar entregada'}
                  className={`h-6 w-6 shrink-0 rounded-full border flex items-center justify-center ${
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
                    {a.minGrade != null && <span>mín. {fmtNum(a.minGrade)}</span>}
                    {a.track && (
                      <span className="inline-flex items-center gap-0.5 text-red-500">
                        <ShieldAlert size={12} /> vigilada
                      </span>
                    )}
                  </div>
                </button>
                {a.grade != null ? (
                  <span className={`text-lg font-bold tabular-nums ${low ? 'text-red-500' : 'text-emerald-500'}`}>{fmtNum(a.grade)}</span>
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
      {editor && <AssignmentEditor key={editor.key} subject={subject} item={editor.item} onClose={() => setEditor(null)} />}
    </div>
  );
}

// ---------- Lab ----------
function LabEditor({ subject, lab, onClose }) {
  const { actions } = useStore();
  const [d, setD] = useState(() => ({
    name: lab?.name || '',
    date: toLocalInput(lab?.date) || '',
    end: lab?.endMin != null ? minToHHMM(lab.endMin) : '',
    endTouched: lab?.endMin != null,
    weight: lab?.weight != null ? String(lab.weight) : '',
    minGrade: lab?.minGrade != null ? String(lab.minGrade) : '',
    grade: lab?.grade != null ? String(lab.grade) : '',
    done: !!lab?.done,
  }));
  const set = (p) => setD((x) => ({ ...x, ...p }));
  const w = parseNum(d.weight);
  const m = parseNum(d.minGrade);
  const g = parseNum(d.grade);
  const valid = d.name.trim() && d.date && endOk(d.date, d.end) && inRange(w, 0, 100) && inRange(m, 0, 10) && inRange(g, 0, 10);
  const save = () => {
    if (!valid) return;
    actions.saveLab({
      id: lab?.id,
      subjectId: subject.id,
      name: d.name.trim(),
      date: fromLocalInput(d.date),
      endMin: d.end ? hhmmToMin(d.end) : null,
      weight: w,
      minGrade: m,
      grade: g,
      done: d.done,
    });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={lab ? 'Editar lab' : 'Nuevo lab'}>
      <div className="space-y-4">
        <Field label="Nombre">
          <input value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="Práctica 3 · Circuitos" className={inputCls} />
        </Field>
        <TimeFields d={d} set={set} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Peso % (opcional)">
            <input inputMode="decimal" value={d.weight} onChange={(e) => set({ weight: e.target.value })} placeholder="10" className={inputCls} />
          </Field>
          <Field label="Mínima (opcional)">
            <input inputMode="decimal" value={d.minGrade} onChange={(e) => set({ minGrade: e.target.value })} placeholder="4" className={inputCls} />
          </Field>
        </div>
        <Field label="Nota obtenida (0–10, opcional)">
          <input inputMode="decimal" value={d.grade} onChange={(e) => set({ grade: e.target.value })} placeholder="—" className={inputCls} />
        </Field>
        <Switch checked={d.done} onChange={(v) => set({ done: v })} label="Realizado" desc="Marca la sesión de laboratorio como hecha." />
      </div>
      <div className="flex items-center gap-2 mt-6">
        <button onClick={save} disabled={!valid} className="flex-1 rounded-xl bg-red-600 text-white font-medium py-2.5 disabled:opacity-40">
          Guardar
        </button>
        {lab && (
          <ConfirmButton
            icon={<Trash2 size={16} />}
            onConfirm={() => {
              actions.deleteLab(lab.id);
              onClose();
            }}
          >
            Borrar
          </ConfirmButton>
        )}
      </div>
      {!valid && <p className="text-xs text-muted mt-3">Necesita nombre y fecha; la hora de fin, posterior a la de inicio. Peso 0–100 y notas 0–10.</p>}
    </Modal>
  );
}

function LabsTab({ subject }) {
  const { labs, actions } = useStore();
  const now = useNow(60000);
  const [editor, setEditor] = useState(null);
  const list = useMemo(
    () =>
      labs
        .filter((l) => l.subjectId === subject.id)
        .sort((a, b) => !!a.done - !!b.done || new Date(a.date) - new Date(b.date)),
    [labs, subject.id],
  );
  return (
    <div className="space-y-3">
      <button
        onClick={() => setEditor({ lab: null, key: Date.now() })}
        className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-raised px-3 py-2 text-sm"
      >
        <Plus size={15} /> Lab
      </button>
      {list.length ? (
        <ul className="rounded-2xl border border-line bg-surface divide-y divide-line">
          {list.map((l) => {
            const low = l.grade != null && l.minGrade != null && l.grade < l.minGrade;
            return (
              <li key={l.id} className="flex items-center gap-3 px-4 py-3">
                <button
                  onClick={() => actions.saveLab({ ...l, done: !l.done })}
                  aria-label={l.done ? 'Marcar pendiente' : 'Marcar realizado'}
                  className={`h-6 w-6 shrink-0 rounded-full border flex items-center justify-center ${
                    l.done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-line hover:border-emerald-500'
                  }`}
                >
                  {l.done && <Check size={14} />}
                </button>
                <button onClick={() => setEditor({ lab: l, key: l.id })} className="flex-1 min-w-0 text-left">
                  <div className={`text-sm font-medium truncate ${l.done ? 'line-through text-muted' : ''}`}>{l.name}</div>
                  <div className="text-xs text-muted">
                    {when(l.date)}{l.endMin != null ? `–${minToHHMM(l.endMin)}` : ''}
                    {l.weight != null ? ` · ${fmtNum(l.weight)}%` : ''}
                    {l.minGrade != null ? ` · mín. ${fmtNum(l.minGrade)}` : ''}
                  </div>
                </button>
                {l.grade != null ? (
                  <span className={`text-lg font-bold tabular-nums ${low ? 'text-red-500' : 'text-emerald-500'}`}>{fmtNum(l.grade)}</span>
                ) : l.done ? null : (
                  <span className="text-xs rounded-full border border-line px-2 py-1 text-muted whitespace-nowrap">
                    {countdown(l.date, now)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted">Sin sesiones de lab. Añade la primera.</p>
      )}
      {editor && <LabEditor key={editor.key} subject={subject} lab={editor.lab} onClose={() => setEditor(null)} />}
    </div>
  );
}

// ---------- Temario ----------
const LEVELS = [
  { v: 0, l: 'Sin empezar', on: 'bg-raised text-ink border-ink/40' },
  { v: 1, l: 'Estudiado', on: 'bg-amber-500/20 text-amber-500 border-amber-500/60' },
  { v: 2, l: 'Dominado', on: 'bg-emerald-500/20 text-emerald-500 border-emerald-500/60' },
];

export const topicProgress = (topics) =>
  topics.length ? Math.round((topics.reduce((s, t) => s + t.level / 2, 0) / topics.length) * 100) : 0;

function TopicsTab({ subject }) {
  const { topics, actions } = useStore();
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
          <div className="h-full rounded-full bg-red-500" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-xs text-muted mt-2">
          {list.filter((t) => t.level === 2).length} dominados · {list.filter((t) => t.level === 1).length} estudiados ·{' '}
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
                    className={`rounded-lg border py-1.5 text-xs ${t.level === l.v ? l.on : 'border-line text-muted'}`}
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
    </div>
  );
}

// ---------- Vista de asignatura ----------
export default function SubjectView({ subject, onBack }) {
  const { exams, assignments, labs } = useStore();
  const [tab, setTab] = useState('exams');
  const [editing, setEditing] = useState(false);
  const p = subjectPalette(subject);
  const ex = exams.filter((x) => x.subjectId === subject.id);
  const as = assignments.filter((x) => x.subjectId === subject.id);
  const lb = labs.filter((x) => x.subjectId === subject.id);

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={onBack} aria-label="Volver a Uni" className="p-1.5 -ml-1.5 rounded-lg text-muted hover:text-ink">
          <ChevronLeft size={22} />
        </button>
        <span className={`rounded-lg border px-2 py-1 text-xs font-bold tracking-wider ${p.chip}`}>{subject.code}</span>
        <h1 className="flex-1 min-w-0 text-xl font-semibold truncate">{subject.name}</h1>
        <button onClick={() => setEditing(true)} aria-label="Editar asignatura" className="p-2 rounded-lg text-muted hover:text-ink">
          <Pencil size={17} />
        </button>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-4">
        <GradeSummary exams={ex} assignments={as} labs={lb} />
      </div>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { v: 'exams', l: 'Exámenes' },
          { v: 'assignments', l: 'Entregas' },
          { v: 'labs', l: 'Lab' },
          { v: 'topics', l: 'Temario' },
        ]}
      />

      {tab === 'exams' && <ExamsTab subject={subject} />}
      {tab === 'assignments' && <AssignmentsTab subject={subject} />}
      {tab === 'labs' && <LabsTab subject={subject} />}
      {tab === 'topics' && <TopicsTab subject={subject} />}

      {editing && <SubjectEditor subject={subject} onClose={() => setEditing(false)} onSaved={(k) => k === 'deleted' && onBack()} />}
    </div>
  );
}
