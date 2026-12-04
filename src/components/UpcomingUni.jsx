import { GraduationCap } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { countdown, upcomingUni } from '../lib/uni.js';
import { PALETTE } from '../lib/categories.js';

// Bloque compacto de «Hoy»: exámenes (hasta 30 días) y entregas/labs (7 días) con cuenta atrás.
export default function UpcomingUni({ now, onOpen }) {
  const { subjects, exams, assignments, labs } = useStore();
  const list = upcomingUni(subjects, exams, assignments, now, 7, labs);
  if (!list.length) return null;
  return (
    <button
      onClick={onOpen}
      className="w-full text-left rounded-2xl border border-line bg-surface p-3.5 space-y-1.5 active:scale-[0.99] transition-transform"
    >
      <h2 className="text-[11px] uppercase tracking-wider text-muted flex items-center gap-1.5">
        <GraduationCap size={12} /> Uni · próximos avisos
      </h2>
      <ul className="space-y-1">
        {list.map((x) => {
          const p = PALETTE[x.subject?.color] || PALETTE.slate;
          const urgent = x.overdue || countdown(x.at, now) === 'hoy' || countdown(x.at, now) === 'mañana';
          return (
            <li key={x.key} className="flex items-center gap-2 text-sm">
              {x.subject && (
                <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${p.chip}`}>{x.subject.code}</span>
              )}
              <span className="flex-1 min-w-0 truncate">
                {x.kind === 'exam' ? 'Examen' : x.kind === 'lab' ? 'Lab' : 'Entrega'} {x.name}
              </span>
              <span className={`text-xs whitespace-nowrap ${urgent ? 'text-red-500 font-semibold' : 'text-muted'}`}>
                {x.overdue ? 'vencida' : countdown(x.at, now)}
              </span>
            </li>
          );
        })}
      </ul>
    </button>
  );
}
