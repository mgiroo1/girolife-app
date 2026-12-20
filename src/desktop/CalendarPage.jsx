import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { addDays, fmtDay, isSameDay, startOfDay, startOfWeek } from '../lib/dates.js';
import { calendarEvents } from '../lib/uni.js';
import CalendarView from '../components/CalendarView.jsx';
import OccurrenceModal from '../components/OccurrenceModal.jsx';
import TaskEditor from '../components/TaskEditor.jsx';
import DayCloseModal from '../components/DayCloseModal.jsx';
import { Segmented } from '../components/ui.jsx';
import { CategoryFilter, isHidden } from '../components/CategoryUI.jsx';
import TodayPanel from './TodayPanel.jsx';

// Pantalla principal: calendario semanal enorme + panel de hoy a la derecha.
export default function CalendarPage({ onOpenUni }) {
  const { tasks, fixed, subjects, exams, assignments, labs } = useStore();
  const now = useNow(30000);
  const [mode, setMode] = useState('week');
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [hidden, setHidden] = useState([]);
  const [editor, setEditor] = useState(null);
  const [occModal, setOccModal] = useState(null);
  const [closeOpen, setCloseOpen] = useState(false);

  const events = useMemo(
    () => (hidden.includes('uni') ? [] : calendarEvents(subjects, exams, assignments, labs)),
    [subjects, exams, assignments, labs, hidden],
  );
  const visible = useMemo(
    () => tasks.filter((t) => (t.status === 'planned' || t.status === 'done') && t.start && !isHidden(hidden, t)),
    [tasks, hidden],
  );

  const step = mode === 'week' ? 7 : 1;
  const ws = startOfWeek(anchor);
  const label =
    mode === 'week'
      ? `${ws.getDate()} ${fmtDay(ws, { month: 'long' })} – ${addDays(ws, 6).getDate()} ${fmtDay(addDays(ws, 6), { month: 'long', year: 'numeric' })}`
      : fmtDay(anchor, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const openNew = (start) => {
    let s = start;
    if (!s) {
      s = new Date(anchor);
      if (isSameDay(anchor, now)) s.setHours(now.getHours() + 1, 0, 0, 0);
      else s.setHours(9, 0, 0, 0);
    }
    setEditor({ task: null, start: s.toISOString(), key: Date.now() });
  };
  const openEdit = (t) => t && setEditor({ task: t, start: null, key: t.id });

  return (
    <div className="h-full flex min-h-0">
      <section className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-center gap-2 px-5 py-3 border-b border-line">
          <button onClick={() => setAnchor(addDays(anchor, -step))} className="p-2 rounded-lg hover:bg-raised transition-colors" aria-label="Anterior">
            <ChevronLeft size={18} />
          </button>
          <button onClick={() => setAnchor(startOfDay(new Date()))} className="px-3 py-1 text-sm rounded-lg border border-line hover:border-red-500/60 transition-colors">
            Hoy
          </button>
          <button onClick={() => setAnchor(addDays(anchor, step))} className="p-2 rounded-lg hover:bg-raised transition-colors" aria-label="Siguiente">
            <ChevronRight size={18} />
          </button>
          <h1 className="ml-2 text-lg font-semibold capitalize flex-1 truncate">{label}</h1>
          <CategoryFilter hidden={hidden} setHidden={setHidden} showNone={fixed.some((f) => !f.category)} />
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { v: 'day', l: 'Día' },
              { v: 'week', l: 'Semana' },
            ]}
          />
          <button
            onClick={() => openNew()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-black font-medium px-3 py-1.5 text-sm hover:bg-red-500 transition-colors"
          >
            <Plus size={15} /> Bloque
          </button>
        </div>
        <div className="flex-1 min-h-0 p-3">
          <CalendarView
            tasks={visible}
            fixed={fixed.filter((f) => !isHidden(hidden, f))}
            events={events}
            mode={mode}
            anchor={anchor}
            now={now}
            onSlot={openNew}
            onTask={openEdit}
            onFixed={(f) => setOccModal({ occ: f, key: `${f.id}-${f.occKey}` })}
            onPickDay={(d) => {
              setAnchor(d);
              if (mode === 'week') setMode('day');
            }}
          />
        </div>
      </section>

      <TodayPanel now={now} onOpenUni={onOpenUni} onCloseDay={() => setCloseOpen(true)} onEditTask={openEdit} />

      {editor && (
        <TaskEditor key={editor.key} task={editor.task} initialStart={editor.start} onClose={() => setEditor(null)} />
      )}
      {occModal && <OccurrenceModal key={occModal.key} occ={occModal.occ} onClose={() => setOccModal(null)} />}
      <DayCloseModal open={closeOpen} onClose={() => setCloseOpen(false)} />
    </div>
  );
}
