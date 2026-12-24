import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { fmtMonthYear, localDateStamp } from '../lib/dates.js';
import { exKey, fmtNum, routineColor, routineSeries, sessionSets, sessionVolume, weekStreak } from '../lib/gym.js';
import { Card, Segmented, inputCls } from './ui.jsx';
import SessionEditor from './SessionEditor.jsx';

const ORANGE = '#f97316';
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const stampOf = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const fmtAxis = (n) => (Math.abs(n) >= 1000 ? `${(Math.round(n / 100) / 10).toLocaleString('es-ES')}k` : String(Math.round(n)));
const fmtShort = (stamp) => {
  const d = new Date(`${stamp}T12:00:00`);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
};
const fmtLong = (stamp) => {
  const d = new Date(`${stamp}T12:00:00`);
  const w = d.toLocaleDateString('es-ES', { weekday: 'long' });
  return `${w.charAt(0).toUpperCase() + w.slice(1)} ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
};
export function daysAgo(stamp, today) {
  return Math.round((new Date(`${today}T12:00:00`) - new Date(`${stamp}T12:00:00`)) / 86400000);
}
const agoLabel = (n) => (n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} d`);

export function GymKpis({ sessions, now }) {
  const today = localDateStamp(now);
  const prefix = today.slice(0, 7);
  const inMonth = sessions.filter((s) => s.date.startsWith(prefix)).length;
  const streak = weekStreak(sessions, today);
  const last = [...sessions].sort((a, b) => b.date.localeCompare(a.date))[0];
  const chip = 'rounded-xl border border-line bg-surface px-3.5 py-2 text-sm';
  return (
    <div className="flex flex-wrap gap-2">
      <span className={chip}>
        <b className="tabular-nums" style={{ color: ORANGE }}>{inMonth}</b> {inMonth === 1 ? 'sesión' : 'sesiones'} en {MONTHS[now.getMonth()]}
      </span>
      <span className={chip}>
        Racha: <b className="tabular-nums" style={{ color: ORANGE }}>{streak}</b> {streak === 1 ? 'semana' : 'semanas'}
      </span>
      <span className={chip}>
        Última: {last ? <><b>{last.routineName}</b> <span className="text-muted">({agoLabel(daysAgo(last.date, today))})</span></> : <span className="text-muted">—</span>}
      </span>
    </div>
  );
}

