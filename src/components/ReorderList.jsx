import { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';

const GAP = 8; // px entre filas (space-y-2)

// Lista ordenable: mantén pulsado el asa (⋮⋮) y arrastra arriba/abajo, o usa las flechas.
// items: [{ id }] · renderContent(item) pinta el contenido de la fila · onReorder(ids) recibe el nuevo orden.
export default function ReorderList({ items, onReorder, renderContent }) {
  const refs = useRef({});
  const [drag, setDrag] = useState(null); // { id, from, dy, startY, heights }
  const n = items.length;

  const move = (i, j) => {
    if (j < 0 || j >= n || i === j) return;
    const ids = items.map((x) => x.id);
    const [x] = ids.splice(i, 1);
    ids.splice(j, 0, x);
    onReorder(ids);
  };

  // Posición de destino según lo que se ha arrastrado (alturas medidas al empezar)
  const targetOf = (d) => {
    let t = d.from;
    let acc = 0;
    if (d.dy > 0) {
      for (let i = d.from + 1; i < n; i++) {
        if (d.dy > acc + d.heights[i] / 2) {
          t = i;
          acc += d.heights[i] + GAP;
        } else break;
      }
    } else if (d.dy < 0) {
      for (let i = d.from - 1; i >= 0; i--) {
        if (-d.dy > acc + d.heights[i] / 2) {
          t = i;
          acc += d.heights[i] + GAP;
        } else break;
      }
    }
    return t;
  };

  const start = (e, i) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const heights = items.map((it) => refs.current[it.id]?.getBoundingClientRect().height ?? 48);
    setDrag({ id: items[i].id, from: i, dy: 0, startY: e.clientY, heights });
  };
  const onMove = (e) => setDrag((d) => (d ? { ...d, dy: e.clientY - d.startY } : d));
  const end = () => {
    if (!drag) return;
    const t = targetOf(drag);
    const from = drag.from;
    setDrag(null);
    move(from, t);
  };

  const styleOf = (i, it) => {
    if (!drag) return undefined;
    if (it.id === drag.id) {
      return { transform: `translateY(${drag.dy}px)`, position: 'relative', zIndex: 20, transition: 'none' };
    }
    const t = targetOf(drag);
    const sh = drag.heights[drag.from] + GAP;
    let y = 0;
    if (drag.from < t && i > drag.from && i <= t) y = -sh;
    if (drag.from > t && i >= t && i < drag.from) y = sh;
    return { transform: `translateY(${y}px)`, transition: 'transform 150ms' };
  };

  return (
    <ul className="space-y-2">
      {items.map((it, i) => (
        <li
          key={it.id}
          ref={(el) => (refs.current[it.id] = el)}
          style={styleOf(i, it)}
          className={`flex items-center gap-2 rounded-xl border bg-surface px-2 py-2.5 ${
            drag?.id === it.id ? 'border-red-500 shadow-lg shadow-black/40' : 'border-line'
          }`}
        >
          <button
            type="button"
            aria-label="Mantén y arrastra para ordenar"
            onPointerDown={(e) => start(e, i)}
            onPointerMove={onMove}
            onPointerUp={end}
            onPointerCancel={() => setDrag(null)}
            className="touch-none cursor-grab p-1.5 text-muted"
          >
            <GripVertical size={18} />
          </button>
          <div className="flex-1 min-w-0">{renderContent(it)}</div>
          <button
            type="button"
            onClick={() => move(i, i - 1)}
            disabled={i === 0}
            aria-label="Subir"
            className="p-1.5 rounded-lg text-muted disabled:opacity-25"
          >
            <ChevronUp size={18} />
          </button>
          <button
            type="button"
            onClick={() => move(i, i + 1)}
            disabled={i === n - 1}
            aria-label="Bajar"
            className="p-1.5 rounded-lg text-muted disabled:opacity-25"
          >
            <ChevronDown size={18} />
          </button>
        </li>
      ))}
    </ul>
  );
}
