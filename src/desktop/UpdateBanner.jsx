import { useEffect, useState } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import { useUpdater } from './useUpdater.js';

// Aviso discreto de «Nueva versión» (esquina inferior derecha de la ventana principal)
export default function UpdateBanner() {
  const { api, s } = useUpdater();
  const [hidden, setHidden] = useState(null); // versión pospuesta hasta el próximo arranque
  useEffect(() => { if (s?.status === 'downloaded') setHidden(null); }, [s?.status]);
  if (!api || !s || !['available', 'downloading', 'downloaded'].includes(s.status) || hidden === `${s.status}:${s.version}`) return null;

  const box = 'fixed bottom-4 right-4 z-40 w-[300px] rounded-2xl border border-red-500/40 bg-surface/95 backdrop-blur p-3.5 shadow-2xl shadow-black/60 fade-up';
  const btn = 'inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 text-sm font-medium';
  return (
    <div className={box} role="status">
      {s.status === 'available' && (
        <>
          <div className="flex items-start gap-2">
            <p className="flex-1 text-sm font-medium leading-snug">Nueva versión v{s.version} disponible</p>
            <button onClick={() => setHidden(`${s.status}:${s.version}`)} aria-label="Posponer" title="Posponer" className="p-0.5 text-muted hover:text-ink"><X size={15} /></button>
          </div>
          <p className="text-xs text-muted mt-0.5">Tienes la v{s.current}{s.beta ? ' (Beta)' : ''}.</p>
          <button onClick={() => api.download()} className={`${btn} mt-2.5 w-full`}><Download size={15} /> Actualizar</button>
        </>
      )}
      {s.status === 'downloading' && (
        <>
          <p className="text-sm font-medium">Descargando {s.percent}%…</p>
          <div className="mt-2 h-2 rounded-full bg-raised overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-orange-600 to-orange-400 transition-[width] duration-300" style={{ width: `${s.percent}%` }} /></div>
        </>
      )}
      {s.status === 'downloaded' && (
        <>
          <div className="flex items-start gap-2">
            <p className="flex-1 text-sm font-medium leading-snug">v{s.version} lista para instalar</p>
            <button onClick={() => setHidden(`${s.status}:${s.version}`)} aria-label="Cerrar" title="Cerrar" className="p-0.5 text-muted hover:text-ink"><X size={15} /></button>
          </div>
          <p className="text-xs text-muted mt-0.5">Si la cierras, se instalará al salir del programa.</p>
          <button onClick={() => api.install()} className={`${btn} mt-2.5 w-full`}><RefreshCw size={15} /> Reiniciar e instalar</button>
        </>
      )}
    </div>
  );
}
