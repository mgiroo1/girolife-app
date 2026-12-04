import { useState } from 'react';
import { ArrowUpDown, ChevronRight, GraduationCap, Plus } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { countdown, upcomingUni } from '../lib/uni.js';
import GradeSummary from '../components/GradeSummary.jsx';
import SubjectView from '../components/SubjectView.jsx';
import DictatorMascot from '../components/DictatorMascot.jsx';
import ReorderList from '../components/ReorderList.jsx';
import { SubjectEditor, subjectPalette } from '../components/SubjectEditor.jsx';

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
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4">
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
        <ul className="space-y-3">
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
          <DictatorMascot mood="neutral" size={80} />
          <p className="font-medium flex items-center gap-2">
            <GraduationCap size={18} /> Sin asignaturas.
          </p>
          <p className="text-sm text-muted">Crea la primera con «Asignatura» y empieza a controlar tus notas.</p>
        </div>
      ) : null}

      {editor && (
        <SubjectEditor key={editor.key} subject={editor.subject} onClose={() => setEditor(null)} />
      )}
    </div>
  );
}
