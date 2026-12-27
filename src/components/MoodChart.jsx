import { useMemo, useState } from 'react';
import { addDays, fmtMonthName, fmtMonthYear, localDateStamp, startOfWeek } from '../lib/dates.js';

const MOOD = '#f97316';
const ENERGY = '#2dd4bf';
const fmt1 = (n) => (n == null ? '—' : String(Number(n.toFixed(1))).replace('.', ','));
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

// Serie del periodo: un punto por día (semana, mes) o por mes (año)
export function moodSeries(moodLog, mode, anchor) {
  const by = Object.fromEntries(moodLog.map((r) => [r.date, r]));
  if (mode === 'year') {
    return Array.from({ length: 12 }, (_, m) => {
      const key = `${anchor.getFullYear()}-${String(m + 1).padStart(2, '0')}`;
      const l = moodLog.filter((r) => r.date.startsWith(key));
      return { label: fmtMonthName(new Date(anchor.getFullYear(), m, 1)).slice(0, 3).toLowerCase(), full: fmtMonthName(new Date(anchor.getFullYear(), m, 1)), mood: avg(l.map((r) => r.mood).filter((v) => v != null)), energy: avg(l.map((r) => r.energy).filter((v) => v != null)), note: '' };
    });
  }
  const days = mode === 'week'
    ? Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(anchor), i))
    : Array.from({ length: new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate() }, (_, i) => new Date(anchor.getFullYear(), anchor.getMonth(), i + 1));
  return days.map((d) => {
    const r = by[localDateStamp(d)];
    return { label: String(d.getDate()), full: `${d.getDate()} ${fmtMonthName(d).slice(0, 3).toLowerCase()}`, mood: r?.mood ?? null, energy: r?.energy ?? null, note: r?.note || '' };
  });
}

// Spline de Catmull-Rom → Béziers cúbicas
function spline(pts, lo, hi) {
  if (pts.length < 2) return '';
  const cl = (y) => Math.min(Math.max(y, lo), hi);
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${cl(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${cl(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}
const segments = (pts) => {
  const out = [];
  let cur = [];
  for (const p of pts) {
    if (p) cur.push(p);
    else if (cur.length) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
};

export default function MoodChart({ series, mode, compact = false }) {
  const [hov, setHov] = useState(null);
  const W = compact ? 520 : 1000, H = compact ? 210 : 230, L = compact ? 26 : 34, R = 14, T = 12, B = compact ? 24 : 26;
  const fs = compact ? 13 : 11;
  const n = series.length;
  const x = (i) => (n === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (n - 1));
  const y = (v) => T + ((5 - v) / 4) * (H - T - B);
  const lines = useMemo(
    () => [
      { k: 'mood', color: MOOD, gid: 'gm' },
      { k: 'energy', color: ENERGY, gid: 'ge' },
    ].map((s) => {
      const pts = series.map((p, i) => (p[s.k] != null ? [x(i), y(p[s.k])] : null));
      return { ...s, segs: segments(pts) };
    }),
    [series],
  );
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHov(Math.min(Math.max(Math.round(((px - L) / (W - L - R)) * (n - 1)), 0), n - 1));
  };
  const tickIdx = series.map((_, i) => i).filter((i) => (mode === 'month' ? i === 0 || i === n - 1 ? true : (i + 1) % 5 === 0 && n - 1 - i >= 3 : true));
  const h = hov != null ? series[hov] : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseMove={onMove} onMouseLeave={() => setHov(null)} role="img" aria-label="Ánimo y energía">
        <defs>
          {lines.map((s) => (
            <linearGradient key={s.gid} id={s.gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={s.color} stopOpacity="0.38" /><stop offset="1" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {[1, 2, 3, 4, 5].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="currentColor" opacity={v === 1 ? 0.18 : 0.08} strokeDasharray={v === 1 ? '' : '3 5'} />
            <text x={L - 10} y={y(v) + 3} textAnchor="end" fontSize={fs} fill="currentColor" opacity="0.5">{v}</text>
          </g>
        ))}
        {tickIdx.map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize={fs} fill="currentColor" opacity="0.5">{series[i].label}</text>
        ))}
        <g key={mode + n} className="fade-in-soft">
          {lines.map((s) => s.segs.map((seg, j) => (
            <g key={`${s.k}${j}`}>
              {seg.length > 1 && (
                <>
                  <path d={`${spline(seg, T, H - B)} L${seg[seg.length - 1][0]} ${H - B} L${seg[0][0]} ${H - B} Z`} fill={`url(#${s.gid})`} />
                  <path d={spline(seg, T, H - B)} pathLength="1" fill="none" stroke={s.color} strokeWidth="2.4" strokeLinecap="round" className="draw-line" />
                </>
              )}
              {seg.length === 1 && <circle cx={seg[0][0]} cy={seg[0][1]} r="3.5" fill={s.color} />}
            </g>
          )))}
        </g>
        {h && (
          <g pointerEvents="none">
            <line x1={x(hov)} x2={x(hov)} y1={T} y2={H - B} stroke="currentColor" opacity="0.35" strokeDasharray="4 4" />
            {[['mood', MOOD], ['energy', ENERGY]].map(([k, c]) => h[k] != null && (
              <g key={k}><circle cx={x(hov)} cy={y(h[k])} r="9" fill={c} opacity="0.25" /><circle cx={x(hov)} cy={y(h[k])} r="4.5" fill={c} /></g>
            ))}
          </g>
        )}
      </svg>
      {h && (
        <div className="absolute z-10 pointer-events-none rounded-lg border border-line bg-surface/95 px-3 py-2 text-xs shadow-xl shadow-black/50 transition-[left] duration-100"
          style={{ left: `clamp(8px, calc(${(x(hov) / W) * 100}% - 70px), calc(100% - 190px))`, top: 0 }}>
          <p className="font-medium">{h.full}</p>
          <p><span style={{ color: MOOD }}>●</span> Ánimo: {mode === 'year' ? fmt1(h.mood) : h.mood ?? '—'}/5 <span className="text-muted">·</span> <span style={{ color: ENERGY }}>●</span> Energía: {mode === 'year' ? fmt1(h.energy) : h.energy ?? '—'}/5</p>
          {h.note && <p className="text-muted italic mt-0.5 max-w-[220px]">«{h.note}»</p>}
        </div>
      )}
    </div>
  );
}
export { MOOD, ENERGY, fmt1, avg };
