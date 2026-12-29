import { useEffect, useState } from 'react';
import {
  CalendarDays,
  Compass,
  Dumbbell,
  GraduationCap,
  Home,
  Moon,
  ListChecks,
  Repeat,
  Settings,
  StickyNote,
  BookOpen,
  Languages,
  Wallet,
} from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import TasksPage from '../pages/TasksGraphPage.jsx';
import UniPage from '../pages/UniPage.jsx';
import HabitsPage from '../pages/HabitsPage.jsx';
import BalancePage from '../pages/BalancePage.jsx';
import GymPage from '../pages/GymPage.jsx';
import BudgetPage from '../pages/BudgetPage.jsx';
import EnglishPage from '../pages/EnglishPage.jsx';
import ReadingPage from '../pages/ReadingPage.jsx';
import NotesPage from '../pages/NotesPage.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';
import TaskEditor from '../components/TaskEditor.jsx';
import TopicToast from '../components/TopicToast.jsx';
import UpdateBanner from './UpdateBanner.jsx';
import CalendarPage from './CalendarPage.jsx';
import HomePage from './HomePage.jsx';
import CierrePage from './CierrePage.jsx';
import DesktopSettings from './DesktopSettings.jsx';

const ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'calendar', label: 'Calendario', icon: CalendarDays },
  { id: 'cierre', label: 'Cierre del día', icon: Moon },
  { id: 'uni', label: 'Uni', icon: GraduationCap },
  { id: 'tasks', label: 'Tareas', icon: ListChecks },
  { id: 'habits', label: 'Hábitos', icon: Repeat },
  { id: 'balance', label: 'Balance', icon: Compass },
  { id: 'gym', label: 'Gym', icon: Dumbbell },
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'english', label: 'English', icon: Languages },
  { id: 'reading', label: 'Reading', icon: BookOpen },
  { id: 'notes', label: 'Notas', icon: StickyNote },
];
const IDS = [...ITEMS.map((i) => i.id), 'settings'];

export default function DesktopApp({ initialTab }) {
  const { tasks } = useStore();
  const [tab, setTab] = useState(IDS.includes(initialTab) ? initialTab : 'home');
  const [editor, setEditor] = useState(null);

  // Los widgets pueden pedir abrir una sección concreta
  useEffect(() => {
    const api = window.giroDesktop;
    if (!api) return undefined;
    return api.onNavigate((t) => IDS.includes(t) && setTab(t));
  }, []);

  const inboxCount = tasks.filter((t) => t.status === 'inbox').length;
  const openUni = () => setTab('uni');

  let page;
  if (tab === 'home') page = <HomePage go={setTab} onEditTask={(t) => t && setEditor({ task: t, key: t.id })} />;
  else if (tab === 'calendar') page = <CalendarPage onOpenUni={openUni} />;
  else if (tab === 'tasks') page = <TasksPage />;
  else if (tab === 'cierre') page = <CierrePage />;
  else if (tab === 'uni') page = <UniPage />;
  else if (tab === 'habits') page = <HabitsPage />;
  else if (tab === 'balance') page = <BalancePage />;
  else if (tab === 'gym') page = <GymPage />;
  else if (tab === 'budget') page = <BudgetPage />;
  else if (tab === 'english') page = <EnglishPage />;
  else if (tab === 'reading') page = <ReadingPage />;
  else if (tab === 'notes') page = <NotesPage />;
  else
    page = (
      <>
        <DesktopSettings />
        <SettingsPage />
      </>
    );

  const scrolls = tab !== 'calendar' && tab !== 'home' && tab !== 'tasks';

  return (
    <div className="h-screen flex flex-col text-ink">
      <TopicToast />
      <UpdateBanner />
      {/* Barra superior: se arrastra la ventana; los botones de Windows quedan a la derecha */}
      <div className="drag h-[38px] shrink-0 flex items-center gap-2 pl-4 pr-[150px] border-b border-line bg-bg/80">
        <span className="h-2.5 w-2.5 rounded-full bg-red-500 pulse-dot" />
        <span className="font-semibold tracking-tight text-sm">GiroLife</span>
        {import.meta.env.VITE_GIRO_BETA === '1' && (
          <span className="rounded-full px-2 py-px text-[10px] font-bold tracking-wider" style={{ color: '#fbbf24', background: 'rgba(251,191,36,.15)', border: '1px solid rgba(251,191,36,.45)' }}>BETA</span>
        )}
      </div>

      <div className="flex-1 min-h-0 flex">
        <nav className="w-[196px] shrink-0 border-r border-line bg-surface/60 p-3 flex flex-col gap-1">
          {ITEMS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`side-item relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-left ${
                  active ? 'bg-red-600/15 text-red-500 font-medium' : 'text-muted hover:text-ink hover:bg-raised'
                }`}
              >
                {active && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-red-500" />}
                <Icon size={18} />
                <span className="flex-1">{label}</span>
                {id === 'tasks' && inboxCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-black text-[10px] font-bold flex items-center justify-center">
                    {inboxCount > 99 ? '99+' : inboxCount}
                  </span>
                )}
              </button>
            );
          })}
          <span className="flex-1" />
          <button
            onClick={() => setTab('settings')}
            className={`side-item flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-left ${
              tab === 'settings' ? 'bg-red-600/15 text-red-500 font-medium' : 'text-muted hover:text-ink hover:bg-raised'
            }`}
          >
            <Settings size={18} /> Ajustes
          </button>
        </nav>

        <main className={`flex-1 min-w-0 ${scrolls ? 'overflow-y-auto' : 'overflow-hidden'}`}>
          <div key={tab} className={`view-in ${scrolls ? 'pb-10' : 'h-full'}`}>
            {page}
          </div>
        </main>
      </div>
      {editor && <TaskEditor key={editor.key} task={editor.task} initialStart={null} onClose={() => setEditor(null)} />}
    </div>
  );
}
