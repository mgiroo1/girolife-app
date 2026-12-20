import { useMemo, useState } from 'react';
import { ArrowUpDown, Check, ChevronLeft, ChevronRight, Flame, Pencil, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { PALETTE, PALETTE_KEYS } from '../lib/categories.js';
import { addDays, localDateStamp, startOfDay } from '../lib/dates.js';
import { WEEKDAY_LABELS, dayIndex } from '../lib/fixed.js';
import { ALL_DAYS, bestStreak, currentStreak, isDone, isDue } from '../lib/habits.js';
import ReorderList from '../components/ReorderList.jsx';
import { Card, Chip, ConfirmButton, Field, Modal, Segmented, inputCls } from '../components/ui.jsx';

const pal = (h) => PALETTE[h.color] || PALETTE.slate;
// Color sólido para las casillas del calendario (mismas claves que la paleta)
const SOLID = {
  sky: 'bg-sky-500', violet: 'bg-violet-500', emerald: 'bg-emerald-500', amber: 'bg-amber-500',
  rose: 'bg-rose-500', orange: 'bg-orange-500', teal: 'bg-teal-500', pink: 'bg-pink-500',
  lime: 'bg-lime-500', indigo: 'bg-indigo-500', slate: 'bg-slate-500',
  yellow: 'bg-yellow-400 !text-zinc-900', navy: 'bg-blue-800', maroon: 'bg-red-800',
  white: 'bg-white !text-zinc-900', black: 'bg-black !border-zinc-500',
};
const solid = (h) => SOLID[h.color] || SOLID.slate;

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
    color: habit?.color || 'emerald',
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
        <Field label="Color">
          <div className="flex flex-wrap gap-2">
            {PALETTE_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => set({ color: k })}
                aria-label={PALETTE[k].name}
                className={`h-8 w-8 rounded-full border border-line ${SOLID[k]} flex items-center justify-center ${
                  d.color === k ? 'ring-2 ring-offset-2 ring-offset-surface ring-ink' : ''
                }`}
              >
                {d.color === k && <Check size={15} className="text-white mix-blend-difference" />}
              </button>
            ))}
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

