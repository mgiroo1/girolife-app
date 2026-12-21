import { useEffect, useMemo, useState } from 'react';
import { Modal, Segmented } from './ui.jsx';
import GradeBar from './GradeBar.jsx';
import { subjectPalette } from './SubjectEditor.jsx';
import { COURSES, TERMS, courseLabel, courseOf, fmtGrade, gradeColor, matchesFilter, subjectSummary, termOf, termShort } from '../lib/uni.js';

const MEDAL = ['🥇', '🥈', '🥉'];
const POS_H = { 1: 112, 2: 84, 3: 64 }; // alto del bloque del podio

const chip = (on) =>
  `rounded-full border px-3 py-1 text-sm transition-colors duration-200 ${
    on ? 'bg-ink/20 border-ink/50 text-ink' : 'border-ink/15 text-ink/70 hover:bg-ink/10 hover:text-ink'
  }`;

// Podio: 2º · 1º · 3º; los bloques crecen desde abajo al abrir o al cambiar de filtro
function Podium({ placed }) {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setUp(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div className="flex items-end justify-center gap-2 sm:gap-4 pt-2">
      {placed.map(({ row, pos }) => {
        const p = subjectPalette(row.s);
        return (
          <div key={row.s.id} className="flex-1 min-w-0 max-w-[190px] flex flex-col items-center text-center">
            <span className={`text-2xl transition-transform duration-700 ${up ? 'translate-y-0' : 'translate-y-3'}`}>{MEDAL[pos - 1]}</span>
            <span className={`mt-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${p.chip}`}>{row.s.code}</span>
            <p className="mt-1 w-full truncate text-[11px] text-muted">{row.s.name}</p>
            <p className="text-2xl font-bold tabular-nums leading-tight" style={{ color: gradeColor(row.score) }}>
              {fmtGrade(row.score)}
            </p>
            <div
              className="mt-1 w-full overflow-hidden rounded-t-xl flex items-start justify-center pt-1 transition-[height] duration-1000 ease-out motion-reduce:transition-none"
              style={{
                height: up ? POS_H[pos] : 0,
                transitionDelay: `${pos === 1 ? 250 : pos === 2 ? 120 : 0}ms`,
                background: `linear-gradient(180deg, ${gradeColor(row.score, 0.55)}, ${gradeColor(row.score, 0.06)})`,
                boxShadow: pos === 1 ? `0 -8px 28px -8px ${gradeColor(row.score, 0.75)}` : undefined,
              }}
            >
              <span className="text-3xl font-black text-ink/25">{pos}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Ranking de notas de las asignaturas, filtrable por curso y por semestre.
// «Acumulada» = puntos sobre 10 (nota×peso); «Media evaluada» = media de lo ya evaluado (útil si la asignatura sigue en curso).
export default function RankingModal({ subjects, exams, assignments, labs, initial, onClose }) {
  const [filter, setFilter] = useState(initial || { course: 'all', term: 'all' });
  const [mode, setMode] = useState('points');

  const all = useMemo(
    () =>
      subjects.map((s) => {
        const sm = subjectSummary(
          exams.filter((x) => x.subjectId === s.id),
          assignments.filter((x) => x.subjectId === s.id),
          labs.filter((x) => x.subjectId === s.id),
        );
        return { s, sm, points: sm.hasData ? sm.points : null, avg: sm.average };
      }),
    [subjects, exams, assignments, labs],
  );

  const rows = useMemo(() => {
    const list = all
      .filter((r) => matchesFilter(r.s, filter))
      .map((r) => ({ ...r, score: mode === 'points' ? r.points : r.avg }));
    return list.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  }, [all, filter, mode]);

  const scored = rows.filter((r) => r.score != null);
  const unscored = rows.filter((r) => r.score == null);
  const top = scored.slice(0, 3).map((row, i) => ({ row, pos: i + 1 }));
  const placed = top.length === 3 ? [top[1], top[0], top[2]] : top.length === 2 ? [top[1], top[0]] : top;
  const rest = scored.slice(3);
  const mean = scored.length ? scored.reduce((a, r) => a + r.score, 0) / scored.length : null;
  const passing = scored.filter((r) => r.score >= 5).length;

  const courses = COURSES.filter((c) => subjects.some((s) => courseOf(s) === c.v)).map((c) => c.v);
  const hasNone = subjects.some((s) => !courseOf(s));
  const terms = TERMS.filter((t) => subjects.some((s) => termOf(s) === t.v));
  const count = (f) => subjects.filter((s) => matchesFilter(s, f)).length;
  const tagOf = (s) => (courseOf(s) ? `${courseLabel(courseOf(s))}${termOf(s) ? `-${termShort(termOf(s))}` : ''}` : 'Sin curso');
  const listKey = `${filter.course}-${filter.term}-${mode}`;

  return (
    <Modal open onClose={onClose} title="🏆 Ranking de notas" wide="xl">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-16 text-[10px] uppercase tracking-wider text-ink/50">Curso</span>
          <button type="button" onClick={() => setFilter((f) => ({ ...f, course: 'all' }))} className={chip(filter.course === 'all')}>
            Todo
          </button>
          {courses.map((c) => (
            <button key={c} type="button" onClick={() => setFilter((f) => ({ ...f, course: c }))} className={chip(filter.course === c)}>
              {courseLabel(c)} <span className="text-ink/40 text-xs">{count({ course: c, term: filter.term })}</span>
            </button>
          ))}
          {hasNone && (
            <button type="button" onClick={() => setFilter((f) => ({ ...f, course: 'none' }))} className={chip(filter.course === 'none')}>
              Sin asignar
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-16 text-[10px] uppercase tracking-wider text-ink/50">Semestre</span>
          <button type="button" onClick={() => setFilter((f) => ({ ...f, term: 'all' }))} className={chip(filter.term === 'all')}>
            Todos
          </button>
          {terms.map((t) => (
            <button key={t.v} type="button" onClick={() => setFilter((f) => ({ ...f, term: t.v }))} className={chip(filter.term === t.v)}>
              {t.s} <span className="text-ink/40 text-xs">{count({ course: filter.course, term: t.v })}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { v: 'points', l: 'Acumulada' },
              { v: 'avg', l: 'Media evaluada' },
            ]}
          />
          <p className="text-[11px] text-muted max-w-[340px]">
            {mode === 'points' ? 'Puntos sobre 10 con lo evaluado hasta hoy (la nota final de las finalizadas).' : 'Nota media de lo ya evaluado; compara bien las asignaturas en curso.'}
          </p>
        </div>
      </div>

      {rows.length === 0 && <p className="mt-6 text-sm text-muted">No hay asignaturas en esta selección.</p>}

      {scored.length > 0 && (
        <div className="mt-5 rounded-2xl border border-line bg-raised/40 px-3 pt-3">
          <Podium key={`podium-${listKey}`} placed={placed} />
        </div>
      )}

      {(rest.length > 0 || unscored.length > 0) && (
        <ul key={`list-${listKey}`} className="mt-3 space-y-2">
          {[...rest.map((r, i) => ({ r, pos: i + 4 })), ...unscored.map((r) => ({ r, pos: null }))].map(({ r, pos }, idx) => (
            <li
              key={r.s.id}
              className="fade-up flex items-center gap-3 rounded-xl border border-line bg-raised/40 px-3 py-2"
              style={{ animationDelay: `${idx * 40}ms` }}
            >
              <span className="w-6 text-center text-sm font-bold text-muted tabular-nums">{pos ?? '–'}</span>
              <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${subjectPalette(r.s).chip}`}>{r.s.code}</span>
              <span className="flex-1 min-w-0">
                <span className="block truncate text-sm font-medium">{r.s.name}</span>
                <span className="block text-[11px] text-muted">
                  {tagOf(r.s)} · {r.s.closed ? 'Finalizada' : `En curso · ${Math.round(r.sm.evaluated)} % evaluado`}
                </span>
              </span>
              {r.score != null && (
                <span className="hidden sm:block w-32 shrink-0">
                  <GradeBar value={r.score} compact />
                </span>
              )}
              <span className="w-14 shrink-0 text-right text-lg font-bold tabular-nums" style={r.score != null ? { color: gradeColor(r.score) } : undefined}>
                {r.score != null ? fmtGrade(r.score) : '—'}
              </span>
            </li>
          ))}
        </ul>
      )}

      {scored.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm">
          <span className="text-muted">
            {scored.length} {scored.length === 1 ? 'asignatura' : 'asignaturas'} · con 5 o más: {passing}
          </span>
          <span>
            Media <b className="tabular-nums text-base" style={{ color: gradeColor(mean) }}>{fmtGrade(mean)}</b>
          </span>
        </div>
      )}
    </Modal>
  );
}
