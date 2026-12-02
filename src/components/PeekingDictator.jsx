import { useEffect, useRef, useState } from 'react';
import DictatorMascot from './DictatorMascot.jsx';

// El Dictador se asoma por un borde al azar (derecha, abajo, izquierda, arriba),
// se queda un rato mirando y se esconde. A veces vuelve a asomarse enseguida.
const EDGES = ['right', 'bottom', 'left', 'top'];
const ROTATION = { right: -90, left: 90, bottom: 0, top: 180 };
const rnd = (a, b) => a + Math.random() * (b - a);

function translate(edge, shown, depth) {
  const off = shown ? (1 - depth) * 100 : 100; // % del propio tamaño que queda fuera de la pantalla
  if (edge === 'right') return `translateX(${off}%)`;
  if (edge === 'left') return `translateX(${-off}%)`;
  if (edge === 'bottom') return `translateY(${off}%)`;
  return `translateY(${-off}%)`;
}

function position(edge, pos, size) {
  const c = `calc(${pos}% - ${size / 2}px)`;
  if (edge === 'right') return { right: 0, top: c };
  if (edge === 'left') return { left: 0, top: c };
  if (edge === 'bottom') return { bottom: 0, left: c };
  return { top: 0, left: c };
}

export default function PeekingDictator() {
  const [p, setP] = useState(null);
  const timers = useRef([]);
  const lastEdge = useRef(null);
  const alive = useRef(true);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    alive.current = true;

    const later = (fn, ms) => {
      const id = setTimeout(() => alive.current && fn(), ms);
      timers.current.push(id);
    };
    const schedule = (ms) => later(() => peek(), ms);

    function peek(repeatEdge) {
      if (document.hidden) {
        schedule(8000);
        return;
      }
      let edge = repeatEdge;
      if (!edge) {
        do {
          edge = EDGES[Math.floor(Math.random() * EDGES.length)];
        } while (edge === lastEdge.current);
      }
      lastEdge.current = edge;

      setP({
        edge,
        size: Math.round(rnd(72, 120)),
        depth: rnd(0.38, 0.62),
        pos: rnd(14, 82),
        mood: Math.random() < 0.7 ? 'angry' : 'neutral',
        shown: false,
      });
      const dwell = rnd(1200, 4200);
      later(() => setP((c) => c && { ...c, shown: true }), 60);
      later(() => setP((c) => c && { ...c, shown: false }), 60 + 520 + dwell);
      later(() => {
        setP(null);
        if (Math.random() < 0.25) later(() => peek(edge), rnd(900, 2200));
        else schedule(rnd(10000, 15000) + Math.random() * Math.random() * 75000);
      }, 60 + 520 + dwell + 650);
    }

    schedule(rnd(5000, 12000));
    return () => {
      alive.current = false;
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, []);

  if (!p) return null;
  const { edge, size, depth, pos, mood, shown } = p;
  return (
    <div aria-hidden className="fixed inset-0 z-[55] overflow-hidden pointer-events-none">
      <div
        style={{
          position: 'absolute',
          width: size,
          height: size,
          ...position(edge, pos, size),
          transform: `${translate(edge, shown, depth)} rotate(${ROTATION[edge]}deg)`,
          transition: 'transform 520ms cubic-bezier(.22,1.2,.36,1)',
        }}
      >
        <div className="w-full h-full flex items-center justify-center">
          <DictatorMascot mood={mood} size={size / 1.25} />
        </div>
      </div>
    </div>
  );
}
