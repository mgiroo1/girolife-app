import { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, Check, ChevronLeft, ChevronRight, Flame, Pencil, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { addDays, fmtLongDay, fmtMonthYear, localDateStamp, startOfDay } from '../lib/dates.js';
import { WEEKDAY_LABELS, dayIndex } from '../lib/fixed.js';
import { ALL_DAYS, bestStreak, currentStreak, isDone, isDue } from '../lib/habits.js';
import ReorderList from '../components/ReorderList.jsx';
import DayNav from '../components/DayNav.jsx';
import { Card, ConfirmButton, Field, Modal, inputCls } from '../components/ui.jsx';

// Todos los hábitos son verdes (sin opción de color)
const solid = () => 'bg-emerald-500';

// Icono opcional: el emoji si lo hay; si no, un punto del color del hábito
function Mark({ h }) {
  return h.emoji ? (
    <span className="text-xl w-7 text-center shrink-0">{h.emoji}</span>
  ) : (
    <span className="w-7 flex items-center justify-center shrink-0">
      <span className={`h-3 w-3 rounded-full border border-line ${solid(h)}`} />
    </span>
  );
}

function HabitEditor({ habit, onClose }) {
  const { actions } = useStore();
  const [d, setD] = useState(() => ({
    name: habit?.name || '',
    emoji: habit?.emoji || '',
    color: 'emerald',
    days: habit?.days || ALL_DAYS,
  }));
  const set = (p) => setD((x) => ({ ...x, ...p }));
  const toggleDay = (i) => set({ days: d.days.includes(i) ? d.days.filter((x) => x !== i) : [...d.days, i].sort() });
  const valid = d.name.trim() && d.days.length > 0;
  const save = () => {
    if (!valid) return;
    actions.saveHabit({
      id: habit?.id,
      createdAt: habit?.createdAt,
      name: d.name.trim(),
      emoji: d.emoji.trim(),
      color: d.color,
      days: d.days,
    });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={habit ? 'Editar hábito' : 'Nuevo hábito'}>
      <div className="space-y-4">
        <Field label="Nombre">
          <input value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ir al gym, leer, beber agua…" className={inputCls} />
        </Field>
        <Field label="Icono (opcional)">
          <div className="flex items-center gap-2">
            <input
              value={d.emoji}
              maxLength={4}
              onChange={(e) => set({ emoji: e.target.value })}
              placeholder="—"
              className={`${inputCls} !w-20 text-center text-xl`}
              aria-label="Emoji"
            />
            <span className="text-xs text-muted">Escribe un emoji si quieres; si no, se usa un punto de color.</span>
          </div>
        </Field>
        <Field label="Frecuencia">
          <div className="flex gap-1.5">
            {WEEKDAY_LABELS.map((l, i) => (
              <button
                key={l}
                type="button"
                onClick={() => toggleDay(i)}
                className={`h-10 flex-1 rounded-xl border text-sm font-medium ${
                  d.days.includes(i) ? 'bg-red-600 border-red-600 text-white' : 'bg-raised border-line text-muted'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </Field>
      </div>
      <div className="flex items-center gap-2 mt-6">
        <button onClick={save} disabled={!valid} className="flex-1 rounded-xl bg-red-600 text-white font-medium py-2.5 disabled:opacity-40">
          Guardar
        </button>
        {habit && (
          <ConfirmButton
            icon={<Trash2 size={16} />}
            confirmLabel="¿Borrar todo?"
            onConfirm={() => {
              actions.deleteHabit(habit.id);
              onClose();
            }}
          >
            Borrar
          </ConfirmButton>
        )}
      </div>
      {habit && <p className="text-xs text-muted mt-3">Borrar un hábito elimina también todo su historial.</p>}
    </Modal>
  );
}

// Cuadrícula mensual de un hábito: círculo verde = cumplido; cualquier día pasado u hoy se puede marcar,
// toque o no ese día (p. ej. ir al gym un finde). Sin marcar = sin más.
export function MonthGrid({ habit, month, now, mini = false }) {
  const { habitLog, actions } = useStore();
  const today = startOfDay(now);
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const dim = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const lead = dayIndex(first);
  const cells = [...Array(lead).fill(null), ...Array.from({ length: dim }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  return (
    <div className={`grid grid-cols-7 ${mini ? 'gap-0.5' : 'gap-1 max-w-md'} w-full mx-auto`}>
      {WEEKDAY_LABELS.map((l) => (
        <div key={l} className="text-center text-[10px] text-muted">{l}</div>
      ))}
      {cells.map((d, i) => {
        if (!d) return <div key={`b${i}`} />;
        const done = isDone(habitLog, habit.id, d);
        const due = isDue(habit, d);
        const future = d > today;
        const isToday = d.getTime() === today.getTime();
        return (
          <button
            key={i}
            disabled={future}
            onClick={() => actions.toggleHabit(habit.id, localDateStamp(d))}
            aria-label={`${d.getDate()}: ${done ? 'cumplido' : 'sin marcar'}`}
            className={`aspect-square rounded-full text-[10px] flex items-center justify-center border transition-all duration-200 ease-out ${
              future ? '' : 'hover:scale-110 active:scale-95'
            } ${
              done
                ? `${solid(habit)} border-transparent text-white font-semibold`
                : due
                  ? 'border-line text-muted hover:border-emerald-500/60'
                  : 'border-transparent text-muted/50 hover:border-line'
            } ${isToday ? 'ring-1 ring-ink' : ''} ${future ? 'opacity-30' : ''}`}
          >
            {d.getDate()}
          </button>
        );
      })}
    </div>
  );
}

// Mini calendario de un hábito con su propio mes y selector del hábito (se guarda como predeterminado)
function MiniCal({ habits, habitId, onPick, now }) {
  const habit = habits.find((h) => h.id === habitId) || null;
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const shift = (n) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const label = month.toLocaleDateString('es-ES', { month: 'short', year: 'numeric' });
  return (
    <Card className="space-y-2 min-w-0 transition-colors hover:border-emerald-500/40">
      <select
        value={habit?.id || ''}
        onChange={(e) => onPick(e.target.value)}
        aria-label="Hábito de este calendario"
        className="w-full rounded-lg bg-raised border border-line px-2 py-1 text-sm truncate"
      >
        {habits.map((h) => (
          <option key={h.id} value={h.id}>{h.emoji ? `${h.emoji} ` : ''}{h.name}</option>
        ))}
      </select>
      <div className="flex items-center justify-between">
        <button onClick={() => shift(-1)} aria-label="Mes anterior" className="p-1 rounded-lg hover:bg-raised transition-colors">
          <ChevronLeft size={15} />
        </button>
        <span className="text-xs font-semibold capitalize">{label}</span>
        <button onClick={() => shift(1)} aria-label="Mes siguiente" className="p-1 rounded-lg hover:bg-raised transition-colors">
          <ChevronRight size={15} />
        </button>
      </div>
      {habit && <MonthGrid habit={habit} month={month} now={now} mini />}
    </Card>
  );
}

// Gráfico del mes: nº de hábitos completados cada día (eje Y 0..total de hábitos)
// `marker` (opcional, fecha): día seleccionado, se marca con un cometa y el gráfico (con nav) salta a su mes.
// `onPickDay(fecha)` (opcional): al pulsar un día del gráfico se selecciona ese día.
export function MonthChart({ habits, habitLog, month: monthProp, now, bare = false, nav = false, hint = true, marker = null, onPickDay = null }) {
  const [sel, setSel] = useState(null);
  const monthsTo = (d) => (d.getFullYear() - monthProp.getFullYear()) * 12 + d.getMonth() - monthProp.getMonth();
  const [off, setOff] = useState(() => (nav && marker ? monthsTo(marker) : 0)); // desplazamiento de mes propio del gráfico (solo con nav)
  const markerKey = marker ? localDateStamp(marker) : '';
  useEffect(() => {
    if (nav && marker) { setOff(monthsTo(marker)); setSel(null); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markerKey]);
  const month = nav ? new Date(monthProp.getFullYear(), monthProp.getMonth() + off, 1) : monthProp;
  const y = month.getFullYear();
  const m = month.getMonth();
  const dim = new Date(y, m + 1, 0).getDate();
  const total = habits.length;
  const ids = new Set(habits.map((h) => h.id));
  const today = startOfDay(now);
  const counts = Array.from({ length: dim }, (_, i) => {
    const stamp = localDateStamp(new Date(y, m, i + 1));
    return habitLog.filter((r) => r.date === stamp && ids.has(r.habitId)).length;
  });
  const shown = counts.map((c, i) => (new Date(y, m, i + 1) <= today ? c : null)); // días futuros sin dato
  const past = shown.filter((c) => c !== null);
  const avg = past.length ? past.reduce((a, b) => a + b, 0) / past.length : 0;

  const W = 340;
  const H = 170;
  const L = 24;
  const B = 20;
  const T = 8;
  const R = 6;
  const max = Math.max(total, 1);
  const step = max > 10 ? Math.ceil(max / 5) : 1;
  const ticks = [];
  for (let v = 0; v <= max; v += step) ticks.push(v);
  const cw = (W - L - R) / dim;
  const px = (i) => L + cw * i + cw / 2;
  const py = (v) => T + (H - T - B) * (1 - v / max);
  const pts = shown.map((c, i) => (c === null ? null : [px(i), py(c)])).filter(Boolean);
  const mi = marker && marker.getFullYear() === y && marker.getMonth() === m ? marker.getDate() - 1 : null; // índice del día marcado en este mes

  const line = pts.length ? `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L')}` : '';
  const Wrap = bare ? 'div' : Card;
  return (
    <Wrap className="space-y-3">
      <div className="flex items-end justify-between">
        <h2 className="text-sm font-semibold">Hábitos completados por día</h2>
        <span className="text-xs text-muted tabular-nums">
          {!hint && sel !== null && shown[sel] !== null ? `Día ${sel + 1}: ${shown[sel]} de ${total}` : `media ${Number(avg.toFixed(1))} / ${total}`}
        </span>
      </div>
      {nav && (
        <div className="flex items-center justify-between">
          <button onClick={() => { setOff((v) => v - 1); setSel(null); }} aria-label="Mes anterior del gráfico" className="p-1.5 rounded-lg hover:bg-raised transition-colors">
            <ChevronLeft size={17} />
          </button>
          <span className="text-sm font-semibold">{fmtMonthYear(month)}</span>
          <button onClick={() => { setOff((v) => v + 1); setSel(null); }} aria-label="Mes siguiente del gráfico" className="p-1.5 rounded-lg hover:bg-raised transition-colors">
            <ChevronRight size={17} />
          </button>
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-muted" role="img" aria-label="Hábitos completados por día del mes">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={py(v)} y2={py(v)} stroke="currentColor" strokeOpacity="0.2" />
            <text x={L - 5} y={py(v) + 3} textAnchor="end" fontSize="9" fill="currentColor">{v}</text>
          </g>
        ))}
        {shown.map((c, i) => (
          <rect
            key={`b${i}`}
            x={px(i) - cw * 0.3}
            width={cw * 0.6}
            rx="2"
            fill="rgb(239 68 68)"
            fillOpacity={sel === i ? 0.55 : 0.25}
            style={{ y: py(c ?? 0), height: Math.max(py(0) - py(c ?? 0), 0), transition: 'y .45s cubic-bezier(.2,.8,.2,1), height .45s cubic-bezier(.2,.8,.2,1), fill-opacity .2s' }}
          />
        ))}
        {pts.length > 1 && (
          <path
            d={line}
            fill="none"
            stroke="rgb(239 68 68)"
            strokeWidth="2"
            strokeLinejoin="round"
            style={{ d: `path("${line}")`, transition: 'd .45s cubic-bezier(.2,.8,.2,1)' }}
          />
        )}
        {shown.map((c, i) =>
          c === null ? null : (
            <circle key={`p${i}`} r="2.6" fill="rgb(239 68 68)" style={{ cx: px(i), cy: py(c), transition: 'cx .45s, cy .45s cubic-bezier(.2,.8,.2,1)' }} />
          ),
        )}
        {mi !== null && (
          <g style={{ transform: `translate(${px(mi)}px, ${py(counts[mi])}px)`, transition: 'transform .5s cubic-bezier(.2,.8,.2,1)' }} aria-label="Día seleccionado">
            <circle r="9" fill="#fbbf24" fillOpacity="0.18">
              <animate attributeName="r" values="7;11;7" dur="2.4s" repeatCount="indefinite" />
              <animate attributeName="fill-opacity" values="0.28;0.06;0.28" dur="2.4s" repeatCount="indefinite" />
            </circle>
            <circle r="4.2" fill="#fde68a" stroke="#f59e0b" strokeWidth="1.4" />
          </g>
        )}
        {Array.from({ length: dim }, (_, i) => i + 1)
          .filter((d) => d === 1 || d === dim || (d % 5 === 0 && dim - d >= 3)) // sin solapar el último día (30/31)
          .map((d) => (
            <text key={d} x={px(d - 1)} y={H - 6} textAnchor="middle" fontSize="9" fill="currentColor">{d}</text>
          ))}
        {Array.from({ length: dim }, (_, i) => (
          <rect key={`h${i}`} x={L + cw * i} y={T} width={cw} height={H - T - B} fill="transparent" onMouseEnter={() => setSel(i)} onMouseLeave={() => setSel(null)} onClick={() => (onPickDay && new Date(y, m, i + 1) <= today ? onPickDay(new Date(y, m, i + 1)) : setSel(sel === i ? null : i))} />
        ))}
      </svg>
      {hint && (
        <p className="text-xs text-muted">
          {sel !== null && shown[sel] !== null
            ? `Día ${sel + 1}: ${shown[sel]} de ${total} hábitos`
            : 'Pasa el ratón por un día para ver su cifra. Cada punto es el nº de hábitos cumplidos ese día.'}
        </p>
      )}
    </Wrap>
  );
}

// Vista de un hábito: cabecera con editar, rachas y su calendario mensual
function HabitDetail({ habit, onBack }) {
  const { habitLog } = useStore();
  const now = useNow(60000);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [editing, setEditing] = useState(false);
  const shift = (n) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const prefix = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
  return (
    <div className="p-4 md:p-6 max-w-3xl xl:max-w-6xl mx-auto space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={onBack} aria-label="Volver a Hábitos" className="p-1.5 -ml-1.5 rounded-lg text-muted hover:text-ink">
          <ChevronLeft size={22} />
        </button>
        <Mark h={habit} />
        <h1 className="flex-1 min-w-0 text-xl font-semibold truncate">{habit.name}</h1>
        <button
          onClick={() => setEditing(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-sm text-muted hover:text-ink"
        >
          <Pencil size={15} /> Editar
        </button>
      </div>

      <Card className="grid grid-cols-3 gap-3 text-center">
        <div>
          <p className="text-2xl font-bold tabular-nums text-amber-500">{currentStreak(habit, habitLog, now)}</p>
          <p className="text-xs text-muted">racha actual</p>
        </div>
        <div>
          <p className="text-2xl font-bold tabular-nums">{bestStreak(habit, habitLog, now)}</p>
          <p className="text-xs text-muted">mejor racha</p>
        </div>
        <div>
          <p className="text-2xl font-bold tabular-nums">{habitLog.filter((r) => r.habitId === habit.id && r.date.startsWith(prefix)).length}</p>
          <p className="text-xs text-muted">este mes</p>
        </div>
      </Card>

      <div className="flex items-center justify-between">
        <button onClick={() => shift(-1)} aria-label="Mes anterior" className="p-2 rounded-lg hover:bg-raised">
          <ChevronLeft size={18} />
        </button>
        <span className="text-sm font-semibold">{fmtMonthYear(month)}</span>
        <button onClick={() => shift(1)} aria-label="Mes siguiente" className="p-2 rounded-lg hover:bg-raised">
          <ChevronRight size={18} />
        </button>
      </div>
      <Card className="space-y-3">
        <p className="text-xs text-muted">
          {habit.days.length === 7 ? 'Todos los días' : habit.days.map((i) => WEEKDAY_LABELS[i]).join('-')}
        </p>
        <MonthGrid habit={habit} month={month} now={now} />
      </Card>
      <p className="text-xs text-muted">Haz clic en un día para marcarlo o desmarcarlo. Puedes marcar cualquier día, aunque no tocara.</p>

      {editing && <HabitEditor habit={habit} onClose={() => setEditing(false)} />}
    </div>
  );
}

export default function HabitsPage() {
  const { habits, habitLog, settings, actions } = useStore();
  const now = useNow(60000);
  const [editor, setEditor] = useState(null); // { habit, key }
  const [sorting, setSorting] = useState(false);
  const [openId, setOpenId] = useState(null); // hábito abierto en su propia vista
  const [showOthers, setShowOthers] = useState(false);
  const today = startOfDay(now);
  const realToday = localDateStamp(today);
  const [selKey, setSelKey] = useState(null); // día que se está viendo/marcando (null = hoy)
  const todayKey = selKey && selKey < realToday ? selKey : realToday; // «día activo»
  const isToday = todayKey === realToday;
  const day = new Date(`${todayKey}T00:00:00`);

  // Día activo: los que tocan + los ya marcados aunque no tocaran; el resto, en «Otros hábitos»
  const todayList = useMemo(() => habits.filter((h) => isDue(h, day) || isDone(habitLog, h.id, todayKey)), [habits, habitLog, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const others = useMemo(() => habits.filter((h) => !todayList.includes(h)), [habits, todayList]);

  // 3 hábitos de los mini calendarios (predeterminados guardados en ajustes)
  const cals = useMemo(() => {
    const ids = Array.isArray(settings.habitCals) ? settings.habitCals.filter((id) => habits.some((h) => h.id === id)) : [];
    const out = [];
    for (let i = 0; i < 3; i++) out.push(ids[i] || habits.find((h) => !out.includes(h.id) && !ids.includes(h.id))?.id || habits[i % Math.max(habits.length, 1)]?.id);
    return out;
  }, [settings.habitCals, habits]);
  const pickCal = (slot, id) => {
    const next = [...cals];
    next[slot] = id;
    actions.setSettings({ habitCals: next });
  };

  const openHabit = habits.find((h) => h.id === openId);
  if (openHabit) return <HabitDetail habit={openHabit} onBack={() => setOpenId(null)} />;

  const row = (h, extra = false) => {
    const done = isDone(habitLog, h.id, todayKey);
    const streak = currentStreak(h, habitLog, now);
    return (
      <li key={h.id} className="flex items-center gap-3 py-1.5">
        <button
          onClick={() => actions.toggleHabit(h.id, todayKey)}
          aria-label={done ? 'Quitar la marca' : 'Marcar cumplido'}
          className={`h-8 w-8 shrink-0 rounded-full border flex items-center justify-center transition-all duration-200 active:scale-90 ${
            done ? `${solid(h)} border-transparent text-white` : 'border-line hover:border-emerald-500'
          }`}
        >
          <Check size={16} className={`transition-all duration-200 ${done ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`} />
        </button>
        <button onClick={() => setOpenId(h.id)} className="flex-1 min-w-0 flex items-center gap-3 text-left" aria-label={`Abrir ${h.name}`}>
          <Mark h={h} />
          <span className={`flex-1 min-w-0 truncate text-sm transition-colors ${done ? 'line-through text-muted' : ''}`}>{h.name}</span>
          <ChevronRight size={14} className="text-muted shrink-0" />
        </button>
        <span className={`inline-flex items-center gap-0.5 text-sm tabular-nums ${streak ? 'text-amber-500' : 'text-muted'}`}>
          <Flame size={14} /> {streak}
        </span>
      </li>
    );
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl xl:max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold">Hábitos</h1>
          <DayNav day={day} today={today} onChange={(d) => setSelKey(localDateStamp(d))} />
        </div>
        <div className="flex items-center gap-2">
          {habits.length > 1 && (
            <button
              onClick={() => setSorting((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm transition-colors ${
                sorting ? 'border-red-500 text-red-500' : 'border-line text-muted'
              }`}
            >
              <ArrowUpDown size={15} /> {sorting ? 'Listo' : 'Ordenar'}
            </button>
          )}
          <button
            onClick={() => setEditor({ habit: null, key: Date.now() })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-white px-3 py-1.5 text-sm"
          >
            <Plus size={15} /> Hábito
          </button>
        </div>
      </div>

      {sorting && habits.length > 1 && (
        <>
          <p className="text-xs text-muted">Mantén pulsado ⋮⋮ y arrastra, o usa las flechas. El orden se usa en toda la pestaña.</p>
          <ReorderList
            items={habits}
            onReorder={actions.reorderHabits}
            renderContent={(h) => (
              <div className="flex items-center gap-2 min-w-0">
                <Mark h={h} />
                <span className="truncate text-sm font-medium">{h.name}</span>
              </div>
            )}
          />
        </>
      )}

      {habits.length === 0 ? (
        <div className="flex flex-col items-center text-center py-14 gap-3">
          <p className="font-medium">Sin hábitos.</p>
          <p className="text-sm text-muted">Crea el primero con «Hábito». </p>
        </div>
      ) : sorting ? null : (
        <>
          <div className="space-y-4 xl:space-y-0 xl:grid xl:grid-cols-[minmax(340px,1fr)_minmax(0,1.5fr)] xl:gap-4 xl:items-start">
            <Card>
              <h2 className="text-[11px] uppercase tracking-wider text-muted mb-2">{isToday ? 'Hoy' : fmtLongDay(day)}</h2>
              {todayList.length ? <ul className="space-y-1">{todayList.map((h) => row(h))}</ul> : <p className="text-sm text-muted">{isToday ? 'Hoy no toca ningún hábito.' : 'Ese día no tocaba ningún hábito.'}</p>}
              {others.length > 0 && (
                <div className="mt-2 border-t border-line pt-2">
                  <button
                    onClick={() => setShowOthers((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink transition-colors"
                  >
                    <ChevronRight size={13} className={`transition-transform duration-200 ${showOthers ? 'rotate-90' : ''}`} />
                    Marcar otro hábito (no previsto {isToday ? 'hoy' : 'ese día'})
                  </button>
                  {showOthers && <ul className="mt-1 space-y-1 fade-up">{others.map((h) => row(h, true))}</ul>}
                </div>
              )}
            </Card>
            <MonthChart habits={habits} habitLog={habitLog} month={new Date(now.getFullYear(), now.getMonth(), 1)} now={now} nav marker={day} onPickDay={(d) => setSelKey(localDateStamp(d))} />
          </div>

          <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
            {cals.map((id, i) => (
              <MiniCal key={i} habits={habits} habitId={id} onPick={(v) => pickCal(i, v)} now={now} />
            ))}
          </div>
          <p className="text-xs text-muted">Cada calendario tiene su propio mes. Elige arriba qué hábito ves en cada uno (se guarda). Haz clic en un día para marcarlo, toque o no.</p>
        </>
      )}

      {editor && <HabitEditor key={editor.key} habit={editor.habit} onClose={() => setEditor(null)} />}
    </div>
  );
}
