import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, CalendarRange, ChevronDown, ChevronRight, Flag, GraduationCap, Plus, RotateCcw } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { COURSES, TERMS, countdown, currentFilter, courseLabel, courseOf, filterLabel, fmtGrade, isFailed, matchesFilter, nextCourse, repeatCopy, subjectSummary, termOf, upcomingUni } from '../lib/uni.js';
import { uid } from '../services/storage.js';
import GradeSummary from '../components/GradeSummary.jsx';
import SubjectView from '../components/SubjectView.jsx';
import RankingModal from '../components/Ranking.jsx';
import ReorderList from '../components/ReorderList.jsx';
import { SubjectEditor, subjectPalette } from '../components/SubjectEditor.jsx';
import { Card, ConfirmButton, Modal, inputCls } from '../components/ui.jsx';
import { fmtDay } from '../lib/dates.js';

const KIND = { exam: '📄 Examen', lab: '🔬 Lab', assignment: '📍 Entrega' };

// Resumen de los próximos 60 días: cuántos exámenes, entregas y labs vienen y cuándo.
function UniOverview({ subjects, exams, assignments, labs, now }) {
  const list = useMemo(() => upcomingUni(subjects, exams, assignments, now, 60, labs, 60), [subjects, exams, assignments, labs, now]);
  const count = (k) => list.filter((x) => x.kind === k).length;
  const stats = [
    { k: 'exam', l: '📄 Exámenes' },
    { k: 'assignment', l: '📍 Entregas' },
    { k: 'lab', l: '🔬 Labs' },
  ];
  return (
    <div className="fade-up grid grid-cols-1 xl:grid-cols-3 gap-3 mt-1">
      <Card className="xl:col-span-1 space-y-3">
        <h2 className="text-[11px] uppercase tracking-wider text-muted">Próximos 60 días</h2>
        <div className="grid grid-cols-3 gap-2 text-center">
          {stats.map(({ k, l }) => (
            <div key={k} className="rounded-xl bg-raised py-3">
              <p className="text-2xl font-bold tabular-nums text-red-500">{count(k)}</p>
              <p className="text-xs text-muted">{l}</p>
            </div>
          ))}
        </div>
      </Card>
      <Card className="xl:col-span-2">
        <h2 className="text-[11px] uppercase tracking-wider text-muted mb-2">Calendario de avisos</h2>
        {list.length ? (
          <ul className="divide-y divide-line">
            {list.map((x) => {
              const p = subjectPalette(x.subject || {});
              const c = countdown(x.at, now);
              return (
                <li key={x.key} className="flex items-center gap-3 py-2 text-sm">
                  <span className="w-[96px] shrink-0 text-xs text-muted capitalize">{fmtDay(new Date(x.at), { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                  {x.subject && <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${p.chip}`}>{x.subject.code}</span>}
                  <span className="flex-1 min-w-0 truncate">
                    <span className="text-muted">{KIND[x.kind]} · </span>
                    {x.name}
                  </span>
                  <span className={`text-xs whitespace-nowrap ${x.overdue || c === 'hoy' || c === 'mañana' ? 'text-red-500 font-semibold' : 'text-muted'}`}>
                    {x.overdue ? 'vencida' : c}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nada pendiente en los próximos 60 días.</p>
        )}
      </Card>
    </div>
  );
}

const chip = (on) =>
  `rounded-full border px-3 py-1 text-sm transition-colors duration-200 ${
    on ? 'bg-ink/20 border-ink/50 text-ink' : 'border-ink/15 text-ink/70 hover:bg-ink/10 hover:text-ink'
  }`;

// Filtro de curso y semestre: una píldora translúcida («4º-1r SEM») que al acercar el ratón
// despliega, con suavidad, los cursos y, dentro del curso elegido, sus semestres.
function TermFilter({ value, onChange, subjects }) {
  const [open, setOpen] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const openNow = () => {
    clearTimeout(timer.current);
    setOpen(true);
  };
  const closeSoon = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 220);
  };
  const courses = COURSES.filter((c) => subjects.some((s) => courseOf(s) === c.v)).map((c) => c.v);
  const hasNone = subjects.some((s) => !courseOf(s));
  const inCourse = subjects.filter((s) => matchesFilter(s, { course: value.course, term: 'all' }));
  const terms = TERMS.filter((t) => inCourse.some((s) => termOf(s) === t.v));
  const showTerms = value.course !== 'all' && value.course !== 'none' && terms.length > 0;
  const count = (f) => subjects.filter((s) => matchesFilter(s, f)).length;
  return (
    <div className="relative" onMouseEnter={openNow} onMouseLeave={closeSoon}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Filtrar por curso y semestre"
        className="inline-flex items-center gap-2 rounded-full border border-ink/25 bg-ink/10 text-ink/90 backdrop-blur text-sm pl-4 pr-3 py-1.5 transition-colors duration-200 hover:bg-ink/15 hover:border-ink/40"
      >
        <span className="font-medium tabular-nums">{filterLabel(value)}</span>
        <ChevronDown size={15} className={`text-ink/60 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      <div
        className={`absolute left-0 top-full z-30 pt-2 origin-top-left transition-all duration-200 ease-out ${
          open ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-1 scale-95 pointer-events-none'
        }`}
      >
        <div className="w-[320px] max-w-[85vw] rounded-2xl border border-ink/20 bg-surface/90 backdrop-blur-md shadow-2xl p-3">
          <p className="text-[10px] uppercase tracking-wider text-ink/50 mb-1.5">Curso</p>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => onChange({ course: 'all', term: 'all' })} className={chip(value.course === 'all')}>
              Todo
            </button>
            {courses.map((c) => (
              <button key={c} type="button" onClick={() => onChange({ course: c, term: 'all' })} className={chip(value.course === c)}>
                {courseLabel(c)}
              </button>
            ))}
            {hasNone && (
              <button type="button" onClick={() => onChange({ course: 'none', term: 'all' })} className={chip(value.course === 'none')}>
                Sin asignar
              </button>
            )}
          </div>
          <div className={`grid transition-all duration-300 ease-out ${showTerms ? 'grid-rows-[1fr] opacity-100 mt-3' : 'grid-rows-[0fr] opacity-0'}`}>
            <div className="overflow-hidden">
              <p className="text-[10px] uppercase tracking-wider text-ink/50 mb-1.5">Semestre de {courseLabel(value.course)}</p>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => onChange({ ...value, term: 'all' })} className={chip(value.term === 'all')}>
                  Todos
                </button>
                {terms.map((t) => (
                  <button
                    key={t.v}
                    type="button"
                    onClick={() => {
                      onChange({ ...value, term: t.v });
                      setOpen(false);
                    }}
                    className={chip(value.term === t.v)}
                  >
                    {t.s} <span className="text-ink/40 text-xs">{count({ course: value.course, term: t.v })}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const Sel = ({ value, onChange, opts, ph }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className={`${inputCls} !py-1.5 text-sm`}>
    <option value="">{ph}</option>
    {opts.map((o) => (
      <option key={o.v} value={o.v}>
        {o.l}
      </option>
    ))}
  </select>
);

// Asigna curso y semestre a las asignaturas (una a una o a todas a la vez)
function TermAssigner({ subjects, onClose }) {
  const { actions } = useStore();
  const [rows, setRows] = useState(() => Object.fromEntries(subjects.map((s) => [s.id, { course: courseOf(s), term: termOf(s) }])));
  const [all, setAll] = useState({ course: '4', term: '1S' });
  const set = (id, p) => setRows((r) => ({ ...r, [id]: { ...r[id], ...p } }));
  const save = () => {
    subjects.forEach((s) => {
      const r = rows[s.id];
      if (r.course !== courseOf(s) || r.term !== termOf(s) || r.course !== (s.course || '') || r.term !== (s.term || '')) actions.saveSubject({ ...s, course: r.course, term: r.term });
    });
    onClose();
  };
  const courseOpts = COURSES;
  return (
    <Modal open onClose={onClose} title="Curso y semestre" wide>
      <div className="rounded-xl border border-line bg-raised/50 p-3 space-y-2">
        <p className="text-xs text-muted">Poner lo mismo a todas</p>
        <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
          <Sel value={all.course} onChange={(v) => setAll((a) => ({ ...a, course: v }))} opts={courseOpts} ph="Curso" />
          <Sel value={all.term} onChange={(v) => setAll((a) => ({ ...a, term: v }))} opts={TERMS} ph="Semestre" />
          <button
            type="button"
            onClick={() => setRows(Object.fromEntries(subjects.map((s) => [s.id, { ...all }])))}
            className="rounded-xl border border-line bg-raised px-3 py-1.5 text-sm"
          >
            Aplicar
          </button>
        </div>
      </div>
      <ul className="mt-3 space-y-2">
        {subjects.map((s) => (
          <li key={s.id} className="grid grid-cols-[minmax(0,1.2fr)_1fr_1fr] gap-2 items-center">
            <span className="flex items-center gap-2 min-w-0">
              <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${subjectPalette(s).chip}`}>{s.code}</span>
              <span className="truncate text-sm">{s.name}</span>
            </span>
            <Sel value={rows[s.id].course} onChange={(v) => set(s.id, { course: v })} opts={courseOpts} ph="Curso" />
            <Sel value={rows[s.id].term} onChange={(v) => set(s.id, { term: v })} opts={TERMS} ph="Semestre" />
          </li>
        ))}
      </ul>
      <button onClick={save} className="mt-5 w-full rounded-xl bg-red-600 text-white font-medium py-2.5">
        Guardar
      </button>
    </Modal>
  );
}

export default function UniPage() {
  const { subjects, exams, assignments, labs, topics, actions } = useStore();
  const now = useNow(60000);
  const [openId, setOpenId] = useState(null);
  const [editor, setEditor] = useState(null); // { subject, key }
  const [sorting, setSorting] = useState(false);
  const [filter, setFilter] = useState(() => currentFilter(subjects));
  const [assigning, setAssigning] = useState(false);
  const [ranking, setRanking] = useState(false);

  const current = subjects.find((s) => s.id === openId);
  if (current) {
    return <SubjectView subject={current} onBack={() => setOpenId(null)} />;
  }

  // Si el curso/semestre elegido ya no existe (p. ej. reasignaste las asignaturas), vuelve a «Todo»
  const exists = (f) => subjects.some((x) => matchesFilter(x, f));
  const activeFilter = exists(filter) ? filter : { course: 'all', term: 'all' };
  const visible = subjects.filter((x) => matchesFilter(x, activeFilter));
  const ids = new Set(visible.map((x) => x.id));
  const vEx = exams.filter((x) => ids.has(x.subjectId));
  const vAs = assignments.filter((x) => ids.has(x.subjectId));
  const vLb = labs.filter((x) => ids.has(x.subjectId));
  const canFinish = activeFilter.course !== 'all' && activeFilter.course !== 'none';
  const unit = activeFilter.term === 'all' ? 'curso' : 'semestre';
  const filterKey = `${activeFilter.course}-${activeFilter.term}`;
  const finished = visible.length > 0 && visible.every((s) => s.closed);
  const summaryOf = (s) =>
    subjectSummary(exams.filter((x) => x.subjectId === s.id), assignments.filter((x) => x.subjectId === s.id), labs.filter((x) => x.subjectId === s.id));
  // Suspendidas sin repetir: pasan al curso siguiente (mismo semestre) con las mismas tareas y exámenes, sin notas
  const toRepeat = (list) => list.filter((s) => nextCourse(s) && isFailed(summaryOf(s)) && !(s.repeatedTo && subjects.some((x) => x.id === s.repeatedTo)));
  const repeatSubjects = (list) => {
    const done = new Map();
    list.forEach((s) => {
      const newId = uid();
      const c = repeatCopy(
        s,
        {
          exams: exams.filter((x) => x.subjectId === s.id),
          labs: labs.filter((x) => x.subjectId === s.id),
          assignments: assignments.filter((x) => x.subjectId === s.id),
          topics: topics.filter((x) => x.subjectId === s.id),
        },
        newId,
        uid,
      );
      actions.saveSubject(c.subject);
      c.exams.forEach(actions.saveExam);
      c.labs.forEach(actions.saveLab);
      c.assignments.forEach(actions.saveAssignment);
      if (c.topicNames.length) actions.addTopics(newId, c.topicNames);
      done.set(s.id, newId);
    });
    return done;
  };
  const setClosed = (v) => {
    const moved = v ? repeatSubjects(toRepeat(visible)) : new Map();
    visible.forEach((s) => actions.saveSubject({ ...s, closed: v, ...(moved.has(s.id) ? { repeatedTo: moved.get(s.id) } : {}) }));
  };
  const pendingRepeat = finished ? toRepeat(visible) : [];
  const repeatNow = () => {
    const moved = repeatSubjects(pendingRepeat);
    pendingRepeat.forEach((s) => actions.saveSubject({ ...s, repeatedTo: moved.get(s.id) }));
  };
  const semAvg = (() => {
    const pts = visible
      .map((s) => subjectSummary(exams.filter((x) => x.subjectId === s.id), assignments.filter((x) => x.subjectId === s.id), labs.filter((x) => x.subjectId === s.id)))
      .filter((r) => r.hasData)
      .map((r) => r.points);
    return pts.length ? pts.reduce((a, b) => a + b, 0) / pts.length : null;
  })();

  return (
    <div className="fade-up p-4 md:p-6 max-w-3xl xl:max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold">Uni</h1>
          {subjects.length > 0 && <TermFilter value={activeFilter} onChange={setFilter} subjects={subjects} />}
          {subjects.length > 0 && (
            <button
              type="button"
              onClick={() => setRanking(true)}
              aria-label="Ranking de notas"
              title="Ranking de notas"
              className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full border border-ink/25 bg-ink/10 text-base transition-colors duration-200 hover:bg-ink/15 hover:border-ink/40"
            >
              <span aria-hidden>🏆</span>
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {subjects.length > 0 && (
            <button
              onClick={() => setAssigning(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-sm text-muted transition-colors hover:text-ink"
            >
              <CalendarRange size={15} /> Curso y semestre
            </button>
          )}
          {canFinish && visible.length > 0 && (
            finished ? (
              <button
                onClick={() => setClosed(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-sm text-muted transition-colors hover:text-ink"
              >
                <RotateCcw size={15} /> Reabrir {unit}
              </button>
            ) : (
              <ConfirmButton icon={<Flag size={15} />} confirmLabel="¿Finalizar?" onConfirm={() => setClosed(true)}>
                Finalizar {unit}
              </ConfirmButton>
            )
          )}
          {subjects.length > 1 && (
            <button
              onClick={() => setSorting((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm ${
                sorting ? 'border-red-500 text-red-500' : 'border-line text-muted'
              }`}
            >
              <ArrowUpDown size={15} /> {sorting ? 'Listo' : 'Ordenar'}
            </button>
          )}
          <button
            onClick={() => setEditor({ subject: null, key: Date.now() })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-white px-3 py-1.5 text-sm"
          >
            <Plus size={15} /> Asignatura
          </button>
        </div>
      </div>

      {sorting && <p className="text-xs text-muted">Mantén pulsado ⋮⋮ y arrastra, o usa las flechas.</p>}
      {sorting && subjects.length > 1 && (
        <ReorderList
          items={subjects}
          onReorder={actions.reorderSubjects}
          renderContent={(s) => (
            <div className="flex items-center gap-2 min-w-0">
              <span className={`rounded-lg border px-2 py-0.5 text-xs font-bold tracking-wider ${subjectPalette(s).chip}`}>{s.code}</span>
              <span className="truncate text-sm font-medium">{s.name}</span>
            </div>
          )}
        />
      )}

      {!sorting && subjects.length ? (
        <ul key={`list-${filterKey}`} className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {visible.map((s, idx) => {
            const p = subjectPalette(s);
            const ex = exams.filter((x) => x.subjectId === s.id);
            const as = assignments.filter((x) => x.subjectId === s.id);
            const lb = labs.filter((x) => x.subjectId === s.id);
            const tp = topics.filter((x) => x.subjectId === s.id);
            const prog = tp.length ? Math.round((tp.reduce((a, t) => a + t.level / 2, 0) / tp.length) * 100) : null;
            const next = upcomingUni([s], ex, as, now, 60, lb)[0];
            return (
              <li key={s.id} className="fade-up" style={{ animationDelay: `${idx * 45}ms` }}>
                <button
                  onClick={() => setOpenId(s.id)}
                  className="w-full text-left rounded-2xl border border-line bg-surface p-4 space-y-3 active:scale-[0.99] transition-all duration-200 hover:border-ink/30 hover:-translate-y-0.5"
                >
                  <div className="flex items-center gap-3">
                    <span className={`rounded-lg border px-2 py-1 text-xs font-bold tracking-wider ${p.chip}`}>{s.code}</span>
                    <span className="flex-1 min-w-0 font-semibold truncate">{s.name}</span>
                    {s.closed && <span className="rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">Finalizada</span>}
                    <ChevronRight size={18} className="text-muted shrink-0" />
                  </div>
                  <GradeSummary exams={ex} assignments={as} labs={lb} compact closed={!!s.closed} />
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    {next && (
                      <span className={next.overdue ? 'text-red-500' : ''}>
                        {next.kind === 'exam' ? 'Examen' : next.kind === 'lab' ? 'Lab' : 'Entrega'} {next.name} · {countdown(next.at, now)}
                      </span>
                    )}
                    {prog !== null && <span>Temario {prog}%</span>}
                    {s.repeatedTo && subjects.some((x) => x.id === s.repeatedTo) && (
                      <span className="text-amber-500">Repetida en {courseLabel(nextCourse(s))}</span>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      ) : !subjects.length ? (
        <div className="flex flex-col items-center text-center py-14 gap-3">
          <p className="font-medium flex items-center gap-2">
            <GraduationCap size={18} /> Sin asignaturas.
          </p>
          <p className="text-sm text-muted">Crea la primera con «Asignatura» y empieza a controlar tus notas.</p>
        </div>
      ) : null}

      {!sorting && finished && (
        <div className="fade-up rounded-2xl border border-line bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">{unit === 'curso' ? 'Curso' : 'Semestre'} finalizado</p>
            <p className="text-xs text-muted">Solo se muestran las notas; sin calendario ni avisos.</p>
            {pendingRepeat.length > 0 && (
              <button onClick={repeatNow} className="mt-2 rounded-lg border border-amber-500/50 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-500">
                Pasar {pendingRepeat.length} {pendingRepeat.length === 1 ? 'suspendida' : 'suspendidas'} a {courseLabel(nextCourse(pendingRepeat[0]))} ({pendingRepeat.map((x) => x.code).join(', ')})
              </button>
            )}
          </div>
          {semAvg != null && (
            <div className="text-right">
              <p className="text-2xl font-bold tabular-nums">{fmtGrade(semAvg)}</p>
              <p className="text-[11px] text-muted">media de acumuladas</p>
            </div>
          )}
        </div>
      )}
      {!sorting && visible.length > 0 && !finished && (
        <UniOverview key={`overview-${filterKey}`} subjects={visible} exams={vEx} assignments={vAs} labs={vLb} now={now} />
      )}
      {visible.length === 0 && subjects.length > 0 && <p className="text-sm text-muted">No hay asignaturas en esta selección.</p>}

      {ranking && <RankingModal subjects={subjects} exams={exams} assignments={assignments} labs={labs} initial={activeFilter} onClose={() => setRanking(false)} />}
      {assigning && <TermAssigner subjects={subjects} onClose={() => setAssigning(false)} />}
      {editor && (
        <SubjectEditor key={editor.key} subject={editor.subject} onClose={() => setEditor(null)} />
      )}
    </div>
  );
}
