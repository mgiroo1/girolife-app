import { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { exportBackup, readBackupFile } from '../services/backup.js';
import { Card, ConfirmButton } from '../components/ui.jsx';
import CategoriesManager from '../components/CategoriesManager.jsx';
import { LITE } from '../config.js';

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

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto space-y-4">
      <h1 className="text-xl font-semibold">Ajustes</h1>

      {(!LITE || window.giroDesktop) && <CategoriesManager />}

      <Card className="divide-y divide-line !py-1">
        <Row
          title="Exportar copia de seguridad"
          desc="Descarga un .json con todos tus datos (Gym, notas, tareas, Uni, hábitos…). Sirve para pasarlos al PC."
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
        GiroLife v3.2 · versión móvil (Gym + Notas) · Los datos viven solo en este dispositivo. Haz copias.
      </p>
    </div>
  );
}
