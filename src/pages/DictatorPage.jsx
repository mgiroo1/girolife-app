import { useMemo, useState } from 'react';
import { Flame, Moon, Smile, ThumbsDown, ThumbsUp, Zap } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { useTypewriter } from '../hooks/useTypewriter.js';
import { computeStats } from '../lib/stats.js';
import { buildVerdict } from '../lib/verdict.js';
import { habitsSummary } from '../lib/habits.js';
import { SCALE_BG, SCALE_TEXT, fmt1, habitInsights, weekMood } from '../lib/mood.js';
import DictatorMascot from '../components/DictatorMascot.jsx';
import { Card, Segmented } from '../components/ui.jsx';

const PERIODS = [
  { v: 'day', l: 'Día' },
  { v: 'week', l: 'Semana' },
  { v: 'month', l: 'Mes' },
];
const LABEL = { day: 'diaria', week: 'semanal', month: 'mensual' };
const WHEN = { day: 'de hoy', week: 'de la semana', month: 'del mes' };
const TONE_BORDER = {
  good: 'border-emerald-500/60',
  warn: 'border-amber-500/60',
  bad: 'border-red-500/70',
  neutral: 'border-line',
};
const TONE_TEXT = {
  good: 'text-emerald-500',
  warn: 'text-amber-500',
  bad: 'text-red-500',
  neutral: 'text-line',
};

