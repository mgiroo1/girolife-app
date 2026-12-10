import { useEffect, useRef, useState } from 'react';
import { Timer, X } from 'lucide-react';

const PRESETS = [
  { s: 60, l: '60s' },
  { s: 90, l: '90s' },
  { s: 120, l: '2m' },
];
const mmss = (ms) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

// Temporizador de descanso flotante. Siempre montado en App para no perder la cuenta al cambiar de pestaña.
export default function RestTimer({ active, onGymTab }) {
  const [end, setEnd] = useState(null);
  const [left, setLeft] = useState(0);
  const [open, setOpen] = useState(false);
  const [finished, setFinished] = useState(false);
  const total = useRef(0);

  useEffect(() => {
    if (!end) return undefined;
    const tick = () => {
      const l = end - Date.now();
      if (l <= 0) {
        setEnd(null);
        setLeft(0);
        setFinished(true);
        try {
          navigator.vibrate?.([300, 150, 300, 150, 500]);
        } catch {
          /* sin vibración */
        }
      } else setLeft(l);
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [end]);

  // Al acabar el entreno se descarta el temporizador
  useEffect(() => {
    if (!active) {
      setEnd(null);
      setFinished(false);
      setOpen(false);
    }
  }, [active]);

  if (!active || (!onGymTab && !end && !finished)) return null;

  const start = (s) => {
    total.current = s * 1000;
    setFinished(false);
    setEnd(Date.now() + s * 1000);
    setOpen(false);
  };
  const stop = () => {
    setEnd(null);
    setFinished(false);
    setOpen(false);
  };
  const pct = end ? Math.min(100, Math.max(0, (1 - left / total.current) * 100)) : 0;

  return (
    <div className="fixed right-3 z-40 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-4">
      {open && (
        <div className="mb-2 rounded-2xl border border-line bg-surface shadow-lg p-3 space-y-2 w-56">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-muted">Descanso</p>
            <button onClick={() => setOpen(false)} aria-label="Cerrar" className="text-muted">
              <X size={16} />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {PRESETS.map((p) => (
              <button key={p.s} onClick={() => start(p.s)} className="rounded-xl border border-line bg-raised py-2 text-sm font-medium">
                {p.l}
              </button>
            ))}
          </div>
          {end && (
            <button onClick={stop} className="w-full text-xs text-muted hover:text-red-500">
              Parar
            </button>
          )}
        </div>
      )}
      <button
        onClick={() => (finished ? stop() : setOpen((v) => !v))}
        aria-label="Temporizador de descanso"
        className={`relative overflow-hidden ml-auto flex items-center gap-2 rounded-full border px-4 py-2.5 shadow-lg tabular-nums font-semibold ${
          finished ? 'bg-red-600 border-red-600 text-white animate-pulse' : 'bg-surface border-red-500/60 text-ink'
        }`}
      >
        {end && <span className="absolute inset-y-0 left-0 bg-red-600/25" style={{ width: `${pct}%` }} />}
        <Timer size={16} className="relative" />
        <span className="relative text-sm">{finished ? '¡Descanso listo!' : end ? mmss(left) : 'Descanso'}</span>
      </button>
    </div>
  );
}