// Calendario mensual de entrenos, coloreado por rutina
function TrainingCalendar({ sessions, names, now, onOpen }) {
  const [ref, setRef] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [sel, setSel] = useState(null);
  const y = ref.getFullYear();
  const m = ref.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const dim = new Date(y, m + 1, 0).getDate();
  const byDay = useMemo(() => {
    const map = new Map();
    sessions.forEach((s) => map.set(s.date, [...(map.get(s.date) || []), s]));
    return map;
  }, [sessions]);
  const today = localDateStamp(now);
  const cells = [...Array(lead).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)];
  const legend = names;
  const selSessions = sel ? byDay.get(sel) || [] : [];
  return (
    <Card className="space-y-3 h-full flex flex-col">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Calendario de entrenamiento</h2>
        <div className="flex items-center gap-1 text-sm">
          <button aria-label="Mes anterior" onClick={() => setRef(new Date(y, m - 1, 1))} className="p-1 text-muted hover:text-ink"><ChevronLeft size={16} /></button>
          <span className="w-36 text-center">{fmtMonthYear(ref)}</span>
          <button aria-label="Mes siguiente" onClick={() => setRef(new Date(y, m + 1, 1))} className="p-1 text-muted hover:text-ink"><ChevronRight size={16} /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted">
        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1.5 flex-1 content-around" style={{ gridAutoRows: 'minmax(2.75rem, 1fr)' }}>
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const st = stampOf(y, m, d);
          const ss = byDay.get(st);
          const col = ss ? routineColor(ss[0].routineName, names) : null;
          const isSel = sel === st;
          return (
            <button
              key={st}
              data-day={st}
              data-trained={ss ? '1' : '0'}
              onClick={() => setSel(isSel ? null : st)}
              className="mx-auto self-center h-11 w-11 rounded-full text-sm tabular-nums transition-colors flex items-center justify-center"
              style={{
                border: `2px solid ${col || (st === today ? 'rgba(255,255,255,.4)' : 'transparent')}`,
                background: ss ? `${col}${isSel ? '55' : '26'}` : isSel ? 'rgba(255,255,255,.08)' : st === today ? 'rgba(255,255,255,.04)' : 'transparent',
                color: ss ? col : '#d4d4d8',
                fontWeight: ss ? 700 : 400,
              }}
            >
              {d}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {legend.map((n) => (
          <span key={n} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: routineColor(n, names) }} /> {n}
          </span>
        ))}
      </div>
      {sel && (
        <div className="rounded-xl border border-line bg-raised p-3 space-y-2 fade-in-soft">
          <p className="text-sm font-medium">{fmtLong(sel)}</p>
          {!selSessions.length && <p className="text-xs text-muted">Sin entreno este día.</p>}
          {selSessions.map((s) => (
            <button key={s.id} onClick={() => onOpen(s)} className="w-full text-left rounded-lg border border-line bg-surface p-2.5">
              <p className="text-sm font-semibold" style={{ color: routineColor(s.routineName, names) }}>{s.routineName}</p>
              <p className="text-xs text-muted">
                {s.exercises.length} ejercicios · {sessionSets(s)} series{s.minutes ? ` · ${s.minutes} min` : ''} · {Math.round(sessionVolume(s)).toLocaleString('es-ES')} kg
              </p>
              <p className="text-xs text-muted truncate">{s.exercises.map((e) => `${e.name}`).join(', ')}</p>
              <p className="text-[11px] mt-1" style={{ color: ORANGE }}>Toca para ver y editar</p>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}

// Evolución de una rutina (peso máximo o repeticiones totales por sesión)
function RoutineEvolution({ sessions, routines, names }) {
  const options = useMemo(() => {
    const set = new Map();
    routines.forEach((r) => set.set(exKey(r.name), r.name));
    sessions.forEach((s) => s.routineName && set.set(exKey(s.routineName), s.routineName));
    return [...set.values()].filter((n) => routineSeries(sessions, n, 'reps').length);
  }, [sessions, routines]);
  const [sel, setSel] = useState('');
  const [metric, setMetric] = useState(null); // null = automático
  const [hover, setHover] = useState(null);
  const name = options.find((n) => exKey(n) === exKey(sel)) || options[0] || '';
  const hasKg = name ? routineSeries(sessions, name, 'vol').some((p) => p.value > 0) : false;
  const mt = metric === 'vol' && !hasKg ? 'reps' : metric || (hasKg ? 'vol' : 'reps');
  const pts = name ? routineSeries(sessions, name, mt) : [];
  const unit = mt === 'vol' ? 'kg' : 'reps';
  const col = name ? routineColor(name, names) : ORANGE;

  const W = 420;
  const H = 150;
  const P = { l: 38, r: 12, t: 14, b: 22 };
  let body = null;
  let best = null;
  if (pts.length) {
    const max = Math.max(...pts.map((p) => p.value), 1);
    const min = Math.min(...pts.map((p) => p.value));
    const lo = Math.max(0, min - (max - min) * 0.25);
    const hi = max + (max - min || max) * 0.15;
    const x = (i) => (pts.length === 1 ? (P.l + W - P.r) / 2 : P.l + (i * (W - P.l - P.r)) / (pts.length - 1));
    const y = (v) => H - P.b - ((v - lo) / (hi - lo || 1)) * (H - P.t - P.b);
    const xy = pts.map((p, i) => [x(i), y(p.value)]);
    let d = `M${xy[0][0]},${xy[0][1]}`;
    for (let i = 0; i < xy.length - 1; i += 1) {
      const p0 = xy[i - 1] || xy[i];
      const p1 = xy[i];
      const p2 = xy[i + 1];
      const p3 = xy[i + 2] || p2;
      d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
    }
    best = pts.reduce((b, p) => (p.value > b.value ? p : b), pts[0]);
    const ticks = [lo, (lo + hi) / 2, hi];
    body = (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseLeave={() => setHover(null)}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,.12)" strokeWidth="1" strokeDasharray="3 4" />
            <text x={P.l - 5} y={y(t) + 3} textAnchor="end" fontSize="10" fill="#fdba74">{fmtAxis(t)}</text>
          </g>
        ))}
        <path key={`${name}-${mt}`} d={d} fill="none" stroke={ORANGE} strokeWidth="2.5" strokeLinecap="round" pathLength="1" className="draw-line" />
        {xy.map(([px, py], i) => (
          <g key={i} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)}>
            <circle cx={px} cy={py} r="12" fill="transparent" />
            <circle cx={px} cy={py} r={hover === i ? 5 : 3.5} fill={ORANGE} />
          </g>
        ))}
        {[0, pts.length - 1].filter((v, i, a) => a.indexOf(v) === i).map((i) => (
          <text key={i} x={xy[i][0]} y={H - 6} textAnchor={i === 0 && pts.length > 1 ? 'start' : i ? 'end' : 'middle'} fontSize="10" fill="#fdba74">{fmtShort(pts[i].date)}</text>
        ))}
        {hover != null && pts[hover] && (
          <g>
            <rect x={Math.min(Math.max(xy[hover][0] - 48, 2), W - 98)} y={Math.max(xy[hover][1] - 30, 2)} width="96" height="20" rx="6" fill="#27272a" stroke={ORANGE} />
            <text x={Math.min(Math.max(xy[hover][0] - 48, 2), W - 98) + 48} y={Math.max(xy[hover][1] - 30, 2) + 13} textAnchor="middle" fontSize="10" fill="#ffffff">
              {fmtShort(pts[hover].date)} · {Math.round(pts[hover].value).toLocaleString('es-ES')} {unit}
            </text>
          </g>
        )}
      </svg>
    );
  }
  const delta = pts.length > 1 ? best.value - pts[0].value : 0;
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Evolución de rutina</h2>
        {options.length > 0 && (
          <div className="flex items-center gap-2">
            <select className={`${inputCls} !w-auto !py-1 text-sm`} value={name} onChange={(e) => setSel(e.target.value)} aria-label="Rutina">
              {options.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <Segmented value={mt} onChange={setMetric} options={[{ v: 'vol', l: 'Peso total' }, { v: 'reps', l: 'Reps' }]} />
          </div>
        )}
      </div>
      {!pts.length ? (
        <p className="text-sm text-muted text-center py-6">Guarda entrenos de una rutina para ver su evolución.</p>
      ) : (
        <>
          {mt === 'reps' && !hasKg && <p className="text-[11px] text-muted">Sin pesos registrados en esta rutina: se muestran las repeticiones totales.</p>}
          <div className="relative">
            {body}
            <span className="absolute right-1 top-0 rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ background: `${ORANGE}26`, color: ORANGE }}>
              Mejor: {Math.round(best.value).toLocaleString('es-ES')} {unit}{delta > 0 ? ` (+${Math.round(delta).toLocaleString('es-ES')})` : ''}
            </span>
          </div>
          <p className="text-[11px] text-muted">{mt === 'vol' ? 'Peso total (suma de kg × reps)' : 'Repeticiones totales'} por sesión de <span style={{ color: col }}>{name}</span>.</p>
        </>
      )}
    </Card>
  );
}

