import { AlertTriangle } from 'lucide-react';
import { fmtNum, needText, subjectSummary } from '../lib/uni.js';

const NEED_TONE = {
  passed: 'text-emerald-500',
  need: 'text-amber-500',
  impossible: 'text-red-500',
  failed: 'text-red-500',
  minFail: 'text-red-500',
  nodata: 'text-muted',
};

// Nota media ponderada, % evaluado, alerta de mínima y nota necesaria para el 5.
export default function GradeSummary({ exams, assignments, labs = [], compact = false }) {
  const s = subjectSummary(exams, assignments, labs);
  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2.5'}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <div>
          <span className={`${compact ? 'text-xl' : 'text-3xl'} font-bold tabular-nums`}>
            {s.average == null ? '—' : fmtNum(s.average)}
          </span>
          <span className="text-xs text-muted ml-1">media ponderada</span>
        </div>
        <span className="text-xs text-muted tabular-nums">{fmtNum(s.evaluated)}% evaluado</span>
      </div>
      <div className="h-1.5 rounded-full bg-raised overflow-hidden">
        <div className="h-full rounded-full bg-red-500" style={{ width: `${s.evaluated}%` }} />
      </div>
      {s.failedMins.length > 0 && (
        <div className="flex items-start gap-1.5 rounded-lg border border-red-500/60 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-500">
          <AlertTriangle size={14} className="shrink-0 mt-px" />
          <span>
            Suspenso por mínima en {s.failedMins.map((x) => `${x.name} (${fmtNum(x.grade)} < ${fmtNum(x.minGrade)})`).join(', ')}
          </span>
        </div>
      )}
      {!(s.need.state === 'minFail') && (
        <p className={`text-xs ${NEED_TONE[s.need.state]}`}>{needText(s)}</p>
      )}
    </div>
  );
}
