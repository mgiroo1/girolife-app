import { useState } from 'react';
import { MAX_SCORE, radarPoint } from '../lib/balance.js';
import { fmtMonthName } from '../lib/dates.js';

const ORANGE = '#f97316';
const SW = 700, SH = 430, CX = SW / 2, CY = 215, R = 150;
const RINGS = [2, 4, 6, 8, 10];
const fmt1 = (n) => String(Number(n.toFixed(1))).replace('.', ',');
const dateShort = (stamp) => new Date(`${stamp}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '');
const monthOf = (stamp) => fmtMonthName(new Date(`${stamp}T12:00:00`)).slice(0, 3).toLowerCase();

const path = (areas, scores) =>
  `M${areas.map((a, i) => { const p = radarPoint(i, areas.length, scores?.[a.id] ?? 0, CX, CY, R); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }).join(' L')} Z`;

// Rueda de la vida: radar poligonal, etiquetas con nota y variación, y panel de evolución al pasar el ratón
export default function LifeWheel({ areas, current, previous, reviews }) {
  const [hover, setHover] = useState(null);
  const [pinned, setPinned] = useState(null);
  const active = pinned || hover;
  const n = areas.length;
  const mean = (r) => {
    const v = areas.map((a) => r?.scores?.[a.id]).filter((x) => x != null);
    return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null;
  };
  const m = mean(current);
  const mp = previous ? mean(previous) : null;
  const history = active && reviews ? reviews.filter((r) => r.scores?.[active] != null).slice(-6) : [];
  const activeArea = areas.find((a) => a.id === active);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${SW} ${SH}`} className="w-full max-h-[460px]" role="img" aria-label="Rueda de la vida">
        <defs>
          <radialGradient id="wheelfill" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor={ORANGE} stopOpacity="0.15" /><stop offset="1" stopColor={ORANGE} stopOpacity="0.5" /></radialGradient>
        </defs>
        {RINGS.map((v) => (
          <path key={v} d={path(areas, Object.fromEntries(areas.map((a) => [a.id, v])))} fill="none" stroke="currentColor" opacity={v === 10 ? 0.18 : 0.09} />
        ))}
        {[2, 4, 6, 8, 10].map((v) => (
          <text key={v} x={CX + 4} y={CY - (v / MAX_SCORE) * R + 3} fontSize="8.5" fill="currentColor" opacity="0.4">{v}</text>
        ))}
        {areas.map((a, i) => {
          const e = radarPoint(i, n, 10, CX, CY, R);
          return <line key={a.id} x1={CX} y1={CY} x2={e.x} y2={e.y} stroke={active === a.id ? ORANGE : 'currentColor'} opacity={active === a.id ? 0.8 : 0.1} style={{ transition: 'opacity .2s' }} />;
        })}
        {previous && (
          <path d={path(areas, previous.scores)} fill="none" stroke="currentColor" opacity="0.5" strokeDasharray="5 4" strokeWidth="1.4" strokeLinejoin="round" style={{ d: `path("${path(areas, previous.scores)}")`, transition: 'd .6s cubic-bezier(.2,.8,.2,1)' }} />
        )}
        {current && (
          <path d={path(areas, current.scores)} fill="url(#wheelfill)" stroke={ORANGE} strokeWidth="2.2" strokeLinejoin="round"
            style={{ d: `path("${path(areas, current.scores)}")`, transition: 'd .6s cubic-bezier(.2,.8,.2,1)', filter: 'drop-shadow(0 0 8px rgba(249,115,22,.45))' }} />
        )}
        {areas.map((a, i) => {
          const v = current?.scores?.[a.id];
          const p = radarPoint(i, n, v ?? 0, CX, CY, R);
          const on = active === a.id;
          return (
            <g key={a.id} style={{ cursor: 'pointer' }} onMouseEnter={() => setHover(a.id)} onMouseLeave={() => setHover(null)} onClick={() => setPinned(pinned === a.id ? null : a.id)}>
              <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
              <circle cx={p.x} cy={p.y} r={on ? 7 : 4.5} fill={ORANGE} style={{ transition: 'r .2s', filter: on ? 'drop-shadow(0 0 6px #f97316)' : 'none' }} />
            </g>
          );
        })}
        {areas.map((a, i) => {
          const v = current?.scores?.[a.id];
          const pv = previous?.scores?.[a.id];
          const d = v != null && pv != null ? v - pv : null;
          const l = radarPoint(i, n, 10, CX, CY, R + 26);
          const txt = `${a.name || 'Área'} ${v ?? '—'}`;
          const delta = d == null ? '' : d > 0 ? `▲ (+${d})` : d < 0 ? `▼ (${d})` : '=';
          const w = 18 + txt.length * 6.6 + (delta ? 10 + delta.length * 6 : 0);
          const x0 = l.cos > 0.25 ? l.x : l.cos < -0.25 ? l.x - w : l.x - w / 2;
          const y0 = l.sin < -0.6 ? l.y - 22 : l.sin > 0.6 ? l.y - 2 : l.y - 11;
          const on = active === a.id;
          return (
            <g key={a.id} transform={`translate(${x0.toFixed(1)} ${y0.toFixed(1)})`} style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHover(a.id)} onMouseLeave={() => setHover(null)} onClick={() => setPinned(pinned === a.id ? null : a.id)}>
              <rect width={w} height="22" rx="7" fill="rgb(var(--c-surface))" stroke={on ? ORANGE : 'rgb(var(--c-line))'} style={{ transition: 'stroke .2s' }} />
              <text x="9" y="15" fontSize="11.5" fill="currentColor">{txt}</text>
              {delta && <text x={9 + txt.length * 6.6 + 6} y="15" fontSize="11" fill={d > 0 ? '#4ade80' : d < 0 ? '#fb7185' : '#94a3b8'}>{delta}</text>}
            </g>
          );
        })}
      </svg>

      <div className="flex items-center justify-center gap-5 text-xs text-muted -mt-2">
        {current && <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: ORANGE }} /> Actual ({monthOf(current.date)})</span>}
        {previous && <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-muted" /> Anterior ({monthOf(previous.date)})</span>}
      </div>
      {m != null && (
        <div className="flex justify-center mt-2">
          <span className="rounded-full px-3 py-1 text-xs" style={{ background: 'rgba(249,115,22,.15)', color: '#fdba74' }}>
            Media: {fmt1(m)}{mp != null && ` (${m - mp >= 0 ? '+' : '−'}${fmt1(Math.abs(m - mp))})`}
          </span>
        </div>
      )}
      {current?.note && <p className="text-center text-sm italic text-muted mt-2">«{current.note}» <span className="not-italic">{dateShort(current.date)} {new Date(`${current.date}T12:00:00`).getFullYear()}</span></p>}

      {activeArea && (
        <div className="absolute top-2 right-2 w-60 rounded-xl border border-line bg-surface/95 p-3 shadow-2xl shadow-black/50 fade-in-soft">
          <p className="text-sm font-medium">{activeArea.name} <span className="text-muted font-normal">· evolución</span></p>
          {history.length > 1 && (
            <svg viewBox="0 0 200 40" className="w-full mt-1" aria-hidden>
              <polyline fill="none" stroke={ORANGE} strokeWidth="2" strokeLinejoin="round" points={history.map((r, i) => `${(i * 200) / (history.length - 1)},${38 - (r.scores[active] / 10) * 36}`).join(' ')} />
              {history.map((r, i) => <circle key={r.id} cx={(i * 200) / (history.length - 1)} cy={38 - (r.scores[active] / 10) * 36} r="2.5" fill={ORANGE} />)}
            </svg>
          )}
          <ul className="mt-1 space-y-1 text-xs">
            {[...history].reverse().map((r) => (
              <li key={r.id} className="flex gap-2"><span className="text-muted w-14 shrink-0">{dateShort(r.date)}</span><span className="font-semibold w-4 text-right">{r.scores[active]}</span>{r.note && <span className="text-muted italic truncate">«{r.note}»</span>}</li>
            ))}
          </ul>
          {pinned && <button onClick={() => setPinned(null)} className="mt-2 text-[11px] text-muted hover:text-ink">Quitar selección</button>}
        </div>
      )}
    </div>
  );
}
