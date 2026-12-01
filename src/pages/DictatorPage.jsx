import { useMemo, useState } from 'react';
import { Moon, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { computeStats } from '../lib/stats.js';
import { buildVerdict } from '../lib/verdict.js';
import DictatorMascot from '../components/DictatorMascot.jsx';
import { Card } from '../components/ui.jsx';

const TONE = {
  good: 'border-emerald-500/60',
  warn: 'border-amber-500/60',
  bad: 'border-red-500/70',
  neutral: 'border-line',
};

export default function DictatorPage({ onCloseDay }) {
  const { tasks, log } = useStore();
  const now = useNow(60000);
  const [range, setRange] = useState('week');
  const stats = useMemo(() => computeStats({ tasks, log }, now, range), [tasks, log, now, range]);
  const verdict = useMemo(() => buildVerdict(stats), [stats]);
  const d = stats.discipline;

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">El Dictador</h1>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-line bg-raised p-0.5">
            {[
              { v: 'week', l: 'Semana' },
              { v: 'all', l: 'Todo' },
            ].map((o) => (
              <button
                key={o.v}
                onClick={() => setRange(o.v)}
                className={`px-3 py-1 text-sm rounded-[10px] ${range === o.v ? 'bg-red-600 text-white' : 'text-muted'}`}
              >
                {o.l}
              </button>
            ))}
          </div>
          <button
            onClick={onCloseDay}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/50 text-red-500 px-3 py-1.5 text-sm"
          >
            <Moon size={15} /> Cierre del día
          </button>
        </div>
      </div>

      {/* Veredicto */}
      <div className={`rounded-2xl border-2 bg-surface p-4 flex gap-4 items-center ${TONE[verdict.tone]}`}>
        <DictatorMascot mood={verdict.mood} size={72} className="shrink-0" />
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-red-500 font-semibold">Veredicto del Dictador</p>
          <p className="text-lg font-bold leading-tight mb-1">{verdict.title}</p>
          <p className="text-sm text-muted leading-relaxed">{verdict.message}</p>
        </div>
      </div>

      {/* Disciplina */}
      <Card>
        <div className="flex items-end justify-between mb-2">
          <h2 className="text-sm font-semibold">Disciplina {range === 'week' ? 'semanal' : 'total'}</h2>
          <span className="text-3xl font-bold tabular-nums">{d === null ? '—' : `${d}%`}</span>
        </div>
        <div className="h-3 rounded-full bg-raised overflow-hidden">
          <div
            className={`h-full rounded-full ${d === null ? '' : d > 80 ? 'bg-emerald-500' : d >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
            style={{ width: `${d ?? 0}%` }}
          />
        </div>
        <p className="text-xs text-muted mt-2">
          {stats.done} completadas · {stats.missed} falladas o aplazadas · {stats.total} en total
        </p>
      </Card>

      {/* Lo bueno vs lo malo */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <div className="flex items-center gap-2 text-emerald-500 mb-2">
            <ThumbsUp size={17} />
            <h2 className="text-sm font-semibold">Lo bueno</h2>
          </div>
          <p className="text-3xl font-bold tabular-nums">{stats.firstTry}</p>
          <p className="text-sm text-muted">completadas a la primera, sin aplazar.</p>
        </Card>
        <Card>
          <div className="flex items-center gap-2 text-red-500 mb-2">
            <ThumbsDown size={17} />
            <h2 className="text-sm font-semibold">Lo malo</h2>
          </div>
          <p className="text-3xl font-bold tabular-nums">{stats.enquistadas.length}</p>
          <p className="text-sm text-muted">enquistadas (pospuestas más de 2 veces).</p>
          {stats.enquistadas.length > 0 && (
            <ul className="mt-3 space-y-1">
              {stats.enquistadas.map((t) => (
                <li key={t.id} className="flex justify-between gap-2 text-sm">
                  <span className="truncate">{t.title}</span>
                  <span className="text-red-500 shrink-0">×{t.postponedCount}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Excusas */}
      <Card>
        <h2 className="text-sm font-semibold mb-3">Tus excusas</h2>
        {stats.reasonTotal ? (
          <ul className="space-y-3">
            {stats.excuses.map((e) => (
              <li key={e.reason}>
                <div className="flex justify-between text-sm mb-1">
                  <span>{e.reason}</span>
                  <span className="text-muted tabular-nums">
                    {e.pct}% · {e.count}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-raised overflow-hidden">
                  <div className="h-full rounded-full bg-red-500" style={{ width: `${e.pct}%` }} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Sin fallos registrados. Ya llegará la primera excusa.</p>
        )}
      </Card>
    </div>
  );
}
