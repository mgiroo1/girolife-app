import { useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import { useStore } from './store/StoreProvider.jsx';
import { BottomNav, Sidebar } from './components/Nav.jsx';
import CheckInCard, { AlarmButton, useCheckIns } from './components/CheckInCard.jsx';
import DayCloseModal from './components/DayCloseModal.jsx';
import DictatorMascot from './components/DictatorMascot.jsx';
import PeekingDictator from './components/PeekingDictator.jsx';
import QuickCapture from './components/QuickCapture.jsx';
import TodayPage from './pages/TodayPage.jsx';
import TasksPage from './pages/TasksPage.jsx';
import UniPage from './pages/UniPage.jsx';
import HabitsPage from './pages/HabitsPage.jsx';
import BalancePage from './pages/BalancePage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import GymPage from './pages/GymPage.jsx';
import SocialPage from './pages/SocialPage.jsx';
import RestTimer from './components/RestTimer.jsx';
import { cancelAll, syncNotifications } from './services/notifications.js';
import { upcomingAssignments } from './lib/uni.js';

export default function App() {
  const { tasks, fixed, fixedLog, assignments, settings, gymActive } = useStore();
  const [tab, setTab] = useState('today');
  const [closeOpen, setCloseOpen] = useState(false);

  // Tarjeta «El Dictador exige respuesta»: se ve 5 s y se esconde; el huevo «!» la trae de vuelta.
  const items = useCheckIns();
  const topId = items[0]?.id ?? null;
  const [cardOpen, setCardOpen] = useState(true);
  const [pinned, setPinned] = useState(false); // abierta a mano o a mitad de respuesta: no se esconde sola
  useEffect(() => {
    setCardOpen(true);
    setPinned(false);
  }, [topId]);
  useEffect(() => {
    if (!topId || !cardOpen || pinned) return undefined;
    const t = setTimeout(() => setCardOpen(false), 5000);
    return () => clearTimeout(t);
  }, [topId, cardOpen, pinned]);
  const showAlarm = items.length > 0 && !cardOpen;
  const reopen = () => {
    setPinned(true);
    setCardOpen(true);
  };

  // Tema
  useEffect(() => {
    document.documentElement.classList.toggle('light', settings.theme === 'light');
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', settings.theme === 'light' ? '#f4f4f5' : '#060608');
  }, [settings.theme]);

  // Notificaciones locales (solo Android): reprogramar cuando cambian las tareas
  useEffect(() => {
    if (settings.notifications) syncNotifications(tasks, fixed, fixedLog, upcomingAssignments(assignments, new Date()));
    else cancelAll();
  }, [tasks, fixed, fixedLog, assignments, settings.notifications]);

  const inboxCount = tasks.filter((t) => t.status === 'inbox').length;
  const openClose = () => setCloseOpen(true);

  let page;
  if (tab === 'today') page = <TodayPage onCloseDay={openClose} onOpenUni={() => setTab('uni')} onOpenSocial={() => setTab('social')} />;
  else if (tab === 'tasks') page = <TasksPage />;
  else if (tab === 'uni') page = <UniPage />;
  else if (tab === 'habits') page = <HabitsPage />;
  else if (tab === 'balance') page = <BalancePage />;
  else if (tab === 'gym') page = <GymPage />;
  else if (tab === 'social') page = <SocialPage />;
  else page = <SettingsPage />;

  return (
    <div className="h-dvh flex text-ink">
      <Sidebar tab={tab} setTab={setTab} inboxCount={inboxCount} />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Cabecera móvil */}
        <header className="md:hidden flex items-center justify-between px-4 pb-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] border-b border-line bg-surface">
          <div className="flex items-center gap-2">
            <DictatorMascot size={26} mood="angry" />
            <span className="font-semibold tracking-tight">GiroLife</span>
          </div>
          <div className="flex items-center gap-1">
            {showAlarm && <AlarmButton count={items.length} onClick={reopen} />}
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
          <CheckInCard
            items={items}
            open={cardOpen}
            onEngage={() => setPinned(true)}
            onHide={() => {
              setPinned(false);
              setCardOpen(false);
            }}
          />
          {page}
        </main>
      </div>

      <BottomNav tab={tab} setTab={setTab} inboxCount={inboxCount} />
      {showAlarm && (
        <AlarmButton
          count={items.length}
          onClick={reopen}
          className="hidden md:block fixed top-3 right-4 z-30 bg-surface border border-line"
        />
      )}
      {tab === 'today' && <QuickCapture />}
      <RestTimer active={!!gymActive} onGymTab={tab === 'gym'} />
      <DayCloseModal open={closeOpen} onClose={() => setCloseOpen(false)} />
      {settings.peek !== false && <PeekingDictator />}
    </div>
  );
}
