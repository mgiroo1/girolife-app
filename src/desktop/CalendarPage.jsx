import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { addDays, fmtDay, fmtLongDay, fmtMonthName, isSameDay, localDateStamp, startOfDay, startOfWeek } from '../lib/dates.js';
import { blockKind, minToHHMM, stampToDate } from '../lib/fixed.js';
import { Modal } from '../components/ui.jsx';
import { calendarEvents } from '../lib/uni.js';
import CalendarView from '../components/CalendarView.jsx';
import OccurrenceModal from '../components/OccurrenceModal.jsx';
import TaskEditor from '../components/TaskEditor.jsx';
import DayCloseModal from '../components/DayCloseModal.jsx';
import { CategoryFilter, isHidden } from '../components/CategoryUI.jsx';
import TodayPanel from './TodayPanel.jsx';

// Pantalla principal: calendario semanal enorme + panel de hoy a la derecha.
// «21 – 27 de diciembre de 2026» · «28 de diciembre – 3 de enero de 2027»
const weekLabel = (ws) => {
  const we = addDays(ws, 6);
  const mn = (d) => fmtMonthName(d).toLowerCase();
  if (ws.getMonth() === we.getMonth()) return `${ws.getDate()} – ${we.getDate()} de ${mn(we)} de ${we.getFullYear()}`;
  return `${ws.getDate()} de ${mn(ws)}${ws.getFullYear() !== we.getFullYear() ? ` de ${ws.getFullYear()}` : ''} – ${we.getDate()} de ${mn(we)} de ${we.getFullYear()}`;
};

export default function CalendarPage({ onOpenUni }) {
  const { tasks, fixed, subjects, exams, assignments, labs, actions } = useStore();
  const now = useNow(30000);
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [hidden, setHidden] = useState([]);
  const [editor, setEditor] = useState(null);
  const [occModal, setOccModal] = useState(null);
  const [closeOpen, setCloseOpen] = useState(false);
  const [ask, setAsk] = useState(null); // mover un bloque recurrente: { base, occ, mv }

  // Mover/redimensionar un bloque fijo con el ratón. Si es recurrente se pregunta si afecta a un día o a la serie.
  const moveFixed = (occ, mv) => {
    const base = fixed.find((x) => x.id === occ.id);
    if (!base) return;
    if (blockKind(base) === 'once') {
      actions.saveFixed({ ...base, date: mv.stamp, startMin: mv.startMin, endMin: mv.endMin });
      return;
    }
    setAsk({ base, occ, mv });
  };
  const askOne = () => {
    const { base, occ, mv } = ask;
    const o = { ...(occ.override || {}), startMin: mv.startMin, endMin: mv.endMin };
    delete o.cancelled;
    if (mv.stamp !== occ.occKey) o.moveTo = mv.stamp;
    else delete o.moveTo;
    actions.overrideFixed(base.id, occ.occKey, o);
    setAsk(null);
  };
  const askSeries = () => {
    const { base, occ, mv } = ask;
    const delta = Math.round((stampToDate(mv.stamp) - stampToDate(occ.date)) / 86400000);
    const days = [...new Set(base.days.map((d) => (((d + delta) % 7) + 7) % 7))].sort((a, b) => a - b);
    actions.saveFixed({ ...base, days, startMin: mv.startMin, endMin: mv.endMin });
    setAsk(null);
  };

  const events = useMemo(
    () => (hidden.includes('uni') ? [] : calendarEvents(subjects, exams, assignments, labs)),
    [subjects, exams, assignments, labs, hidden],
  );
  const visible = useMemo(
    () => tasks.filter((t) => (t.status === 'planned' || t.status === 'done') && t.start && !isHidden(hidden, t)),
    [tasks, hidden],
  );

  const mode = 'week';
  const step = 7;
  const ws = startOfWeek(anchor);
  const label =
    mode === 'week'
      ? weekLabel(ws)
      : fmtLongDay(anchor, true);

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
            onPickDay={() => {}}
            onMove={(t, patch) => actions.updateTask(t.id, patch)}
            onMoveFixed={moveFixed}
          />
        </div>
      </section>

      <TodayPanel now={now} onOpenUni={onOpenUni} onCloseDay={() => setCloseOpen(true)} onEditTask={openEdit} />

      {editor && (
        <TaskEditor key={editor.key} task={editor.task} initialStart={editor.start} onClose={() => setEditor(null)} />
      )}
      {ask && (
        <Modal open onClose={() => setAsk(null)} title="Bloque recurrente">
          <p className="text-sm mb-1">{ask.base.title}</p>
          <p className="text-xs text-muted mb-4">
            Nuevo horario: {minToHHMM(ask.mv.startMin)}–{minToHHMM(ask.mv.endMin)} · {fmtLongDay(stampToDate(ask.mv.stamp))}
          </p>
          <p className="text-sm font-medium mb-2">¿Solo este día o toda la serie?</p>
          <div className="space-y-2">
            <button onClick={askOne} className="w-full rounded-xl bg-red-600 text-white py-2.5 font-medium">Solo este día</button>
            <button onClick={askSeries} className="w-full rounded-xl border border-line py-2.5 hover:border-red-500/60">Toda la serie</button>
            <button onClick={() => setAsk(null)} className="w-full rounded-xl text-muted py-2 text-sm">Cancelar</button>
          </div>
        </Modal>
      )}
      {occModal && <OccurrenceModal key={occModal.key} occ={occModal.occ} onClose={() => setOccModal(null)} />}
      <DayCloseModal open={closeOpen} onClose={() => setCloseOpen(false)} />
    </div>
  );
}