// Cuadrícula mensual de un hábito: color = cumplido, borde rojo = tocaba y se falló, tenue = no toca
function MonthGrid({ habit, month, now }) {
  const { habitLog, actions } = useStore();
  const today = startOfDay(now);
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const dim = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const lead = dayIndex(first);
  const created = startOfDay(habit.createdAt);
  const cells = [...Array(lead).fill(null), ...Array.from({ length: dim }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  return (
    <div className="grid grid-cols-7 gap-1 w-full max-w-md mx-auto">
      {WEEKDAY_LABELS.map((l) => (
        <div key={l} className="text-center text-[10px] text-muted">{l}</div>
      ))}
      {cells.map((d, i) => {
        if (!d) return <div key={`b${i}`} />;
        const done = isDone(habitLog, habit.id, d);
        const due = isDue(habit, d);
        const future = d > today;
        const missed = !done && due && d < today && d >= created;
        const isToday = d.getTime() === today.getTime();
        return (
          <button
            key={i}
            disabled={future}
            onClick={() => actions.toggleHabit(habit.id, localDateStamp(d))}
            aria-label={`${d.getDate()}: ${done ? 'cumplido' : 'sin marcar'}`}
            className={`aspect-square rounded-md text-[10px] flex items-center justify-center border ${
              done
                ? `${solid(habit)} border-transparent text-white font-semibold`
                : missed
                  ? 'border-red-500/60 text-muted'
                  : due
                    ? 'border-line text-muted'
                    : 'border-transparent text-muted/40'
            } ${isToday ? 'ring-1 ring-ink' : ''} ${future ? 'opacity-40' : ''}`}
          >
            {d.getDate()}
          </button>
        );
      })}
    </div>
  );
}

// Gráfico del mes: nº de hábitos completados cada día (eje Y 0..total de hábitos)
export function MonthChart({ habits, habitLog, month, now, bare = false }) {
  const [sel, setSel] = useState(null);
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

  const Wrap = bare ? 'div' : Card;
  return (
    <Wrap className="space-y-3">
      <div className="flex items-end justify-between">
        <h2 className="text-sm font-semibold">Hábitos completados por día</h2>
        <span className="text-xs text-muted tabular-nums">media {Number(avg.toFixed(1))} / {total}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-muted" role="img" aria-label="Hábitos completados por día del mes">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={py(v)} y2={py(v)} stroke="currentColor" strokeOpacity="0.2" />
            <text x={L - 5} y={py(v) + 3} textAnchor="end" fontSize="9" fill="currentColor">{v}</text>
          </g>
        ))}
        {shown.map((c, i) =>
          c === null ? null : (
            <rect
              key={`b${i}`}
              x={px(i) - cw * 0.3}
              y={py(c)}
              width={cw * 0.6}
              height={Math.max(py(0) - py(c), 0)}
              rx="2"
              fill="rgb(239 68 68)"
              fillOpacity={sel === i ? 0.55 : 0.25}
            />
          ),
        )}
        {pts.length > 1 && (
          <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="rgb(239 68 68)" strokeWidth="2" strokeLinejoin="round" />
        )}
        {pts.map((p, i) => (
          <circle key={`p${i}`} cx={p[0]} cy={p[1]} r="2.6" fill="rgb(239 68 68)" />
        ))}
        {Array.from({ length: dim }, (_, i) => i + 1)
          .filter((d) => d === 1 || d % 5 === 0 || d === dim)
          .map((d) => (
            <text key={d} x={px(d - 1)} y={H - 6} textAnchor="middle" fontSize="9" fill="currentColor">{d}</text>
          ))}
        {Array.from({ length: dim }, (_, i) => (
          <rect key={`h${i}`} x={L + cw * i} y={T} width={cw} height={H - T - B} fill="transparent" onClick={() => setSel(sel === i ? null : i)} />
        ))}
      </svg>
      <p className="text-xs text-muted">
        {sel !== null && shown[sel] !== null
          ? `Día ${sel + 1}: ${shown[sel]} de ${total} hábitos`
          : 'Toca un día para ver su cifra. Cada punto es el nº de hábitos cumplidos ese día.'}
      </p>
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
        <span className="text-sm font-semibold capitalize">{month.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}</span>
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
      <p className="text-xs text-muted">Toca un día para marcarlo o desmarcarlo. Borde rojo = tocaba y no lo hiciste.</p>

      {editing && <HabitEditor habit={habit} onClose={() => setEditing(false)} />}
    </div>
  );
}

