import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { uid } from '../services/storage.js';
import { addDays, fmtDay, fromLocalInput, isSameDay, startOfDay, startOfWeek, toLocalInput } from '../lib/dates.js';
import { countdown, evalNum, fmtGrade, gradeColor } from '../lib/uni.js';
import { hhmmToMin, minToHHMM } from '../lib/fixed.js';
import { subjectPalette } from './SubjectEditor.jsx';
import NumInput from './NumInput.jsx';
import { ConfirmButton, Field, Modal, Switch, inputCls } from './ui.jsx';

const KINDS = {
  exam: { one: 'examen', art: '📄 Nuevo examen', edit: '📄 Editar examen', ph: 'Parcial 1', hasEnd: true },
  lab: { one: 'lab', art: '🔬 Nuevo lab', edit: '🔬 Editar lab', ph: 'Práctica 3 · Circuitos', hasEnd: true },
  assignment: { one: 'entrega', art: '📍 Nueva entrega', edit: '📍 Editar entrega', ph: 'Práctica 2', hasEnd: false },
};
const WD = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startMinOf = (v) => (v && v.length >= 16 ? hhmmToMin(v.slice(11, 16)) : null);
const inRange = (n, lo, hi) => n === null || (n !== undefined && n >= lo && n <= hi);

