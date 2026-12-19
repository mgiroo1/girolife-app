import { useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import { useStore } from './store/StoreProvider.jsx';
import { BottomNav, Sidebar } from './components/Nav.jsx';
import DayCloseModal from './components/DayCloseModal.jsx';
import QuickCapture from './components/QuickCapture.jsx';
import TodayPage from './pages/TodayPage.jsx';
import TasksPage from './pages/TasksPage.jsx';
import UniPage from './pages/UniPage.jsx';
import HabitsPage from './pages/HabitsPage.jsx';
import BalancePage from './pages/BalancePage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import GymPage from './pages/GymPage.jsx';
import NotesPage from './pages/NotesPage.jsx';
import { LITE, LITE_TABS } from './config.js';
import RestTimer from './components/RestTimer.jsx';
import { cancelAll } from './services/notifications.js';

export default function App() {
  const { tasks, settings, gymActive } = useStore();
  const [tab, setTab] = useState(LITE ? LITE_TABS[0] : 'today');
  const [closeOpen, setCloseOpen] = useState(false);

  // Tema
  useEffect(() => {
    document.documentElement.classList.toggle('light', settings.theme === 'light');
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', settings.theme === 'light' ? '#f4f4f5' : '#060608');
  }, [settings.theme]);

  // Las notificaciones del antiguo Modo Dictador ya no existen: se cancelan las que quedaran programadas
  useEffect(() => {
    cancelAll();
  }, []);

  const inboxCount = tasks.filter((t) => t.status === 'inbox').length;
  const openClose = () => setCloseOpen(true);

  let page;
  if (tab === 'today') page = <TodayPage onCloseDay={openClose} onOpenUni={() => setTab('uni')} />;
  else if (tab === 'tasks') page = <TasksPage />;
  else if (tab === 'uni') page = <UniPage />;
  else if (tab === 'habits') page = <HabitsPage />;
  else if (tab === 'balance') page = <BalancePage />;
  else if (tab === 'gym') page = <GymPage />;
  else if (tab === 'notes') page = <NotesPage />;
  else page = <SettingsPage />;

  return (
    <div className="h-dvh flex text-ink">
      <Sidebar tab={tab} setTab={setTab} inboxCount={inboxCount} />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Cabecera móvil */}
        <header className="md:hidden flex items-center justify-between px-4 pb-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] border-b border-line bg-surface">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
            <span className="font-semibold tracking-tight">GiroLife</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setTab('settings')}
              aria-label="Ajustes"
              className={`p-2 rounded-lg ${tab === 'settings' ? 'text-red-500' : 'text-muted'}`}
            >
              <Settings size={20} />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto pb-32 md:pb-10">
          {page}
        </main>
      </div>

      <BottomNav tab={tab} setTab={setTab} inboxCount={inboxCount} />
      {tab === 'today' && <QuickCapture />}
      <RestTimer active={!!gymActive} onGymTab={tab === 'gym'} />
      <DayCloseModal open={closeOpen} onClose={() => setCloseOpen(false)} />
    </div>
  );
}
