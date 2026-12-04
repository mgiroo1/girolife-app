import { useRef, useState } from 'react';
import { Bell, Download, Eye, Sparkles, Trash2, Upload } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { exportBackup, readBackupFile } from '../services/backup.js';
import { ensurePermission, notificationsAvailable, sendTestNotification } from '../services/notifications.js';
import { Card, ConfirmButton } from '../components/ui.jsx';
import CategoriesManager from '../components/CategoriesManager.jsx';

function Row({ title, desc, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        {desc && <p className="text-xs text-muted mt-0.5">{desc}</p>}
      </div>
      {children}
    </div>
  );
}

const btn = 'inline-flex items-center gap-1.5 rounded-xl border border-line bg-raised px-3 py-2 text-sm';

export default function SettingsPage() {
  const { state, settings, actions } = useStore();
  const fileRef = useRef(null);
  const [msg, setMsg] = useState(null); // { ok, text }

  const say = (ok, text) => setMsg({ ok, text });

  const doExport = async () => {
    try {
      const name = await exportBackup(state);
      say(true, `Copia generada: ${name}`);
    } catch (e) {
      say(false, `No se pudo exportar: ${e.message || e}`);
    }
  };

  const doImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const next = await readBackupFile(file);
      if (!window.confirm(`Esto reemplazará TODOS los datos actuales por los de «${file.name}». ¿Continuar?`)) return;
      actions.replaceAll(next);
      say(true, `Restauradas ${next.tasks.length} tareas desde la copia.`);
    } catch (err) {
      say(false, err.message || 'No se pudo importar el archivo.');
    }
  };

  const testNotification = async () => {
    const r = await sendTestNotification(5);
    if (r.ok) say(true, 'Enviada: te llegará en 5 segundos. Si no la ves, minimiza la app y revisa los permisos de Android.');
    else if (r.reason === 'web') say(false, 'Las notificaciones solo funcionan en la app Android (APK), no en el navegador.');
    else if (r.reason === 'permission') say(false, 'Permiso denegado. Actívalo en Ajustes de Android → Apps → GiroLife → Notificaciones.');
    else say(false, `No se pudo programar: ${r.error}`);
  };

  const toggleNotifications = async () => {
    if (settings.notifications) {
      actions.setSettings({ notifications: false });
      return;
    }
    if (!notificationsAvailable()) {
      say(false, 'Las notificaciones locales solo funcionan en la app Android (APK).');
      return;
    }
    const ok = await ensurePermission();
    actions.setSettings({ notifications: ok });
    if (!ok) say(false, 'Permiso de notificaciones denegado. Actívalo en los ajustes de Android.');
  };

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto space-y-4">
      <h1 className="text-xl font-semibold">Ajustes</h1>

      <Card className="divide-y divide-line !py-1">
        <Row title="Tema" desc="Oscuro por defecto.">
          <div className="inline-flex rounded-xl border border-line bg-raised p-0.5">
            {[
              { v: 'dark', l: 'Oscuro' },
              { v: 'light', l: 'Claro' },
            ].map((o) => (
              <button
                key={o.v}
                onClick={() => actions.setSettings({ theme: o.v })}
                className={`px-3 py-1 text-sm rounded-[10px] ${
                  settings.theme === o.v ? 'bg-red-600 text-white' : 'text-muted'
                }`}
              >
                {o.l}
              </button>
            ))}
          </div>
        </Row>
        <Row
          title="Notificaciones del Dictador"
          desc="Aviso en Android cuando vence una tarea. Solo en la app instalada."
        >
          <button onClick={toggleNotifications} className={btn}>
            <Bell size={15} /> {settings.notifications ? 'Activadas' : 'Activar'}
          </button>
        </Row>
        <Row title="Probar notificación" desc="Lanza un aviso del Dictador en 5 segundos para comprobar que funciona.">
          <button onClick={testNotification} className={btn}>
            <Bell size={15} /> Probar
          </button>
        </Row>
        <Row title="El Dictador asomándose" desc="Se asoma al azar por los bordes de la pantalla.">
          <button onClick={() => actions.setSettings({ peek: settings.peek === false })} className={btn}>
            <Eye size={15} /> {settings.peek === false ? 'Desactivado' : 'Activado'}
          </button>
        </Row>
      </Card>

      <CategoriesManager />

      <Card className="divide-y divide-line !py-1">
        <Row
          title="Exportar copia de seguridad"
          desc="Descarga un .json con tareas, Inbox, categorías, Uni, hábitos, histórico y estadísticas."
        >
          <button onClick={doExport} className={btn}>
            <Download size={15} /> Exportar
          </button>
        </Row>
        <Row title="Importar copia de seguridad" desc="Restaura todo desde un .json (reemplaza los datos actuales).">
          <>
            <input ref={fileRef} type="file" accept=".json,application/json" onChange={doImport} className="hidden" />
            <button onClick={() => fileRef.current?.click()} className={btn}>
              <Upload size={15} /> Importar
            </button>
          </>
        </Row>
      </Card>

      <Card className="divide-y divide-line !py-1">
        <Row title="Cargar datos de ejemplo" desc="Reemplaza todo por los datos de prueba iniciales.">
          <ConfirmButton onConfirm={actions.loadDemo} icon={<Sparkles size={15} />} confirmLabel="¿Reemplazar?">
            Cargar ejemplo
          </ConfirmButton>
        </Row>
        <Row title="Borrar datos / Reset" desc="Elimina TODO y empieza de cero. Exporta antes una copia.">
          <ConfirmButton
            onConfirm={() => {
              actions.reset();
              say(true, 'Todo borrado. Empiezas de cero.');
            }}
            icon={<Trash2 size={15} />}
            confirmLabel="¿Borrar todo?"
          >
            Reset
          </ConfirmButton>
        </Row>
      </Card>

      {msg && (
        <p className={`text-sm flex items-center gap-1.5 ${msg.ok ? 'text-emerald-500' : 'text-red-500'}`}>
          {msg.text}
        </p>
      )}
      <p className="text-xs text-muted text-center pt-2">
        GiroLife v2.2 · Fase 2 · Los datos viven solo en este dispositivo. Haz copias.
      </p>
    </div>
  );
}