// Mes pequeño: hoy con aro, el día elegido relleno y puntos en los días con otras cosas de la asignatura.
function MiniMonth({ selected, now, marks, onPick }) {
  const [cursor, setCursor] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1));
  const daysIn = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const offset = (cursor.getDay() + 6) % 7;
  const weeks = Math.ceil((offset + daysIn) / 7);
  const gridStart = startOfWeek(cursor);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
  const shift = (n) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
  return (
    <div className="rounded-2xl border border-line bg-raised/50 p-3">
      <div className="flex items-center justify-between mb-1">
        <button type="button" onClick={() => shift(-1)} aria-label="Mes anterior" className="p-1.5 rounded-lg text-muted hover:text-ink">
          <ChevronLeft size={16} />
        </button>
        <span className="text-sm font-semibold capitalize">{fmtDay(cursor, { month: 'long', year: 'numeric' })}</span>
        <button type="button" onClick={() => shift(1)} aria-label="Mes siguiente" className="p-1.5 rounded-lg text-muted hover:text-ink">
          <ChevronRight size={16} />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-[10px] text-muted mb-0.5">
        {WD.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5">
        {cells.map((d) => {
          const inMonth = d.getMonth() === cursor.getMonth();
          const sel = isSameDay(d, selected);
          const today = isSameDay(d, now);
          return (
            <button
              type="button"
              key={d.getTime()}
              onClick={() => onPick(d)}
              className={`relative mx-auto h-8 w-8 rounded-full text-xs tabular-nums transition-colors ${
                sel ? 'bg-red-600 text-white font-bold' : today ? 'border border-red-500 text-red-500 font-semibold' : inMonth ? 'hover:bg-raised' : 'text-muted/40'
              }`}
            >
              {d.getDate()}
              {marks.has(dayKey(d)) && !sel && <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-amber-500" />}
            </button>
          );
        })}
      </div>
      <p className="mt-2 flex items-center gap-3 text-[10px] text-muted">
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full border border-red-500" /> hoy</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-red-600" /> este {'día'}</span>
        <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> otras fechas</span>
      </p>
    </div>
  );
}

// Editor único para exámenes, labs y entregas: título grande, fechas, calendario y nota grande a la derecha.
export default function EvalEditor({ kind, subject, item, onClose }) {
  const { actions, exams, labs, assignments } = useStore();
  const K = KINDS[kind];
  const now = useMemo(() => new Date(), []);
  const dateOf = (x) => (kind === 'assignment' ? x?.due : x?.date);
  const [d, setD] = useState(() => {
    const base = toLocalInput(dateOf(item));
    const def = `${dayKey(now)}T${kind === 'assignment' ? '23:00' : '09:00'}`;
    return {
      name: item?.name || '',
      date: base || def,
      end: item?.endMin != null ? minToHHMM(item.endMin) : '',
      endTouched: item?.endMin != null,
      weight: item?.weight != null ? String(item.weight) : '',
      minGrade: item?.minGrade != null ? String(item.minGrade) : '',
      grade: item?.grade != null ? String(item.grade) : '',
      flag: kind === 'assignment' ? item?.status === 'delivered' : !!item?.done,
    };
  });
  const set = (p) => setD((x) => ({ ...x, ...p }));
  const w = evalNum(d.weight);
  const m = evalNum(d.minGrade);
  const g = evalNum(d.grade);
  const endOk = !d.end || startMinOf(d.date) == null || hhmmToMin(d.end) > startMinOf(d.date);
  const valid = d.name.trim() && d.date && endOk && inRange(w, 0, 100) && inRange(m, 0, 10) && inRange(g, 0, 10);

  const picked = d.date ? new Date(d.date) : now;
  const onStart = (v) => {
    const sm = startMinOf(v);
    set(d.endTouched || sm == null || !K.hasEnd ? { date: v } : { date: v, end: minToHHMM(Math.min(sm + 120, 1439)) });
  };
  const pickDay = (day) => {
    const time = d.date && d.date.length >= 16 ? d.date.slice(11, 16) : '09:00';
    onStart(`${dayKey(day)}T${time}`);
  };

  // Otras fechas de esta asignatura (puntos en el calendario)
  const marks = useMemo(() => {
    const out = new Set();
    const add = (x, f) => {
      if (x.subjectId === subject.id && x.id !== item?.id && f) out.add(dayKey(new Date(f)));
    };
    exams.forEach((x) => add(x, x.date));
    labs.forEach((x) => add(x, x.date));
    assignments.forEach((x) => add(x, x.due));
    return out;
  }, [exams, labs, assignments, subject.id, item?.id]);

  const hh = (v) => (v && v.length >= 16 ? v.slice(11, 16) : '');
  const dayTxt = fmtDay(picked, { weekday: 'short', day: 'numeric', month: 'short' });
  const range = !K.hasEnd
    ? `Entrega · ${dayTxt} · ${hh(d.date)}`
    : `${dayTxt} · ${hh(d.date)}${d.end ? ` → ${d.end}` : ''}`;
  const palette = subjectPalette(subject);

  const save = () => {
    if (!valid) return;
    const common = { id: item?.id, subjectId: subject.id, name: d.name.trim(), weight: w, minGrade: m, grade: g };
    if (kind === 'exam') {
      actions.saveExam({ ...common, date: fromLocalInput(d.date), endMin: d.end ? hhmmToMin(d.end) : null });
    } else if (kind === 'lab') {
      actions.saveLab({ ...common, date: fromLocalInput(d.date), endMin: d.end ? hhmmToMin(d.end) : null, done: d.flag });
    } else {
      const id = item?.id || uid();
      actions.saveAssignment({ ...common, id, due: fromLocalInput(d.date), track: false });
      const was = item?.status === 'delivered';
      if (d.flag && !was) actions.deliverAssignment(id);
      if (!d.flag && was) actions.undeliverAssignment(id);
    }
    onClose();
  };
  const remove = () => {
    if (kind === 'exam') actions.deleteExam(item.id);
    else if (kind === 'lab') actions.deleteLab(item.id);
    else actions.deleteAssignment(item.id);
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={item ? K.edit : K.art} wide>
      <div className="flex items-start gap-4">
        <div className="flex-1 min-w-0">
          <input
            autoFocus={!item}
            value={d.name}
            onChange={(e) => set({ name: e.target.value })}
            placeholder={K.ph}
            className="w-full bg-transparent text-2xl font-bold outline-none border-b border-line focus:border-red-500 pb-1 placeholder:text-muted/60"
          />
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold normal-case ${palette.chip}`}>{subject.code}</span>
            <span>{range}</span>
            <span className="rounded-full border border-line px-2 py-0.5">{countdown(picked, now)}</span>
          </p>
        </div>
        <div className="shrink-0 w-32">
          <p className="text-[10px] uppercase tracking-wider text-muted text-right mb-1">Nota</p>
          <NumInput
            value={d.grade}
            onChange={(v) => set({ grade: v })}
            placeholder="—"
            preview={false}
            className="w-full rounded-xl bg-raised border border-line px-2 py-2 text-right text-4xl font-bold tabular-nums placeholder:text-muted/40 focus:outline-none focus:border-red-500"
            style={g != null && g !== undefined ? { color: gradeColor(g), textShadow: `0 0 14px ${gradeColor(g, 0.45)}` } : undefined}
          />
          <p className="text-[11px] text-muted text-right mt-1 tabular-nums">
            {g === undefined ? <span className="text-red-500">No válida</span> : g != null ? `${fmtGrade(g)} / 10` : 'sobre 10 · admite =7/2'}
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <MiniMonth selected={picked} now={now} marks={marks} onPick={pickDay} />
        <div className="space-y-3">
          <Field label={K.hasEnd ? 'Fecha y hora de inicio' : 'Fecha y hora límite'}>
            <input type="datetime-local" value={d.date} onChange={(e) => onStart(e.target.value)} className={inputCls} />
          </Field>
          {K.hasEnd && (
            <Field label="Hora de fin">
              <input type="time" value={d.end} onChange={(e) => set({ end: e.target.value, endTouched: true })} className={inputCls} />
            </Field>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Peso (%)">
              <NumInput value={d.weight} onChange={(v) => set({ weight: v })} placeholder="30" />
            </Field>
            <Field label="Mínima">
              <NumInput value={d.minGrade} onChange={(v) => set({ minGrade: v })} placeholder="4" />
            </Field>
          </div>
          {kind !== 'exam' && (
            <Switch
              checked={d.flag}
              onChange={(v) => set({ flag: v })}
              label={kind === 'lab' ? 'Realizado' : 'Entregada'}
              desc={kind === 'lab' ? 'Marca la sesión de laboratorio como hecha.' : 'Marca la entrega como hecha.'}
            />
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 mt-6">
        <button onClick={save} disabled={!valid} className="flex-1 rounded-xl bg-red-600 text-white font-medium py-2.5 disabled:opacity-40">
          Guardar
        </button>
        {item && (
          <ConfirmButton icon={<Trash2 size={16} />} onConfirm={remove}>
            Borrar
          </ConfirmButton>
        )}
      </div>
      {!valid && <p className="text-xs text-muted mt-3">Necesita nombre y fecha{K.hasEnd ? '; la hora de fin, posterior a la de inicio' : ''}. Peso 0–100 y notas 0–10.</p>}
    </Modal>
  );
}
