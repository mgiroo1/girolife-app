import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store/StoreProvider.jsx';
import { uid } from '../services/storage.js';
import { icsToBlocks } from '../lib/ics.js';
import { Card, Switch, inputCls } from '../components/ui.jsx';

// Importación única de un calendario .ics (Google Calendar → Exportar): los eventos pasan a ser bloques propios.
function IcsImport() {
  const { categories, fixed, actions } = useStore();
  const input = useRef(null);
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [cat, setCat] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setDone(null);
    setError('');
    try {
      const t = await f.text();
      if (!t.includes('BEGIN:VCALENDAR')) throw new Error('no es un .ics');
      setText(t);
      setName(f.name);
    } catch {
      setText('');
      setName('');
      setError('Ese archivo no parece un calendario .ics.');
    }
  };

  const res = useMemo(
    () => (text ? icsToBlocks(text, { category: cat || null, uid }) : null),
    [text, cat],
  );
  const have = useMemo(() => new Set(fixed.map((x) => x.icsUid).filter(Boolean)), [fixed]);
  const fresh = res ? res.blocks.filter((b) => !have.has(b.icsUid)) : [];

  const run = () => {
    actions.importFixed(fresh);
    setDone(fresh.length);
    setText('');
    setName('');
  };

  return (
    <div className="p-4 md:p-6 pb-0 max-w-3xl mx-auto">
      <Card className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold">Importar calendario (.ics)</h2>
          <p className="text-xs text-muted mt-0.5">
            En Google Calendar: Configuración → Importar y exportar → Exportar. Descomprime el .zip y elige el .ics. Es una copia única:
            los eventos se convierten en bloques tuyos (editables), sin sincronizar.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={input} type="file" accept=".ics,text/calendar" onChange={onFile} className="hidden" />
          <button onClick={() => input.current?.click()} className="rounded-xl border border-line px-3 py-1.5 text-sm hover:border-red-500/60 transition-colors">
            Elegir archivo .ics
          </button>
          {name && <span className="text-xs text-muted truncate">{name}</span>}
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        {res && (
          <div className="space-y-3">
            <label className="block text-xs text-muted">
              Categoría de los bloques importados
              <select className={`${inputCls} mt-1`} value={cat} onChange={(e) => setCat(e.target.value)}>
                <option value="">Sin categoría</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <ul className="text-sm space-y-0.5">
              <li>
                <b>{fresh.length}</b> bloques nuevos
                {res.blocks.length - fresh.length > 0 ? ` (${res.blocks.length - fresh.length} ya importados antes)` : ''}
              </li>
              <li className="text-muted text-xs">
                {res.stats.weekly} series semanales · {res.stats.expanded} repeticiones expandidas · {res.stats.single} eventos sueltos
              </li>
              <li className="text-muted text-xs">
                Omitidos: {res.stats.allDay} de todo el día, {res.stats.cancelled} cancelados, {res.stats.old} antiguos
                {res.stats.unsupported ? `, ${res.stats.unsupported} con repetición no soportada` : ''}
              </li>
              {res.unsupported.length > 0 && <li className="text-muted text-xs">No soportados: {[...new Set(res.unsupported)].slice(0, 5).join(', ')}</li>}
            </ul>
            <button
              onClick={run}
              disabled={!fresh.length}
              className="rounded-xl bg-red-600 text-black font-medium px-4 py-2 text-sm disabled:opacity-40 hover:bg-red-500 transition-colors"
            >
              Importar {fresh.length} bloques
            </button>
          </div>
        )}
        {done !== null && <p className="text-sm text-emerald-500">Importados {done} bloques. Míralos en Calendario.</p>}
      </Card>
    </div>
  );
}

// Ajustes propios de la versión PC: widgets de escritorio e inicio con Windows.
export default function DesktopSettings() {
  const [prefs, setPrefs] = useState(null);
  useEffect(() => {
    const api = window.giroDesktop;
    if (!api) return undefined;
    api.getPrefs().then(setPrefs);
    return api.onPrefs(setPrefs);
  }, []);
  const api = window.giroDesktop;
  return (
    <>
    {prefs && (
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
    )}
    <IcsImport />
    </>
  );
}