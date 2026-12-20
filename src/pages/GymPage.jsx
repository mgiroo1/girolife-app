import { useMemo, useState } from 'react';
import { Dumbbell, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { uid } from '../services/storage.js';
import { blankSets, exerciseNames, exKey, fmtNum, lastSets, progressSeries, sessionFromActive } from '../lib/gym.js';
import { Card, ConfirmButton, Segmented, inputCls } from '../components/ui.jsx';
import SetsEditor from '../components/SetsEditor.jsx';
import RoutineEditor from '../components/RoutineEditor.jsx';
import SessionEditor from '../components/SessionEditor.jsx';
import ProgressChart from '../components/ProgressChart.jsx';

const fmtDate = (stamp) =>
  new Date(`${stamp}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

// Entreno en curso: ejercicios con series, referencia de la última vez y botón de terminar
function WorkoutView() {
  const { gymActive: active, gymSessions, actions } = useStore();
  const [newEx, setNewEx] = useState('');
  const prevs = useMemo(
    () => active.exercises.map((e) => lastSets(gymSessions, e.name)),
    [active.exercises, gymSessions],
  );
  const patch = (i, ex) => actions.setGymActive({ ...active, exercises: active.exercises.map((e, j) => (j === i ? ex : e)) });
  const addEx = () => {
    if (!newEx.trim()) return;
    actions.setGymActive({ ...active, exercises: [...active.exercises, { id: uid(), name: newEx.trim(), note: '', sets: blankSets(3) }] });
    setNewEx('');
  };
  const canFinish = !!sessionFromActive(active);
  const doneSets = active.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);

  return (
    <div className="p-4 md:p-6 max-w-3xl xl:max-w-6xl mx-auto space-y-4 pb-28">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-red-500 font-semibold">Entreno en curso</p>
          <h1 className="text-xl font-semibold truncate">{active.routineName}</h1>
          <p className="text-xs text-muted">
            {fmtDate(active.date)} · {doneSets} series hechas
          </p>
        </div>
        <ConfirmButton onConfirm={actions.cancelWorkout} icon={<Trash2 size={15} />} confirmLabel="¿Descartar?">
          Cancelar
        </ConfirmButton>
      </div>

      {active.exercises.map((e, i) => (
        <SetsEditor
          key={e.id}
          exercise={e}
          prev={prevs[i]}
          showDone
          onChange={(ex) => patch(i, ex)}
          onRemove={() => actions.setGymActive({ ...active, exercises: active.exercises.filter((_, j) => j !== i) })}
        />
      ))}

      <div className="flex gap-2">
        <input
          className={inputCls}
          value={newEx}
          onChange={(e) => setNewEx(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addEx()}
          placeholder="Añadir ejercicio a este entreno"
        />
        <button onClick={addEx} aria-label="Añadir ejercicio" className="shrink-0 rounded-xl bg-red-600 text-white p-2.5">
          <Plus size={18} />
        </button>
      </div>

      <button
        onClick={actions.finishWorkout}
        disabled={!canFinish}
        className="w-full rounded-xl bg-red-600 text-white font-semibold py-3.5 disabled:opacity-40"
      >
        Terminar y guardar
      </button>
      {!canFinish && <p className="text-xs text-muted text-center">Rellena al menos una serie para poder guardar.</p>}
    </div>
  );
}

function Routines() {
  const { gymRoutines, actions } = useStore();
  const [editor, setEditor] = useState(null); // { routine | null }
  return (
    <div className="space-y-3">
      <button
        onClick={() => setEditor({ routine: null })}
        className="w-full rounded-xl border border-dashed border-line py-3 text-sm text-muted inline-flex items-center justify-center gap-1.5"
      >
        <Plus size={15} /> Rutina
      </button>
      {gymRoutines.length === 0 && (
        <p className="text-sm text-muted text-center py-6">Crea tus plantillas (Pierna, Empuje, Tirón…) y empieza a registrar.</p>
      )}
      <div className="grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3 gap-3">
      {gymRoutines.map((r) => (
        <Card key={r.id} className="space-y-3 flex flex-col">
          <div className="flex items-start gap-2">
            <div className="flex-1 min-w-0">
              <p className="font-semibold">{r.name}</p>
              <p className="text-xs text-muted">{r.exercises.length} ejercicios</p>
              <ul className="mt-1.5 text-xs text-muted space-y-0.5">
                {r.exercises.slice(0, 5).map((e) => (
                  <li key={e.id || e.name} className="truncate">
                    · {e.name} <span className="opacity-60">{e.sets}×</span>
                  </li>
                ))}
                {r.exercises.length > 5 && <li className="opacity-60">+ {r.exercises.length - 5} más</li>}
              </ul>
            </div>
            <button onClick={() => setEditor({ routine: r })} aria-label={`Editar ${r.name}`} className="p-1.5 rounded-lg text-muted hover:text-ink">
              <Pencil size={16} />
            </button>
          </div>
          <button
            onClick={() => actions.startWorkout(r.id)}
            className="w-full mt-auto rounded-xl bg-red-600 text-white font-medium py-2.5 inline-flex items-center justify-center gap-1.5"
          >
            <Play size={16} /> Empezar rutina
          </button>
        </Card>
      ))}
      </div>
      {editor && <RoutineEditor key={editor.routine?.id || 'new'} routine={editor.routine} onClose={() => setEditor(null)} />}
    </div>
  );
}

function History() {
  const { gymSessions } = useStore();
  const [editing, setEditing] = useState(null);
  const [routine, setRoutine] = useState('all');
  const [q, setQ] = useState('');
  const all = [...gymSessions].sort((a, b) => b.date.localeCompare(a.date));
  const routines = useMemo(() => [...new Set(gymSessions.map((s) => s.routineName).filter(Boolean))].sort(), [gymSessions]);
  const list = all.filter(
    (s) =>
      (routine === 'all' || s.routineName === routine) &&
      (!q.trim() || s.exercises.some((e) => exKey(e.name).includes(exKey(q)))),
  );
  if (!all.length) return <p className="text-sm text-muted text-center py-8">Aún no hay entrenos guardados.</p>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <select className={`${inputCls} !w-auto`} value={routine} onChange={(e) => setRoutine(e.target.value)} aria-label="Filtrar por rutina">
          <option value="all">Todas las rutinas</option>
          {routines.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <input
          className={`${inputCls} !w-auto flex-1 min-w-[160px]`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar ejercicio (p. ej. banca)"
          aria-label="Buscar ejercicio"
        />
        <span className="text-xs text-muted tabular-nums">
          {list.length} de {all.length}
        </span>
      </div>
      {!list.length && <p className="text-sm text-muted text-center py-6">Ningún entreno coincide con el filtro.</p>}
      <div className="space-y-2 xl:space-y-0 xl:grid xl:grid-cols-2 xl:gap-2">
        {list.map((s) => {
          const sets = s.exercises.reduce((n, e) => n + e.sets.length, 0);
          return (
            <button
              key={s.id}
              onClick={() => setEditing(s)}
              className="w-full text-left rounded-2xl border border-line bg-surface p-3.5 active:scale-[0.99] transition-transform"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">{s.routineName}</p>
                <p className="text-xs text-muted capitalize">{fmtDate(s.date)}</p>
              </div>
              <p className="text-xs text-muted truncate mt-0.5">
                {s.exercises.length} ejercicios · {sets} series{s.minutes ? ` · ${s.minutes} min` : ''}
              </p>
              <p className="text-xs text-muted truncate">{s.exercises.map((e) => e.name).join(', ')}</p>
            </button>
          );
        })}
      </div>
      {editing && <SessionEditor key={editing.id} session={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function Progress() {
  const { gymSessions, gymRoutines } = useStore();
  const names = useMemo(() => exerciseNames(gymSessions, gymRoutines).filter((n) => progressSeries(gymSessions, n).length), [gymSessions, gymRoutines]);
  const [sel, setSel] = useState('');
  const name = names.find((n) => exKey(n) === exKey(sel)) || names[0] || '';
  const points = useMemo(() => (name ? progressSeries(gymSessions, name) : []), [gymSessions, name]);
  if (!names.length) return <p className="text-sm text-muted text-center py-8">Registra entrenos con peso para ver tu progreso.</p>;
  const best = points.reduce((b, p) => (p.kg > b.kg ? p : b), points[0]);
  const last = points[points.length - 1];
  const diff = last.kg - points[0].kg;
  return (
    <div className="space-y-3">
      <select className={inputCls} value={name} onChange={(e) => setSel(e.target.value)} aria-label="Ejercicio">
        {names.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
      <Card className="space-y-3">
        <p className="text-[11px] uppercase tracking-wider text-muted">Peso máximo por sesión (kg)</p>
        <ProgressChart points={points} />
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <p className="text-2xl font-bold tabular-nums text-red-500">{fmtNum(best.kg)}</p>
            <p className="text-xs text-muted">mejor</p>
          </div>
          <div>
            <p className="text-2xl font-bold tabular-nums">{fmtNum(last.kg)}</p>
            <p className="text-xs text-muted">último</p>
          </div>
          <div>
            <p className={`text-2xl font-bold tabular-nums ${diff > 0 ? 'text-emerald-500' : diff < 0 ? 'text-red-500' : ''}`}>
              {diff > 0 ? '+' : diff < 0 ? '−' : ''}
              {fmtNum(Math.abs(diff))}
            </p>
            <p className="text-xs text-muted">desde el inicio</p>
          </div>
        </div>
        <p className="text-xs text-muted">{points.length} {points.length === 1 ? 'sesión' : 'sesiones'} con este ejercicio.</p>
      </Card>
    </div>
  );
}

export default function GymPage() {
  const { gymActive } = useStore();
  const [view, setView] = useState('routines');
  if (gymActive) return <WorkoutView />;
  return (
    <div className="p-4 md:p-6 max-w-3xl xl:max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold flex items-center gap-2">
          <Dumbbell size={20} className="text-red-500" /> Gym
        </h1>
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { v: 'routines', l: 'Rutinas' },
            { v: 'history', l: 'Historial' },
            { v: 'progress', l: 'Progreso' },
          ]}
        />
      </div>
      {view === 'routines' && <Routines />}
      {view === 'history' && <History />}
      {view === 'progress' && <Progress />}
    </div>
  );
}
