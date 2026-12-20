import { useMemo } from 'react';
import { GraduationCap, Moon, Repeat } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { fmtDay, startOfDay } from '../lib/dates.js';
import { dueOnDay } from '../lib/selectors.js';
import UpcomingUni from '../components/UpcomingUni.jsx';
import { Card } from '../components/ui.jsx';
import { AgendaList, HabitChecks } from './Parts.jsx';
import { todayItems } from './today.js';

// Panel de hoy (columna derecha): reloj, avisos de Uni, agenda, tareas sin hora y hábitos.
export default function TodayPanel({ now, onOpenUni, onCloseDay, onEditTask }) {
  const s = useStore();
  const { tasks, actions } = s;
  const day = startOfDay(now);
  const items = useMemo(() => todayItems(s, day), [s.fixed, s.subjects, s.exams, s.labs, s.tasks, s.categories, day.getTime()]);
  const dueList = useMemo(() => dueOnDay(tasks, day), [tasks, day.getTime()]);

  return (
    <aside className="w-[340px] shrink-0 border-l border-line bg-surface/60 overflow-y-auto p-4 space-y-3">
      <div className="pop-in">
        <div className="text-4xl font-semibold tabular-nums tracking-tight">
          {now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
        </div>
        <div className="text-sm text-red-500 capitalize">
          {fmtDay(now, { weekday: 'long', day: 'numeric', month: 'long' })}
        </div>
      </div>

      <div className="stagger space-y-3">
        <UpcomingUni now={now} onOpen={onOpenUni} />

        <Card>
          <h2 className="text-[11px] uppercase tracking-wider text-muted mb-2 flex items-center gap-1.5">
            <GraduationCap size={12} /> Agenda de hoy
          </h2>
          <AgendaList items={items} now={now} onTask={(id) => onEditTask(tasks.find((t) => t.id === id))} />
        </Card>

        {dueList.length > 0 && (
          <Card>
            <h2 className="text-[11px] uppercase tracking-wider text-muted mb-2">Para hoy · sin hora</h2>
            <ul className="space-y-1.5">
              {dueList.map((t) => (
                <li key={t.id} className="flex items-center gap-2.5">
                  <button
                    onClick={() => actions.completeTask(t.id)}
                    aria-label="Marcar hecha"
                    className="h-4 w-4 shrink-0 rounded-full border border-muted/70 hover:border-red-500"
                  />
                  <button onClick={() => onEditTask(t)} className="flex-1 min-w-0 truncate text-sm text-left">
                    {t.title}
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card>
          <h2 className="text-[11px] uppercase tracking-wider text-muted mb-2 flex items-center gap-1.5">
            <Repeat size={12} /> Hábitos de hoy
          </h2>
          <HabitChecks now={now} />
        </Card>

        <button
          onClick={onCloseDay}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-red-500/50 text-red-500 py-2.5 text-sm font-medium hover:bg-red-600/10 transition-colors"
        >
          <Moon size={16} /> Cierre del día
        </button>
      </div>
    </aside>
  );
}
