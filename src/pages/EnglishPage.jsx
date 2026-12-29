import { useMemo, useState } from 'react';
import { CalendarPlus, Check, Flame, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { addDays, fmtDay, localDateStamp, startOfWeek } from '../lib/dates.js';
import { DEFAULT_ENGLISH_GOAL, ENGLISH_KINDS, englishStreak, englishWeek, kindOf } from '../lib/sections.js';
import { Card, ConfirmButton, Field, Modal, inputCls } from '../components/ui.jsx';
import WritingsTab from '../components/WritingsTab.jsx';

// Pasa una tarea de English al calendario como bloque (categoría Personal · English si existe)
function ScheduleModal({ task, onClose }) {
  const { categories, tasks, actions } = useStore();
  const [day, setDay] = useState(localDateStamp());
  const [time, setTime] = useState('18:00');
  const [dur, setDur] = useState(30);
  const personal = categories.find((c) => c.id === 'personal') || categories[0];
  const sub = personal?.subs?.find((s) => s.label.toLowerCase() === 'english');
  const save = () => {
    const id = `en${Date.now().toString(36)}`;
    const start = new Date(`${day}T${time}:00`).toISOString();
    actions.createTask({ id, title: task.title, category: personal?.id || null, subcategory: sub?.id || null, start, duration: Number(dur) || 30 });
    actions.saveItem('englishTasks', { ...task, taskId: id });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="Añadir al calendario">
      <div className="space-y-3">
        <p className="text-sm">{task.title}</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Día"><input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={inputCls} /></Field>
          <Field label="Hora"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} /></Field>
        </div>
        <Field label="Duración (min)"><input type="number" min="5" step="5" value={dur} onChange={(e) => setDur(e.target.value)} className={inputCls} /></Field>
        <button onClick={save} className="w-full rounded-xl bg-red-600 text-white py-2.5 font-medium">Crear bloque</button>
      </div>
    </Modal>
  );
}

