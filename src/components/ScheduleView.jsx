import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { CATEGORIES, CATEGORY_KEYS } from '../lib/constants.js';
import { addDays, fmtDay, startOfDay, startOfWeek } from '../lib/dates.js';
import CalendarView from './CalendarView.jsx';
import { Chip, Segmented } from './ui.jsx';

// Horario ampliado a pantalla completa: solo él, con vista Día/Semanal y filtros de categoría.
export default function ScheduleView({ tasks, fixed, now, anchor, setAnchor, onClose, onSlot, onTask, onFixed, onNew }) {
  const [mode, setMode] = useState('day');
  const [cats, setCats] = useState(CATEGORY_KEYS);
  const toggleCat = (k) => setCats((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]));

  const visible = useMemo(
    () =>
      tasks.filter(
        (t) => (t.status === 'planned' || t.status === 'done') && t.start && cats.includes(t.category),
      ),
    [tasks, cats],
  );

  const step = mode === 'week' ? 7 : 1;
  const weekStart = startOfWeek(anchor);
  const label =
    mode === 'week'
      ? `${weekStart.getDate()} – ${addDays(weekStart, 6).getDate()} ${fmtDay(addDays(weekStart, 6), { month: 'long' })}`
      : fmtDay(anchor, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="fixed inset-0 z-50 bg-bg flex flex-col pt-[env(safe-area-inset-top)]">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-line bg-surface">
        <button onClick={onClose} aria-label="Volver" className="p-2 -ml-1 rounded-lg text-muted hover:text-ink">
          <ChevronLeft size={20} />
        </button>
        <h2 className="font-semibold flex-1">Horario</h2>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { v: 'day', l: 'Día' },
            { v: 'week', l: 'Semanal' },
          ]}
        />
        <button onClick={() => onNew()} aria-label="Nuevo bloque" className="p-2 rounded-xl bg-red-600 text-white">
          <Plus size={16} />
        </button>
      </div>

      <div className="px-3 pt-3 space-y-3">
        <div className="flex items-center gap-1">
          <button onClick={() => setAnchor(addDays(anchor, -step))} className="p-2 rounded-lg hover:bg-raised" aria-label="Anterior">
            <ChevronLeft size={18} />
          </button>
          <button onClick={() => setAnchor(startOfDay(new Date()))} className="px-3 py-1 text-sm rounded-lg border border-line">
            Hoy
          </button>
          <button onClick={() => setAnchor(addDays(anchor, step))} className="p-2 rounded-lg hover:bg-raised" aria-label="Siguiente">
            <ChevronRight size={18} />
          </button>
          <span className="ml-2 text-sm font-medium capitalize">{label}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_KEYS.map((k) => (
            <Chip key={k} active={cats.includes(k)} activeClass={CATEGORIES[k].chip} onClick={() => toggleCat(k)}>
              {CATEGORIES[k].label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <CalendarView
          tasks={visible}
          fixed={fixed.filter((f) => cats.includes(f.category))}
          mode={mode}
          anchor={anchor}
          now={now}
          onSlot={onSlot}
          onTask={onTask}
          onFixed={onFixed}
          onPickDay={(d) => {
            setAnchor(d);
            if (mode === 'week') setMode('day');
          }}
        />
      </div>
    </div>
  );
}
