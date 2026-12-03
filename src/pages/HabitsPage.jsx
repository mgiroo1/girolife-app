import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Flame, Pencil, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { PALETTE, PALETTE_KEYS } from '../lib/categories.js';
import { addDays, localDateStamp, startOfDay } from '../lib/dates.js';
import { WEEKDAY_LABELS, dayIndex } from '../lib/fixed.js';
import { ALL_DAYS, bestStreak, currentStreak, isDone, isDue } from '../lib/habits.js';
import DictatorMascot from '../components/DictatorMascot.jsx';
import { Card, ConfirmButton, Field, Modal, inputCls } from '../components/ui.jsx';

const EMOJIS = ['💪', '📚', '🏃', '💧', '🧘', '😴', '🥗', '✍️', '🎸', '🧹', '💊', '🚭'];
const pal = (h) => PALETTE[h.color] || PALETTE.slate;
// Color sólido para las casillas del calendario (mismas claves que la paleta)
const SOLID = {
  sky: 'bg-sky-500', violet: 'bg-violet-500', emerald: 'bg-emerald-500', amber: 'bg-amber-500',
  rose: 'bg-rose-500', orange: 'bg-orange-500', teal: 'bg-teal-500', pink: 'bg-pink-500',
  lime: 'bg-lime-500', indigo: 'bg-indigo-500', slate: 'bg-slate-500',
};
const solid = (h) => SOLID[h.color] || SOLID.slate;

function HabitEditor({ habit, onClose }) {
  const { actions } = useStore();
  const [d, setD] = useState(() => ({
    name: habit?.name || '',
    emoji: habit?.emoji || '💪',
    color: habit?.color || 'emerald',
    days: habit?.days || ALL_DAYS,
  }));
  const set = (p) => setD((x) => ({ ...x, ...p }));
  const toggleDay = (i) => set({ days: d.days.includes(i) ? d.days.filter((x) => x !== i) : [...d.days, i].sort() });
  const valid = d.name.trim() && d.days.length > 0;
  const daily = d.days.length === 7;
  const save = () => {
    if (!valid) return;
    actions.saveHabit({
      id: habit?.id,
      createdAt: habit?.createdAt,
      name: d.name.trim(),
      emoji: d.emoji.trim() || '•',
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
        <Field label="Icono">
          <div className="flex items-center gap-2 mb-2">
            <input
              value={d.emoji}
              maxLength={4}
              onChange={(e) => set({ emoji: e.target.value })}
              className={`${inputCls} !w-20 text-center text-xl`}
              aria-label="Emoji"
            />
            <span className="text-xs text-muted">Escribe un emoji o elige uno:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => set({ emoji: e })}
                className={`h-9 w-9 rounded-lg border text-lg ${d.emoji === e ? 'border-red-500 bg-red-500/10' : 'border-line bg-raised'}`}
              >
                {e}
              </button>
            ))}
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
                className={`h-8 w-8 rounded-full ${SOLID[k]} flex items-center justify-center ${
                  d.color === k ? 'ring-2 ring-offset-2 ring-offset-surface ring-ink' : ''
                }`}
              >
                {d.color === k && <Check size={15} className="text-white" />}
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
          <div className="flex gap-3 mt-2 text-xs">
            <button type="button" onClick={() => set({ days: ALL_DAYS })} className={daily ? 'text-red-500' : 'text-muted'}>
              Todos los días
            </button>
            <button type="button" onClick={() => set({ days: [0, 1, 2, 3, 4] })} className="text-muted">
              Entre semana
            </button>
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
    <div className="grid grid-cols-7 gap-1">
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

export default function HabitsPage() {
  const { habits, habitLog, actions } = useStore();
  const now = useNow(60000);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [editor, setEditor] = useState(null); // { habit, key }
  const today = startOfDay(now);
  const todayKey = localDateStamp(today);

  const dueToday = useMemo(() => habits.filter((h) => isDue(h, today)), [habits, today]);
  const monthLabel = month.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  const shift = (n) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Hábitos</h1>
        <button
          onClick={() => setEditor({ habit: null, key: Date.now() })}
          className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-white px-3 py-1.5 text-sm"
        >
          <Plus size={15} /> Hábito
        </button>
      </div>

      {habits.length === 0 ? (
        <div className="flex flex-col items-center text-center py-14 gap-3">
          <DictatorMascot mood="neutral" size={80} />
          <p className="font-medium">Sin hábitos.</p>
          <p className="text-sm text-muted">Crea el primero con «Hábito». La constancia es lo único que no se negocia.</p>
        </div>
      ) : (
        <>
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
                      <span className="text-xl">{h.emoji}</span>
                      <span className={`flex-1 min-w-0 truncate text-sm ${done ? 'line-through text-muted' : ''}`}>{h.name}</span>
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

          <div className="flex items-center justify-between">
            <button onClick={() => shift(-1)} aria-label="Mes anterior" className="p-2 rounded-lg hover:bg-raised">
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm font-semibold capitalize">{monthLabel}</span>
            <button onClick={() => shift(1)} aria-label="Mes siguiente" className="p-2 rounded-lg hover:bg-raised">
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {habits.map((h) => {
              const monthDone = habitLog.filter(
                (r) => r.habitId === h.id && r.date.startsWith(`${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`),
              ).length;
              return (
                <Card key={h.id} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{h.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{h.name}</p>
                      <p className="text-xs text-muted">
                        {h.days.length === 7 ? 'Todos los días' : h.days.map((i) => WEEKDAY_LABELS[i]).join('-')} · racha{' '}
                        {currentStreak(h, habitLog, now)} · mejor {bestStreak(h, habitLog, now)} · {monthDone} este mes
                      </p>
                    </div>
                    <button
                      onClick={() => setEditor({ habit: h, key: h.id })}
                      aria-label={`Editar ${h.name}`}
                      className="p-1.5 rounded-lg text-muted hover:text-ink"
                    >
                      <Pencil size={15} />
                    </button>
                  </div>
                  <MonthGrid habit={h} month={month} now={now} />
                </Card>
              );
            })}
          </div>
          <p className="text-xs text-muted">Toca un día para marcarlo o desmarcarlo. Borde rojo = tocaba y no lo hiciste.</p>
        </>
      )}

      {editor && <HabitEditor key={editor.key} habit={editor.habit} onClose={() => setEditor(null)} />}
    </div>
  );
}
