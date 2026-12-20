import { useEffect, useState } from 'react';
import { Card, Switch } from '../components/ui.jsx';

// Ajustes propios de la versión PC: widgets de escritorio e inicio con Windows.
export default function DesktopSettings() {
  const [prefs, setPrefs] = useState(null);
  useEffect(() => {
    const api = window.giroDesktop;
    if (!api) return undefined;
    api.getPrefs().then(setPrefs);
    return api.onPrefs(setPrefs);
  }, []);
  if (!prefs) return null;
  const api = window.giroDesktop;
  return (
    <div className="p-4 md:p-6 pb-0 max-w-3xl mx-auto">
      <Card>
        <h2 className="text-sm font-semibold mb-2">Programa de PC</h2>
        <div className="space-y-3">
          <Switch
            checked={!!prefs.widgets.calendar.enabled}
            onChange={(v) => api.setWidget('calendar', v)}
            label="Widget · Calendario de hoy"
            desc="Pequeño en el escritorio; al pulsarlo se despliega."
          />
          <Switch
            checked={!!prefs.widgets.habits.enabled}
            onChange={(v) => api.setWidget('habits', v)}
            label="Widget · Hábitos"
            desc="Marca tus hábitos de hoy sin abrir el programa."
          />
          <Switch
            checked={!!prefs.onTop}
            onChange={(v) => api.setOnTop(v)}
            label="Widgets siempre encima"
            desc="Si lo desactivas, quedan detrás cuando abres otro programa. Se pueden arrastrar y cambiar de tamaño."
          />
          <Switch
            checked={!!prefs.autostart}
            onChange={(v) => api.setAutostart(v)}
            label="Iniciar con Windows"
            desc="Arranca en segundo plano con los widgets."
          />
        </div>
      </Card>
    </div>
  );
}