// Práctica: registro de minutos, tareas y sesiones (lo que ya había en English)
function PracticeTab() {
  const { englishSessions, englishTasks, tasks, settings, actions } = useStore();
  const now = useNow(60000);
  const goal = Number(settings.englishGoal) || DEFAULT_ENGLISH_GOAL;
  const wk = useMemo(() => englishWeek(englishSessions, now, goal), [englishSessions, now.getDate(), goal]);
  const streak = englishStreak(englishSessions, now);
  const [kind, setKind] = useState('vocab');
  const [minutes, setMinutes] = useState(20);
  const [note, setNote] = useState('');
  const [title, setTitle] = useState('');
  const [sched, setSched] = useState(null);
  const recent = [...englishSessions].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8);
  const maxDay = Math.max(...wk.byDay, 30);

  const log = () => {
    const m = Number(minutes);
    if (!(m > 0)) return;
    actions.saveItem('englishSessions', { date: localDateStamp(), minutes: m, kind, note: note.trim() });
    setNote('');
  };
  const addTask = () => {
    if (!title.trim()) return;
    actions.saveItem('englishTasks', { title: title.trim(), done: false, taskId: null });
    setTitle('');
  };
  const toggle = (t) => {
    actions.saveItem('englishTasks', { ...t, done: !t.done });
    const linked = tasks.find((x) => x.id === t.taskId);
    if (!t.done && linked && linked.status !== 'done') actions.completeTask(linked.id);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Esta semana</h2>
            <span className={`inline-flex items-center gap-1 text-sm tabular-nums ${streak ? 'text-amber-500' : 'text-muted'}`}><Flame size={14} /> {streak} {streak === 1 ? 'día' : 'días'}</span>
          </div>
          <div>
            <div className="flex items-end justify-between mb-1">
              <span className="text-2xl font-semibold tabular-nums">{wk.minutes}<span className="text-sm text-muted font-normal"> / {goal} min</span></span>
              <label className="text-xs text-muted inline-flex items-center gap-1">objetivo
                <input type="number" min="0" step="10" value={settings.englishGoal ?? goal} onChange={(e) => actions.setSettings({ englishGoal: Number(e.target.value) })} className="w-16 rounded-lg bg-raised border border-line px-1.5 py-0.5 text-right text-ink" />
              </label>
            </div>
            <div className="h-2 rounded-full bg-raised overflow-hidden"><div className="h-full rounded-full bg-red-500 transition-[width] duration-700 ease-out" style={{ width: `${wk.pct * 100}%` }} /></div>
          </div>
          <div className="flex items-end gap-1.5 h-16">
            {wk.byDay.map((v, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full flex-1 flex items-end"><div className={`w-full rounded-t transition-[height] duration-500 ${v ? 'bg-red-500/70' : 'bg-raised'}`} style={{ height: `${Math.max((v / maxDay) * 100, 6)}%` }} title={`${v} min`} /></div>
                <span className="text-[10px] text-muted">{fmtDay(addDays(startOfWeek(now), i), { weekday: 'narrow' })}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold">Registrar práctica</h2>
          <div className="flex flex-wrap gap-1.5">
            {ENGLISH_KINDS.map((k) => (
              <button key={k.id} onClick={() => setKind(k.id)} className={`px-3 py-1.5 rounded-full text-sm border transition-all duration-200 ${kind === k.id ? 'bg-red-600 border-red-600 text-white scale-105' : 'bg-raised border-line text-muted hover:text-ink'}`}>{k.emoji} {k.label}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <input type="number" min="1" value={minutes} onChange={(e) => setMinutes(e.target.value)} aria-label="Minutos" className={`${inputCls} w-24 tabular-nums`} />
            <input value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && log()} placeholder="Nota (opcional)" className={inputCls} />
          </div>
          <button onClick={log} className="w-full rounded-xl bg-red-600 text-white py-2 text-sm font-medium">Añadir {minutes || 0} min</button>
        </Card>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold mb-2">Tareas de inglés</h2>
          <div className="flex gap-2 mb-2">
            <input value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addTask()} placeholder="Nueva tarea…" className={inputCls} />
            <button onClick={addTask} aria-label="Añadir tarea" className="rounded-xl bg-red-600 text-white px-3"><Plus size={16} /></button>
          </div>
          {englishTasks.length === 0 ? <p className="text-sm text-muted">Sin tareas.</p> : (
            <ul className="space-y-1">
              {englishTasks.map((t) => {
                const linked = tasks.find((x) => x.id === t.taskId);
                return (
                  <li key={t.id} className="flex items-center gap-2 py-1 fade-up">
                    <button onClick={() => toggle(t)} aria-label="Completar" className={`h-6 w-6 shrink-0 rounded-full border flex items-center justify-center transition-all duration-200 ${t.done ? 'bg-emerald-500 border-transparent text-white' : 'border-line hover:border-emerald-500'}`}>
                      <Check size={13} className={`transition-all duration-200 ${t.done ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`} />
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm truncate transition-colors ${t.done ? 'line-through text-muted' : ''}`}>{t.title}</p>
                      {linked?.start && <p className="text-xs text-red-500 capitalize">📅 {fmtDay(linked.start, { weekday: 'short', day: 'numeric', month: 'short' })} · {new Date(linked.start).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</p>}
                    </div>
                    {!linked && !t.done && <button onClick={() => setSched(t)} aria-label="Añadir al calendario" title="Añadir al calendario" className="p-1.5 rounded-lg text-muted hover:text-red-500"><CalendarPlus size={15} /></button>}
                    <ConfirmButton onConfirm={() => actions.deleteItem('englishTasks', t.id)} className="p-1.5 rounded-lg" icon={<Trash2 size={14} />} confirmLabel="¿Borrar?" />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="text-sm font-semibold mb-2">Últimas sesiones</h2>
          {recent.length === 0 ? <p className="text-sm text-muted">Aún no has registrado práctica.</p> : (
            <ul className="divide-y divide-line">
              {recent.map((s) => (
                <li key={s.id} className="flex items-center gap-2 py-1.5 text-sm">
                  <span className="w-6 text-center">{kindOf(s.kind).emoji}</span>
                  <span className="flex-1 min-w-0 truncate">{s.note || kindOf(s.kind).label}</span>
                  <span className="text-xs text-muted capitalize">{fmtDay(`${s.date}T12:00:00`, { weekday: 'short', day: 'numeric' })}</span>
                  <span className="tabular-nums w-14 text-right">{s.minutes} min</span>
                  <ConfirmButton onConfirm={() => actions.deleteItem('englishSessions', s.id)} className="p-1 rounded-lg" icon={<Trash2 size={13} />} confirmLabel="¿?" />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      {sched && <ScheduleModal task={sched} onClose={() => setSched(null)} />}
    </div>
  );
}

// Pestañas: Writings (activa por defecto) y Práctica. Hueco listo para Vocabulario, Listening/Speaking…
const TABS = [{ id: 'writings', label: 'Writings' }, { id: 'practice', label: 'Práctica' }];

export default function EnglishPage() {
  const { settings, actions } = useStore();
  const tab = TABS.some((t) => t.id === settings.englishTab) ? settings.englishTab : 'writings';
  return (
    <div className="p-4 md:p-6 max-w-3xl xl:max-w-6xl mx-auto space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <h1 className="text-2xl font-semibold">English</h1>
        <div className="inline-flex rounded-xl border border-line bg-surface p-0.5" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => actions.setSettings({ englishTab: t.id })}
              className={`px-3 py-1 text-sm rounded-[10px] border transition-all duration-200 ${tab === t.id ? 'bg-red-600/20 text-red-500 border-red-500/40' : 'text-muted border-transparent hover:text-ink'}`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {tab === 'writings' ? <WritingsTab /> : <PracticeTab />}
    </div>
  );
}
