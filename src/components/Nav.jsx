import {
  CalendarDays,
  Dumbbell,
  Gavel,
  GraduationCap,
  ListChecks,
  Repeat,
  Settings,
  Users,
} from 'lucide-react';
import DictatorMascot from './DictatorMascot.jsx';

export const NAV_ITEMS = [
  { id: 'today', label: 'Hoy', icon: CalendarDays },
  { id: 'tasks', label: 'Tareas', icon: ListChecks },
  { id: 'dictator', label: 'Dictador', icon: Gavel },
  { id: 'uni', label: 'Uni', icon: GraduationCap, soon: true },
  { id: 'habits', label: 'Hábitos', icon: Repeat, soon: true },
  { id: 'gym', label: 'Gym', icon: Dumbbell, soon: true },
  { id: 'social', label: 'Social', icon: Users, soon: true },
];
export const SETTINGS_ITEM = { id: 'settings', label: 'Ajustes', icon: Settings };

function Badge({ n }) {
  if (!n) return null;
  return (
    <span className="absolute -top-1 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
      {n > 99 ? '99+' : n}
    </span>
  );
}

export function BottomNav({ tab, setTab, inboxCount }) {
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur border-t border-line safe-bottom">
      <div className="grid grid-cols-7">
        {NAV_ITEMS.map(({ id, label, icon: Icon, soon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`relative flex flex-col items-center gap-0.5 pt-2 pb-1.5 ${
                active ? 'text-red-500' : 'text-muted'
              } ${soon ? 'opacity-50' : ''}`}
            >
              <span className="relative">
                <Icon size={21} />
                {id === 'tasks' && <Badge n={inboxCount} />}
              </span>
              <span className="text-[10px] leading-none">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function Sidebar({ tab, setTab, inboxCount }) {
  const Item = ({ id, label, icon: Icon, soon }) => {
    const active = tab === id;
    return (
      <button
        onClick={() => setTab(id)}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-left transition-colors ${
          active ? 'bg-red-600/15 text-red-500' : 'text-muted hover:text-ink hover:bg-raised'
        } ${soon ? 'opacity-60' : ''}`}
      >
        <Icon size={19} />
        <span className="flex-1">{label}</span>
        {id === 'tasks' && inboxCount > 0 && (
          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
            {inboxCount}
          </span>
        )}
        {soon && (
          <span className="text-[10px] uppercase tracking-wide border border-line rounded-full px-2 py-0.5">
            Pronto
          </span>
        )}
      </button>
    );
  };

  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col gap-1 border-r border-line bg-surface p-3">
      <div className="flex items-center gap-2 px-2 py-3 mb-2">
        <DictatorMascot size={30} mood="angry" />
        <span className="font-semibold tracking-tight">GiroLife</span>
      </div>
      {NAV_ITEMS.map((i) => (
        <Item key={i.id} {...i} />
      ))}
      <div className="mt-auto">
        <Item {...SETTINGS_ITEM} />
      </div>
    </aside>
  );
}
