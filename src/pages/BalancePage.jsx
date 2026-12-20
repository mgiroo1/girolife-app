import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Settings2, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { Card, ConfirmButton, Modal, inputCls } from '../components/ui.jsx';
import MoodCard from '../components/MoodCard.jsx';
import { REVIEW_EVERY_DAYS, daysSince, deltas, polygonPoints, radarPoint } from '../lib/balance.js';
import { localDateStamp } from '../lib/dates.js';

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

export default function BalancePage() {
  const { balanceAreas: areas, balanceLog: reviews, actions } = useStore();
  const now = useNow(60000);
  const [idx, setIdx] = useState(null); // evaluación mostrada (null = la más reciente)
  const [reviewOpen, setReviewOpen] = useState(false);
  const [areasOpen, setAreasOpen] = useState(false);

  const i = reviews.length ? Math.min(idx ?? reviews.length - 1, reviews.length - 1) : -1;
  const current = i >= 0 ? reviews[i] : null;
  const previous = i > 0 ? reviews[i - 1] : null;
  const rows = useMemo(() => deltas(areas, current, previous), [areas, current, previous]);
  const since = reviews.length ? daysSince(reviews[reviews.length - 1].date, now) : null;
  const due = since != null && since >= REVIEW_EVERY_DAYS;
  const enough = areas.length >= 3;

  return (
    <div className="p-4 md:p-6 max-w-3xl xl:max-w-6xl mx-auto space-y-5 xl:space-y-0 xl:grid xl:grid-cols-2 xl:gap-5 xl:items-start">
      <div className="flex items-center justify-between gap-2 xl:col-span-2">
        <h1 className="text-xl font-semibold">Balance</h1>
        <button
          onClick={() => setAreasOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-sm text-muted hover:text-ink"
        >
          <Settings2 size={15} /> Áreas
        </button>
      </div>

      <Card className="space-y-4 xl:row-span-2">
        {enough ? <Radar areas={areas} current={current} previous={previous} /> : (
          <p className="text-sm text-muted py-10 text-center">Añade al menos 3 áreas para ver la telaraña.</p>
        )}

        {current ? (
          <>
            <div className="flex items-center justify-between">
              <button
                onClick={() => setIdx(i - 1)}
                disabled={i <= 0}
                aria-label="Evaluación anterior"
                className="p-2 rounded-lg hover:bg-raised disabled:opacity-30"
              >
                <ChevronLeft size={18} />
              </button>
              <div className="text-center">
                <p className="text-sm font-semibold">{fmtDate(current.date)}</p>
                <p className="text-[11px] text-muted">
                  {i + 1} de {reviews.length}
                </p>
              </div>
              <button
                onClick={() => setIdx(i + 1)}
                disabled={i >= reviews.length - 1}
                aria-label="Evaluación siguiente"
                className="p-2 rounded-lg hover:bg-raised disabled:opacity-30"
              >
                <ChevronRight size={18} />
              </button>
            </div>
            <div className="flex items-center justify-center gap-4 text-[11px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-red-500/60 border border-red-500" /> {fmtDate(current.date)}
              </span>
              {previous && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-slate-400/30 border border-slate-400/70" /> {fmtDate(previous.date)}
                </span>
              )}
            </div>
            {current.note && <p className="text-sm italic text-muted text-center">«{current.note}»</p>}
          </>
        ) : (
          <p className="text-sm text-muted text-center">Todavía no hay evaluaciones. Haz la primera y repítela una vez al mes.</p>
        )}

        {due && (
          <p className="text-sm text-amber-500 text-center">Han pasado {since} días desde la última. Toca evaluarte.</p>
        )}

        <button
          onClick={() => setReviewOpen(true)}
          disabled={!areas.length}
          className="w-full rounded-xl bg-red-600 text-white font-medium py-3 disabled:opacity-40"
        >
          Nueva evaluación
        </button>
      </Card>

      {current && (
        <Card>
          <h2 className="text-sm font-semibold mb-3">
            {previous ? 'Cambios respecto a la evaluación anterior' : 'Puntuaciones'}
          </h2>
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">{r.name || 'Área'}</span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-semibold">{r.value ?? '—'}</span>
                  {previous && r.delta != null && r.delta !== 0 && (
                    <span className={`ml-2 ${r.delta > 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                      {r.delta > 0 ? '▲ +' : '▼ −'}
                      {Math.abs(r.delta)}
                    </span>
                  )}
                  {previous && r.delta === 0 && <span className="ml-2 text-muted">=</span>}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-end">
            <ConfirmButton
              onConfirm={() => {
                actions.deleteBalanceReview(current.id);
                setIdx(null);
              }}
              icon={<Trash2 size={15} />}
              confirmLabel="¿Borrar esta evaluación?"
            >
              Borrar evaluación
            </ConfirmButton>
          </div>
        </Card>
      )}

      <MoodCard />

      <ReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        areas={areas}
        last={reviews[reviews.length - 1]}
        onSaved={() => setIdx(null)}
      />
      <AreasModal open={areasOpen} onClose={() => setAreasOpen(false)} areas={areas} />
    </div>
  );
}