export default function HabitsPage() {
  const { habits, habitLog, actions } = useStore();
  const now = useNow(60000);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [editor, setEditor] = useState(null); // { habit, key }
  const [view, setView] = useState('calendar');
  const [sorting, setSorting] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [openId, setOpenId] = useState(null); // hábito abierto en su propia vista
  const today = startOfDay(now);
  const todayKey = localDateStamp(today);

  const dueToday = useMemo(() => habits.filter((h) => isDue(h, today)), [habits, today]);
  const monthLabel = month.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  const selected = habits.find((h) => h.id === selectedId) || habits[0] || null;
  const monthPrefix = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
  const shift = (n) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));

  const openHabit = habits.find((h) => h.id === openId);
  if (openHabit) return <HabitDetail habit={openHabit} onBack={() => setOpenId(null)} />;

  return (
    <div className="p-4 md:p-6 max-w-3xl xl:max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Hábitos</h1>
        <div className="flex items-center gap-2">
          {habits.length > 1 && (
            <button
              onClick={() => setSorting((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm ${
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
            <h2 className="text-[11px] uppercase tracking-wider text-muted mb-2">Hoy</h2>
            {dueToday.length ? (
              <ul className="space-y-1">
                {dueToday.map((h) => {
                  const done = isDone(habitLog, h.id, todayKey);
                  const streak = currentStreak(h, habitLog, now);
                  return (
                    <li key={h.id} className="flex items-center gap-3 py-1.5">
                      <button
                        onClick={() => actions.toggleHabit(h.id, todayKey)}
                        aria-label={done ? 'Quitar la marca' : 'Marcar cumplido'}
                        className={`h-8 w-8 shrink-0 rounded-full border flex items-center justify-center ${
                          done ? `${solid(h)} border-transparent text-white` : 'border-line hover:border-emerald-500'
                        }`}
                      >
                        {done && <Check size={16} />}
                      </button>
                      <button onClick={() => setOpenId(h.id)} className="flex-1 min-w-0 flex items-center gap-3 text-left" aria-label={`Abrir ${h.name}`}>
                        <Mark h={h} />
                        <span className={`flex-1 min-w-0 truncate text-sm ${done ? 'line-through text-muted' : ''}`}>{h.name}</span>
                        <ChevronRight size={14} className="text-muted shrink-0" />
                      </button>
                      <span className={`inline-flex items-center gap-0.5 text-sm tabular-nums ${streak ? 'text-amber-500' : 'text-muted'}`}>
                        <Flame size={14} /> {streak}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted">Hoy no toca ningún hábito.</p>
            )}
          </Card>

            <div className="space-y-4">
              <div className="xl:hidden">
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { v: 'calendar', l: 'Calendario' },
              { v: 'chart', l: 'Gráfico' },
            ]}
          />

              </div>
              <div className={view === 'chart' ? '' : 'hidden xl:block'}>
                <MonthChart habits={habits} habitLog={habitLog} month={month} now={now} />
              </div>
          <div className="flex items-center justify-between">
            <button onClick={() => shift(-1)} aria-label="Mes anterior" className="p-2 rounded-lg hover:bg-raised">
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm font-semibold capitalize">{monthLabel}</span>
            <button onClick={() => shift(1)} aria-label="Mes siguiente" className="p-2 rounded-lg hover:bg-raised">
              <ChevronRight size={18} />
            </button>
          </div>

          {selected && (
            <div className={view === 'calendar' ? 'space-y-4' : 'hidden xl:block space-y-4'}>
              <div className="flex gap-2 overflow-x-auto snap-x -mx-4 px-4 md:mx-0 md:px-0 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {habits.map((h) => (
                  <Chip
                    key={h.id}
                    active={h.id === selected.id}
                    onClick={() => setSelectedId(h.id)}
                    className="shrink-0 snap-start whitespace-nowrap"
                  >
                    {h.emoji ? `${h.emoji} ` : ''}
                    {h.name}
                  </Chip>
                ))}
              </div>
              <Card className="space-y-3">
                <div className="flex items-center gap-2">
                  <Mark h={selected} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{selected.name}</p>
                    <p className="text-xs text-muted">
                      {selected.days.length === 7 ? 'Todos los días' : selected.days.map((i) => WEEKDAY_LABELS[i]).join('-')} · racha{' '}
                      {currentStreak(selected, habitLog, now)} · mejor {bestStreak(selected, habitLog, now)} ·{' '}
                      {habitLog.filter((r) => r.habitId === selected.id && r.date.startsWith(monthPrefix)).length} este mes
                    </p>
                  </div>
                  <button
                    onClick={() => setEditor({ habit: selected, key: selected.id })}
                    aria-label={`Editar ${selected.name}`}
                    className="p-1.5 rounded-lg text-muted hover:text-ink"
                  >
                    <Pencil size={15} />
                  </button>
                </div>
                <MonthGrid habit={selected} month={month} now={now} />
              </Card>
              <p className="text-xs text-muted">Toca un día para marcarlo o desmarcarlo. Borde rojo = tocaba y no lo hiciste.</p>
            </div>
          )}

            </div>
          </div>
        </>
      )}

      {editor && <HabitEditor key={editor.key} habit={editor.habit} onClose={() => setEditor(null)} />}
    </div>
  );
}
