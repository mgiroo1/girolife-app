// Gráfica limpia del peso máximo por sesión: línea sobre rejilla tenue.
// Eje Y con números enteros «redondos»; eje X con el primer día de cada mes (y el inicio/fin si caben).
const W = 340;
const H = 190;
const PAD = { l: 36, r: 14, t: 14, b: 28 };
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const parse = (stamp) => {
  const [y, m, d] = stamp.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const label = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
const STEPS = [1, 2, 5, 10, 20, 25, 50, 100];

// Marcas del eje Y: enteros con un paso «bonito», entre 3 y 6 marcas
function niceTicks(min, max) {
  const span = Math.max(max - min, 1);
  const step = STEPS.find((s) => span / s <= 5) || 100;
  const lo = Math.max(0, Math.floor(min / step) * step);
  let hi = Math.ceil(max / step) * step;
  if (hi === lo) hi = lo + step;
  const ticks = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(v);
  return { ticks, lo, hi };
}

export default function ProgressChart({ points }) {
  if (!points.length) return null;
  const kgs = points.map((p) => p.kg);
  const { ticks, lo, hi } = niceTicks(Math.min(...kgs), Math.max(...kgs));
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const t0 = parse(points[0].date).getTime();
  const t1 = parse(points[points.length - 1].date).getTime();
  const single = points.length === 1 || t1 === t0;
  const x = (t) => PAD.l + (single ? iw / 2 : ((t - t0) / (t1 - t0)) * iw);
  const px = (p) => x(parse(p.date).getTime());
  const y = (v) => PAD.t + ih - ((v - lo) / (hi - lo)) * ih;
  const line = points.map((p) => `${px(p).toFixed(1)},${y(p.kg).toFixed(1)}`).join(' ');

  // Etiquetas del eje X: primero de cada mes dentro del rango + inicio y fin si no se pisan
  const months = [];
  if (!single) {
    const d = parse(points[0].date);
    for (let c = new Date(d.getFullYear(), d.getMonth() + 1, 1); c.getTime() <= t1; c = new Date(c.getFullYear(), c.getMonth() + 1, 1)) {
      months.push(c);
    }
  }
  const labels = [];
  const fits = (xx) => labels.every((l) => Math.abs(l.x - xx) >= 40);
  for (const m of months) labels.push({ x: x(m.getTime()), text: label(m), grid: true });
  const first = { x: x(t0), text: label(parse(points[0].date)) };
  const last = { x: x(t1), text: label(parse(points[points.length - 1].date)) };
  if (fits(first.x)) labels.push(first);
  if (!single && fits(last.x)) labels.push(last);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-3xl mx-auto" role="img" aria-label="Evolución del peso máximo">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="rgb(var(--c-line))" strokeWidth="1" />
          <text x={PAD.l - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize="10" fill="rgb(var(--c-muted))">
            {t}
          </text>
        </g>
      ))}
      {labels.map((l, i) => (
        <g key={i}>
          {l.grid && <line x1={l.x} x2={l.x} y1={PAD.t} y2={PAD.t + ih} stroke="rgb(var(--c-line))" strokeWidth="1" strokeDasharray="2 3" />}
          <text x={l.x} y={H - 8} textAnchor="middle" fontSize="10" fill="rgb(var(--c-muted))">
            {l.text}
          </text>
        </g>
      ))}
      {points.length > 1 && (
        <polyline points={line} fill="none" stroke="rgb(239 68 68)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
      )}
      {points.map((p) => (
        <circle key={p.date} cx={px(p)} cy={y(p.kg)} r="3.5" fill="rgb(239 68 68)" />
      ))}
    </svg>
  );
}
