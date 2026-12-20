import { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronRight, GraduationCap, Plus } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { countdown, upcomingUni } from '../lib/uni.js';
import GradeSummary from '../components/GradeSummary.jsx';
import SubjectView from '../components/SubjectView.jsx';
import ReorderList from '../components/ReorderList.jsx';
import { SubjectEditor, subjectPalette } from '../components/SubjectEditor.jsx';
import { Card } from '../components/ui.jsx';
import { fmtDay } from '../lib/dates.js';

const KIND = { exam: 'Examen', lab: 'Lab', assignment: 'Entrega' };

// Resumen de los próximos 60 días: cuántos exámenes, entregas y labs vienen y cuándo.
function UniOverview({ subjects, exams, assignments, labs, now }) {
  const list = useMemo(() => upcomingUni(subjects, exams, assignments, now, 60, labs, 60), [subjects, exams, assignments, labs, now]);
  const count = (k) => list.filter((x) => x.kind === k).length;
  const stats = [
    { k: 'exam', l: 'Exámenes' },
    { k: 'assignment', l: 'Entregas' },
    { k: 'lab', l: 'Labs' },
  ];
  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-3 mt-1">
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
        <p className="text-xs text-muted">
          {subjects.length} {subjects.length === 1 ? 'asignatura' : 'asignaturas'} · exámenes sin nota, entregas sin entregar y labs sin hacer.
        </p>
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

export default function UniPage() {
  const { subjects, exams, assignments, labs, topics, actions } = useStore();
  const now = useNow(60000);
  const [openId, setOpenId] = useState(null);
  const [editor, setEditor] = useState(null); // { subject, key }
  const [sorting, setSorting] = useState(false);

  const current = subjects.find((s) => s.id === openId);
  if (current) {
    return <SubjectView subject={current} onBack={() => setOpenId(null)} />;
  }

  return (
    <div className="p-4 md:p-6 max-w-3xl xl:max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Uni</h1>
        <div className="flex items-center gap-2">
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
        <ul className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {subjects.map((s) => {
            const p = subjectPalette(s);
            const ex = exams.filter((x) => x.subjectId === s.id);
            const as = assignments.filter((x) => x.subjectId === s.id);
            const lb = labs.filter((x) => x.subjectId === s.id);
            const tp = topics.filter((x) => x.subjectId === s.id);
            const prog = tp.length ? Math.round((tp.reduce((a, t) => a + t.level / 2, 0) / tp.length) * 100) : null;
            const next = upcomingUni([s], ex, as, now, 60, lb)[0];
            return (
              <li key={s.id}>
                <button
                  onClick={() => setOpenId(s.id)}
                  className="w-full text-left rounded-2xl border border-line bg-surface p-4 space-y-3 active:scale-[0.99] transition-transform"
                >
                  <div className="flex items-center gap-3">
                    <span className={`rounded-lg border px-2 py-1 text-xs font-bold tracking-wider ${p.chip}`}>{s.code}</span>
                    <span className="flex-1 min-w-0 font-semibold truncate">{s.name}</span>
                    <ChevronRight size={18} className="text-muted shrink-0" />
                  </div>
                  <GradeSummary exams={ex} assignments={as} labs={lb} compact />
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    {prog !== null && <span>Temario {prog}%</span>}
                    {next && (
                      <span className={next.overdue ? 'text-red-500' : ''}>
                        {next.kind === 'exam' ? 'Examen' : next.kind === 'lab' ? 'Lab' : 'Entrega'} {next.name} · {countdown(next.at, now)}
                      </span>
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

      {!sorting && subjects.length > 0 && (
        <UniOverview subjects={subjects} exams={exams} assignments={assignments} labs={labs} now={now} />
      )}

      {editor && (
        <SubjectEditor key={editor.key} subject={editor.subject} onClose={() => setEditor(null)} />
      )}
    </div>
  );
}
