// Balance (Wheel of Life): áreas puntuables de 1 a 10 y evaluaciones guardadas por fecha.
// Estado: balanceAreas [{ id, name }] · balanceLog [{ id, date 'YYYY-MM-DD', scores { areaId: n }, note }] (orden por fecha).
export const defaultBalanceAreas = () => [
  { id: 'uni', name: 'Uni' },
  { id: 'deporte', name: 'Deporte' },
  { id: 'descanso', name: 'Descanso' },
  { id: 'social', name: 'Social' },
  { id: 'orden', name: 'Hábitos/Orden' },
  { id: 'ocio', name: 'Ocio' },
];

export const MAX_SCORE = 10;
export const REVIEW_EVERY_DAYS = 30;

const clamp = (v) => Math.max(0, Math.min(MAX_SCORE, Number(v) || 0));

// Punto del radar para el eje i de n con valor v (0..10). Centro (cx, cy), radio r. El eje 0 apunta arriba.
export function radarPoint(i, n, v, cx, cy, r) {
  const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const rad = (clamp(v) / MAX_SCORE) * r;
  return { x: cx + rad * Math.cos(ang), y: cy + rad * Math.sin(ang), cos: Math.cos(ang), sin: Math.sin(ang) };
}

// "x,y x,y ..." para <polygon>. Un área sin nota cuenta 0.
export function polygonPoints(areas, scores, cx, cy, r) {
  return areas
    .map((a, i) => {
      const p = radarPoint(i, areas.length, scores?.[a.id] ?? 0, cx, cy, r);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');
}

// Cambio de cada área respecto a la evaluación anterior (null si no hay dato en alguna de las dos)
export function deltas(areas, cur, prev) {
  return areas.map((a) => {
    const c = cur?.scores?.[a.id];
    const p = prev?.scores?.[a.id];
    return { id: a.id, name: a.name, value: c ?? null, delta: c != null && p != null ? c - p : null };
  });
}

export function daysSince(dateStamp, now) {
  const [y, m, d] = dateStamp.split('-').map(Number);
  return Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(y, m - 1, d)) / 86400000);
}
