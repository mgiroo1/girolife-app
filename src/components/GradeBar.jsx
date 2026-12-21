import { useEffect, useState } from 'react';
import { gradeColor } from '../lib/uni.js';

// Barra de nota 0-10 con forma de cometa: cola que se desvanece, cabeza brillante y destello.
// Rojo por debajo de 5; de 5 a 10 pasa de naranja a verde. La marca del 5 es la línea de aprobado.
export default function GradeBar({ value, compact = false, labels = false }) {
  const v = Math.max(0, Math.min(10, Number(value) || 0));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(v));
    return () => cancelAnimationFrame(id);
  }, [v]);
  const pct = (shown / 10) * 100;
  const c = gradeColor(v);
  const h = compact ? 'h-1.5' : 'h-2.5';
  return (
    <div className="w-full">
      <div className={`relative ${h} rounded-full bg-raised`}>
        {/* línea del 5 */}
        <span className="absolute top-[-2px] bottom-[-2px] left-1/2 w-px bg-ink/30" />
        <div
          className="absolute inset-y-0 left-0 rounded-full overflow-hidden"
          style={{
            width: `${pct}%`,
            transition: 'width 0.9s cubic-bezier(0.2, 0.8, 0.2, 1), background 0.6s',
            background: `linear-gradient(90deg, ${gradeColor(v, 0.08)} 0%, ${gradeColor(v, 0.55)} 55%, ${c} 100%)`,
          }}
        >
          <span
            className="gb-shimmer absolute inset-y-0 left-0 w-1/3"
            style={{ background: 'linear-gradient(90deg, transparent, rgb(255 255 255 / 0.35), transparent)' }}
          />
        </div>
        {v > 0 && (
          <span
            className="gb-head absolute top-1/2 rounded-full"
            style={{
              left: `${pct}%`,
              width: compact ? 7 : 10,
              height: compact ? 7 : 10,
              background: c,
              boxShadow: `0 0 10px 2px ${gradeColor(v, 0.8)}`,
              transition: 'left 0.9s cubic-bezier(0.2, 0.8, 0.2, 1)',
            }}
          />
        )}
      </div>
      {labels && (
        <div className="relative mt-1 h-3 text-[10px] text-muted tabular-nums">
          <span className="absolute left-0">0</span>
          <span className="absolute left-1/2 -translate-x-1/2">5</span>
          <span className="absolute right-0">10</span>
        </div>
      )}
    </div>
  );
}