export default function DictatorPage({ onCloseDay }) {
  const { tasks, log, habits, habitLog, moodLog } = useStore();
  const now = useNow(60000);
  const [period, setPeriod] = useState('week');
  const stats = useMemo(() => computeStats({ tasks, log }, now, period), [tasks, log, now, period]);
  const hs = useMemo(() => habitsSummary(habits, habitLog, now), [habits, habitLog, now]);
  const wm = useMemo(() => weekMood(moodLog, now), [moodLog, now]);
  const insights = useMemo(() => habitInsights(habits, habitLog, moodLog, now), [habits, habitLog, moodLog, now]);
  const verdict = useMemo(
    () => buildVerdict(stats, period, hs, { week: wm, insights }),
    [stats, period, hs, wm, insights],
  );
  const { shown, done: spoken } = useTypewriter(verdict.message);
  const d = stats.discipline;

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">El Dictador</h1>
        <button
          onClick={onCloseDay}
          className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/50 text-red-500 px-3 py-1.5 text-sm"
        >
          <Moon size={15} /> Cierre del día
        </button>
      </div>

      <div className="flex justify-center">
        <Segmented value={period} onChange={setPeriod} options={PERIODS} />
      </div>

      {/* El Dictador en el centro, dentro de un círculo, hablando */}
      <section className="flex flex-col items-center">
        <p className="text-[11px] uppercase tracking-wider text-red-500 font-semibold mb-3">
          Veredicto del Dictador · {WHEN[period]}
        </p>

        <div
          className="relative rounded-full"
          style={{
            width: 220,
            height: 220,
            background:
              'radial-gradient(circle at 50% 42%, rgb(220 38 38 / 0.30), rgb(220 38 38 / 0.07) 55%, transparent 72%)',
            boxShadow: 'inset 0 0 0 1px rgb(var(--c-line)), 0 24px 60px -24px rgb(220 38 38 / 0.45)',
          }}
        >
          <div className="absolute inset-3 rounded-full border border-line/70" />
          <div className="absolute left-1/2 -translate-x-1/2" style={{ top: 27 }}>
            <DictatorMascot mood={verdict.mood} size={132} talking={!spoken} />
          </div>
          {/* Cola del globo: sale de la boca */}
          <svg
            className={`absolute left-1/2 -translate-x-1/2 z-30 ${TONE_TEXT[verdict.tone]}`}
            style={{ top: 156 }}
            width="30"
            height="42"
            viewBox="0 0 30 42"
            aria-hidden
          >
            <path
              d="M1 42 L15 0 L29 42"
              fill="rgb(var(--c-surface))"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div
          className={`relative z-20 -mt-9 w-full max-w-lg rounded-2xl border-2 bg-surface p-4 pt-5 ${TONE_BORDER[verdict.tone]}`}
        >
          <p className="font-bold text-base mb-1">{verdict.title}</p>
          <div className="relative">
            <p className="invisible text-sm leading-relaxed" aria-hidden>
              {verdict.message}
            </p>
            <p className="absolute inset-0 text-sm leading-relaxed text-ink/90">
              {shown}
              {!spoken && <span className="caret ml-0.5">▍</span>}
            </p>
          </div>
        </div>
      </section>

      {/* Disciplina */}
      <Card>
        <div className="flex items-end justify-between mb-2">
          <h2 className="text-sm font-semibold">Disciplina {LABEL[period]}</h2>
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

      {/* Ánimo y energía (media semanal) */}
      <Card>
        <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Smile size={16} className="text-red-500" /> Ánimo y energía · esta semana
        </h2>
        {wm.n > 0 ? (
          <>
            <div className="grid grid-cols-2 gap-4">
              {[
                { k: 'mood', l: 'Ánimo', v: wm.mood, p: wm.prevMood, I: Smile },
                { k: 'energy', l: 'Energía', v: wm.energy, p: wm.prevEnergy, I: Zap },
              ].map(({ k, l, v, p, I }) => (
                <div key={k}>
                  <p className={`text-3xl font-bold tabular-nums ${v != null ? SCALE_TEXT[Math.round(v)] : ''}`}>
                    {v != null ? fmt1(v) : '—'}
                    <span className="text-sm font-normal text-muted"> /5</span>
                  </p>
                  <p className="text-sm text-muted flex items-center gap-1">
                    <I size={13} /> {l}
                    {v != null && p != null && Math.abs(v - p) >= 0.1 && (
                      <span className={v >= p ? 'text-emerald-500' : 'text-red-500'}>
                        {' '}
                        · {v >= p ? '+' : '−'}
                        {fmt1(Math.abs(v - p))} vs. anterior
                      </span>
                    )}
                  </p>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5 mt-4">
              {wm.days.map((d, i) => (
                <div key={i} className="text-center space-y-1" title={d.note || undefined}>
                  <p className="text-[10px] text-muted">{'LMXJVSD'[i]}</p>
                  {[d.mood, d.energy].map((v, j) => (
                    <div
                      key={j}
                      className={`h-3.5 rounded-md ${v ? SCALE_BG[v] : 'bg-raised border border-line'}`}
                      aria-label={`${j === 0 ? 'Ánimo' : 'Energía'} ${v ?? 'sin dato'}`}
                    />
                  ))}
                </div>
              ))}
            </div>
            <p className="text-[11px] text-muted mt-2">Fila de arriba: ánimo · fila de abajo: energía.</p>
            {wm.days.filter((d) => d.note).slice(-1).map((d) => (
              <p key="n" className="text-sm mt-2 italic text-muted">«{d.note}»</p>
            ))}
          </>
        ) : (
          <p className="text-sm text-muted">Sin datos esta semana. Rellena Ánimo y Energía en el «Cierre del día».</p>
        )}
        {insights.length > 0 && (
          <div className="mt-4 border-t border-line pt-3 space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-muted">Cruce con tus hábitos</p>
            {insights.map((i) => (
              <p key={i.habit + i.metric} className="text-sm">
                Tu {i.metric === 'energy' ? 'energía' : 'ánimo'} baja{' '}
                <span className="text-red-500 font-semibold">{fmt1(i.gap)}</span> los días que incumples «{i.habit}»{' '}
                <span className="text-muted">
                  ({fmt1(i.withoutAvg)} vs {fmt1(i.withAvg)})
                </span>
              </p>
            ))}
          </div>
        )}
      </Card>

      {/* Hábitos */}
      {hs.count > 0 && (
        <Card>
          <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Flame size={16} className="text-amber-500" /> Hábitos
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-3xl font-bold tabular-nums">{hs.best ? hs.best.streak : 0}</p>
              <p className="text-sm text-muted">
                {hs.best && hs.best.streak > 0 ? `días de racha más larga activa · ${hs.best.name}` : 'sin ninguna racha activa'}
              </p>
            </div>
            <div>
              <p className={`text-3xl font-bold tabular-nums ${hs.broken.length ? 'text-red-500' : ''}`}>{hs.broken.length}</p>
              <p className="text-sm text-muted">hábitos rotos esta semana</p>
            </div>
          </div>
          {hs.broken.length > 0 && (
            <ul className="mt-3 space-y-1">
              {hs.broken.map((b) => (
                <li key={b.name} className="flex justify-between gap-2 text-sm">
                  <span className="truncate">{b.name}</span>
                  <span className="text-red-500 shrink-0">{b.missed} {b.missed === 1 ? 'día' : 'días'} fallado{b.missed === 1 ? '' : 's'}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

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
          <p className="text-sm text-muted">Sin fallos registrados en este periodo. Ya llegará la primera excusa.</p>
        )}
      </Card>
    </div>
  );
}
