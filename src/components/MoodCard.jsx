import { useMemo } from 'react';
import { Smile, Zap } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { SCALE_BG, SCALE_TEXT, fmt1, habitInsights, weekMood } from '../lib/mood.js';
import { Card } from './ui.jsx';

// Media semanal de Ánimo y Energía (del «Cierre del día») y su cruce con los hábitos
export default function MoodCard() {
  const { habits, habitLog, moodLog } = useStore();
  const now = useNow(60000);
  const wm = useMemo(() => weekMood(moodLog, now), [moodLog, now]);
  const insights = useMemo(() => habitInsights(habits, habitLog, moodLog, now), [habits, habitLog, moodLog, now]);
  return (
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
  );
}
