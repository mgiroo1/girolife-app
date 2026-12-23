import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Settings2, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { Card, ConfirmButton, Modal, inputCls } from '../components/ui.jsx';
import LifeWheel from '../components/LifeWheel.jsx';
import MoodChart, { ENERGY, MOOD, avg, fmt1, moodSeries } from '../components/MoodChart.jsx';
import { REVIEW_EVERY_DAYS, daysSince, deltas, polygonPoints, radarPoint } from '../lib/balance.js';
import { addDays, fmtMonthName, fmtMonthYear, localDateStamp, startOfWeek } from '../lib/dates.js';

const SIZE = 340;
const C = SIZE / 2;
const R = 105;
const RINGS = [2, 4, 6, 8, 10];
const fmtDate = (stamp) =>
  new Date(`${stamp}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const short = (t) => (t.length > 14 ? `${t.slice(0, 13)}…` : t);

// Telaraña: polígono anterior en gris semitransparente, el actual en rojo encima
export function Radar({ areas, current, previous }) {
  const n = areas.length;
  const ring = (v) => areas.map((_, i) => { const p = radarPoint(i, n, v, C, C, R); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(' ');
  return (
    <svg viewBox={`-30 0 ${SIZE + 60} ${SIZE}`} className="w-full max-w-sm mx-auto" role="img" aria-label="Gráfico de radar del Balance">
      {RINGS.map((v) => (
        <polygon key={v} points={ring(v)} fill="none" stroke="rgb(var(--c-line))" strokeWidth={v === 10 ? 1.5 : 1} />
      ))}
      {areas.map((a, i) => {
        const e = radarPoint(i, n, 10, C, C, R);
        const l = radarPoint(i, n, 10, C, C, R + 16);
        const anchor = l.cos > 0.25 ? 'start' : l.cos < -0.25 ? 'end' : 'middle';
        return (
          <g key={a.id}>
            <line x1={C} y1={C} x2={e.x} y2={e.y} stroke="rgb(var(--c-line))" strokeWidth="1" />
            <text
              x={l.x}
              y={l.y}
              textAnchor={anchor}
              dominantBaseline="middle"
              fontSize="11"
              fill="rgb(var(--c-muted))"
            >
              {short(a.name || 'Área')}
            </text>
          </g>
        );
      })}
      {previous && (
        <polygon
          points={polygonPoints(areas, previous.scores, C, C, R)}
          fill="rgb(148 163 184 / 0.22)"
          stroke="rgb(148 163 184 / 0.75)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {current && (
        <>
          <polygon
            points={polygonPoints(areas, current.scores, C, C, R)}
            fill="rgb(220 38 38 / 0.30)"
            stroke="rgb(239 68 68)"
            strokeWidth="2.25"
            strokeLinejoin="round"
          />
          {areas.map((a, i) => {
            const p = radarPoint(i, n, current.scores?.[a.id] ?? 0, C, C, R);
            return <circle key={a.id} cx={p.x} cy={p.y} r="3.5" fill="rgb(239 68 68)" />;
          })}
        </>
      )}
    </svg>
  );
}

// Modal: nueva evaluación con sliders 1-10 y nota opcional
function ReviewModal({ open, onClose, areas, last, onSaved }) {
  const { actions } = useStore();
  const [scores, setScores] = useState({});
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!open) return;
    setScores(Object.fromEntries(areas.map((a) => [a.id, last?.scores?.[a.id] ?? 5])));
    setNote('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const today = localDateStamp(new Date());
  const save = () => {
    actions.saveBalanceReview({ date: today, scores, note });
    onSaved(today);
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Nueva evaluación">
      <div className="space-y-4">
        <p className="text-xs text-muted">Puntúa cada área de 1 a 10. Si ya hiciste una hoy, esta la sustituye.</p>
        {areas.map((a) => (
          <div key={a.id}>
            <div className="flex justify-between text-sm mb-1">
              <span>{a.name || 'Área'}</span>
              <span className="font-bold tabular-nums text-red-500">{scores[a.id] ?? 5}</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={scores[a.id] ?? 5}
              onChange={(e) => setScores((s) => ({ ...s, [a.id]: Number(e.target.value) }))}
              className="w-full accent-red-600"
              aria-label={`Puntuación de ${a.name}`}
            />
          </div>
        ))}
        <input
          className={inputCls}
          value={note}
          maxLength={140}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Nota corta (opcional)"
        />
        <button onClick={save} className="w-full rounded-xl bg-red-600 text-white font-medium py-3">
          Guardar evaluación
        </button>
      </div>
    </Modal>
  );
}

// Modal: editar, añadir o borrar áreas
function AreasModal({ open, onClose, areas }) {
  const { actions } = useStore();
  const [name, setName] = useState('');
  const add = () => {
    if (!name.trim()) return;
    actions.saveBalanceArea({ name: name.trim() });
    setName('');
  };
  return (
    <Modal open={open} onClose={onClose} title="Áreas del Balance">
      <div className="space-y-3">
        {areas.map((a) => (
          <div key={a.id} className="flex items-center gap-2">
            <input
              className={inputCls}
              value={a.name}
              maxLength={24}
              onChange={(e) => actions.saveBalanceArea({ id: a.id, name: e.target.value })}
              aria-label="Nombre del área"
            />
            <ConfirmButton onConfirm={() => actions.deleteBalanceArea(a.id)} icon={<Trash2 size={15} />} confirmLabel="¿Borrar?">
              {''}
            </ConfirmButton>
          </div>
        ))}
        <div className="flex items-center gap-2">
          <input
            className={inputCls}
            value={name}
            maxLength={24}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            placeholder="Nueva área (p. ej. Trabajo)"
          />
          <button onClick={add} aria-label="Añadir área" className="shrink-0 rounded-xl bg-red-600 text-white p-2.5">
            <Plus size={18} />
          </button>
        </div>
        <p className="text-xs text-muted">
          Hacen falta al menos 3 áreas para dibujar la telaraña. Las evaluaciones antiguas conservan sus notas aunque borres un área.
        </p>
      </div>
    </Modal>
  );
}

const PERIODS = [{ v: 'week', l: 'Semana' }, { v: 'month', l: 'Mes' }, { v: 'year', l: 'Año' }];

// Ventana [desde, hasta] (YYYY-MM-DD) del periodo desplazado `off` unidades respecto a hoy
function windowOf(mode, off, now) {
  if (mode === 'week') {
    const s = addDays(startOfWeek(now), off * 7);
    return { from: localDateStamp(s), to: localDateStamp(addDays(s, 6)), anchor: s, label: `${s.getDate()} – ${addDays(s, 6).getDate()} de ${fmtMonthName(addDays(s, 6)).toLowerCase()} de ${addDays(s, 6).getFullYear()}` };
  }
  if (mode === 'month') {
    const d = new Date(now.getFullYear(), now.getMonth() + off, 1);
    return { from: localDateStamp(d), to: localDateStamp(new Date(d.getFullYear(), d.getMonth() + 1, 0)), anchor: d, label: fmtMonthYear(d) };
  }
  const y = now.getFullYear() + off;
  return { from: `${y}-01-01`, to: `${y}-12-31`, anchor: new Date(y, 0, 1), label: String(y) };
}

export default function BalancePage() {
  const { balanceAreas: areas, balanceLog: reviews, moodLog, actions } = useStore();
  const now = useNow(60000);
  const [mode, setMode] = useState('month');
  const [off, setOff] = useState(0);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [areasOpen, setAreasOpen] = useState(false);

  const win = windowOf(mode, off, now);
  // Evaluación del periodo = la última dentro de la ventana; si no hay, la última anterior a ella
  const inWin = reviews.filter((r) => r.date >= win.from && r.date <= win.to);
  const current = inWin.length ? inWin[inWin.length - 1] : [...reviews].reverse().find((r) => r.date < win.from) || null;
  const ci = current ? reviews.indexOf(current) : -1;
  const previous = ci > 0 ? reviews[ci - 1] : null;
  const since = reviews.length ? daysSince(reviews[reviews.length - 1].date, now) : null;
  const enough = areas.length >= 3;

  const series = useMemo(() => moodSeries(moodLog, mode, win.anchor), [moodLog, mode, off, now.getDate()]);
  const m = avg(series.map((p) => p.mood).filter((v) => v != null));
  const e = avg(series.map((p) => p.energy).filter((v) => v != null));

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-4">
      <div className="flex items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold leading-tight">Balance</h1>
          <p className="text-xs text-muted">{win.label}</p>
        </div>
        <div className="inline-flex rounded-xl border border-line bg-surface p-0.5 mt-0.5">
          {PERIODS.map((p) => (
            <button key={p.v} onClick={() => { setMode(p.v); setOff(0); }} className={`px-3 py-1 text-sm rounded-[10px] transition-all duration-200 ${mode === p.v ? 'bg-red-600 text-white shadow shadow-red-600/30' : 'text-muted hover:text-ink'}`}>{p.l}</button>
          ))}
        </div>
        <div className="inline-flex items-center mt-0.5">
          <button onClick={() => setOff(off - 1)} aria-label="Periodo anterior" className="p-1.5 rounded-lg hover:bg-raised"><ChevronLeft size={16} /></button>
          <button onClick={() => setOff(off + 1)} disabled={off >= 0} aria-label="Periodo siguiente" className="p-1.5 rounded-lg hover:bg-raised disabled:opacity-30"><ChevronRight size={16} /></button>
        </div>
        <span className="flex-1" />
        <button onClick={() => setAreasOpen(true)} aria-label="Gestionar áreas" title="Gestionar áreas" className="p-2 rounded-xl border border-line text-muted hover:text-ink mt-0.5"><Settings2 size={16} /></button>
        <button onClick={() => setReviewOpen(true)} disabled={!areas.length} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white px-3.5 py-2 text-sm font-medium shadow-lg shadow-red-600/25 disabled:opacity-40">
          <Plus size={15} /> Nueva evaluación
        </button>
      </div>

      <Card className="!p-5">
        <h2 className="font-semibold mb-1">Rueda de la vida</h2>
        {enough ? (
          current ? <LifeWheel areas={areas} current={current} previous={previous} reviews={reviews} /> : <p className="text-sm text-muted py-14 text-center">Todavía no hay evaluaciones. Haz la primera con «Nueva evaluación».</p>
        ) : (
          <p className="text-sm text-muted py-14 text-center">Añade al menos 3 áreas (engranaje de arriba) para ver la rueda.</p>
        )}
        {since != null && since >= REVIEW_EVERY_DAYS && <p className="text-sm text-amber-500 text-center mt-2">Han pasado {since} días desde la última evaluación.</p>}
        {current && (
          <div className="mt-2 flex justify-end">
            <ConfirmButton onConfirm={() => actions.deleteBalanceReview(current.id)} icon={<Trash2 size={14} />} confirmLabel="¿Borrar esta evaluación?" className="!text-xs">Borrar evaluación</ConfirmButton>
          </div>
        )}
      </Card>

      <Card className="!p-5">
        <div className="flex items-start justify-between gap-3 flex-wrap mb-2">
          <div>
            <h2 className="font-semibold">Ánimo y energía</h2>
            <p className="text-xs text-muted">{win.label}</p>
          </div>
          <div className="flex gap-2 text-xs">
            <span className="rounded-full px-3 py-1" style={{ background: 'rgba(249,115,22,.14)', color: MOOD }}>Ánimo medio: {fmt1(m)}</span>
            <span className="rounded-full px-3 py-1" style={{ background: 'rgba(45,212,191,.14)', color: ENERGY }}>Energía media: {fmt1(e)}</span>
          </div>
        </div>
        {series.some((p) => p.mood != null || p.energy != null) ? <MoodChart series={series} mode={mode} /> : (
          <p className="text-sm text-muted py-12 text-center">Sin datos en este periodo. Se rellenan en el «Cierre del día».</p>
        )}
      </Card>

      <ReviewModal open={reviewOpen} onClose={() => setReviewOpen(false)} areas={areas} last={reviews[reviews.length - 1]} onSaved={() => { setOff(0); }} />
      <AreasModal open={areasOpen} onClose={() => setAreasOpen(false)} areas={areas} />
    </div>
  );
}
