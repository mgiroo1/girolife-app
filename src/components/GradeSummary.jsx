import { AlertTriangle } from 'lucide-react';
import { fmtGrade, fmtNum, needText, subjectSummary } from '../lib/uni.js';
import GradeBar from './GradeBar.jsx';

const NEED_TONE = {
  passed: 'text-emerald-500',
  need: 'text-amber-500',
  impossible: 'text-red-500',
  failed: 'text-red-500',
  minFail: 'text-red-500',
  nodata: 'text-muted',
};

// Nota media ponderada, % evaluado, alerta de mínima y nota necesaria para el 5.
export default function GradeSummary({ exams, assignments, labs = [], compact = false, closed = false }) {
  const s = subjectSummary(exams, assignments, labs);
  // Finalizada: solo la nota y el veredicto
  if (closed) {
    const verdict = !s.hasData ? null : s.need.state === 'passed' ? 'passed' : 'failed';
    return (
      <div className={compact ? 'space-y-1.5' : 'space-y-2.5'}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <div>
            <span className={`${compact ? 'text-xl' : 'text-3xl'} font-bold tabular-nums`}>{s.hasData ? fmtGrade(s.points) : '—'}</span>
            <span className="text-xs text-muted ml-1">nota final</span>
          </div>
          {verdict && (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                verdict === 'passed' ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-500' : 'border-red-500/60 bg-red-500/10 text-red-500'
              }`}
            >
              {verdict === 'passed' ? 'Aprobada' : 'Suspendida'}
            </span>
          )}
        </div>
        <GradeBar value={s.hasData ? s.points : 0} compact={compact} labels={!compact} />
      </div>
    );
  }
  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2.5'}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <div>
          <span className={`${compact ? 'text-xl' : 'text-3xl'} font-bold tabular-nums`}>
            {s.hasData ? fmtGrade(s.points) : '—'}
          </span>
          <span className="text-xs text-muted ml-1">acumulada sobre 10</span>
        </div>
        <span className="text-xs text-muted tabular-nums">{fmtNum(s.evaluated)}% evaluado</span>
      </div>
      <GradeBar value={s.hasData ? s.points : 0} compact={compact} labels={!compact} />
      {s.failedMins.length > 0 && (
        <div className="flex items-start gap-1.5 rounded-lg border border-red-500/60 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-500">
          <AlertTriangle size={14} className="shrink-0 mt-px" />
          <span>
            Suspenso por mínima en {s.failedMins.map((x) => `${x.name} (${fmtGrade(x.grade)} < ${fmtGrade(x.minGrade)})`).join(', ')}
          </span>
        </div>
      )}
      {!(s.need.state === 'minFail') && (
        <p className={`text-xs ${NEED_TONE[s.need.state]}`}>{needText(s)}</p>
      )}
    </div>
  );
}