function LatestSessions({ sessions, names, onOpen, onAll }) {
  const list = [...sessions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  return (
    <Card className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Últimas sesiones</h2>
        <button onClick={onAll} className="text-xs" style={{ color: ORANGE }}>Ver historial completo</button>
      </div>
      {!list.length && <p className="text-sm text-muted text-center py-4">Aún no hay entrenos guardados.</p>}
      {list.map((s) => {
        const col = routineColor(s.routineName, names);
        return (
          <button key={s.id} data-session={s.id} onClick={() => onOpen(s)} className="w-full text-left flex items-center gap-3 rounded-xl border border-line bg-raised p-2.5 hover:border-muted transition-colors">
            <span className="h-9 w-9 shrink-0 rounded-full" style={{ border: `3px solid ${col}`, background: `${col}22` }} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold truncate">{s.routineName}</span>
              <span className="block text-xs text-muted">{fmtLong(s.date)}{s.minutes ? ` · ${s.minutes} min` : ''}</span>
            </span>
            <span className="text-right text-xs text-muted shrink-0">
              {s.exercises.length} ejercicios · {sessionSets(s)} series<br /><b style={{ color: ORANGE }}>{Math.round(sessionVolume(s)).toLocaleString('es-ES')} kg</b>
            </span>
          </button>
        );
      })}
    </Card>
  );
}

export default function GymSummary({ onAll }) {
  const { gymSessions: sessions, gymRoutines: routines } = useStore();
  const [editing, setEditing] = useState(null);
  const now = useMemo(() => new Date(), []);
  const names = useMemo(() => [...new Set([...routines.map((r) => r.name), ...sessions.map((s) => s.routineName)].filter(Boolean))], [routines, sessions]);
  return (
    <div className="space-y-4">
      <GymKpis sessions={sessions} now={now} />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
        <TrainingCalendar sessions={sessions} names={names} now={now} onOpen={setEditing} />
        <div className="space-y-4">
          <RoutineEvolution sessions={sessions} routines={routines} names={names} />
          <LatestSessions sessions={sessions} names={names} onOpen={setEditing} onAll={onAll} />
        </div>
      </div>
      {editing && <SessionEditor key={editing.id} session={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
