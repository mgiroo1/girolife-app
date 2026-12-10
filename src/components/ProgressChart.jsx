// Gráfica limpia del peso máximo por sesión: línea roja sobre rejilla tenue.
const W = 340;
const H = 190;
const PAD = { l: 36, r: 12, t: 14, b: 26 };
const fmtShort = (stamp) => {
  const [, m, d] = stamp.split('-');
  return `${Number(d)}/${Number(m)}`;
};

export default function ProgressChart({ points }) {
  if (!points.length) return null;
  const kgs = points.map((p) => p.kg);
  let lo = Math.min(...kgs);
  let hi = Math.max(...kgs);
  if (hi === lo) {
    lo = Math.max(0, lo - 5);
    hi += 5;
  }
  const pad = (hi - lo) * 0.1;
  lo = Math.max(0, lo - pad);
  hi += pad;
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (i) => PAD.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v) => PAD.t + ih - ((v - lo) / (hi - lo)) * ih;
  const ticks = [lo, (lo + hi) / 2, hi];
  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.kg).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Evolución del peso máximo">
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="rgb(var(--c-line))" strokeWidth="1" />
          <text x={PAD.l - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize="10" fill="rgb(var(--c-muted))">
            {Math.round(t * 10) / 10}
          </text>
        </g>
      ))}
      {points.length > 1 && (
        <polyline points={line} fill="none" stroke="rgb(239 68 68)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
      )}
      {points.map((p, i) => (
        <circle key={p.date} cx={x(i)} cy={y(p.kg)} r="3.5" fill="rgb(239 68 68)" />
      ))}
      <text x={x(0)} y={H - 8} textAnchor={points.length === 1 ? 'middle' : 'start'} fontSize="10" fill="rgb(var(--c-muted))">
        {fmtShort(points[0].date)}
      </text>
      {points.length > 1 && (
        <text x={x(points.length - 1)} y={H - 8} textAnchor="end" fontSize="10" fill="rgb(var(--c-muted))">
          {fmtShort(points[points.length - 1].date)}
        </text>
      )}
    </svg>
  );
}
