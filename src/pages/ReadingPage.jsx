import { useState } from 'react';
import { BookOpen, Check, Plus, Star, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { BOOK_STATUS, bookPct, readingStats } from '../lib/sections.js';
import { Card, ConfirmButton, Field, Modal, Segmented, inputCls } from '../components/ui.jsx';

function BookEditor({ onClose }) {
  const { actions } = useStore();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [pages, setPages] = useState('');
  const [status, setStatus] = useState('want');
  const save = () => {
    if (!title.trim()) return;
    actions.saveItem('books', { title: title.trim(), author: author.trim(), pages: Number(pages) || 0, page: 0, status, rating: 0, addedAt: new Date().toISOString(), finishedAt: null });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="Nuevo libro">
      <div className="space-y-3">
        <Field label="Título"><input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} className={inputCls} /></Field>
        <Field label="Autor"><input value={author} onChange={(e) => setAuthor(e.target.value)} className={inputCls} /></Field>
        <Field label="Páginas"><input type="number" min="0" value={pages} onChange={(e) => setPages(e.target.value)} className={inputCls} /></Field>
        <Field label="Estado"><Segmented value={status} onChange={setStatus} options={BOOK_STATUS.map((s) => ({ v: s.id, l: s.label }))} /></Field>
        <button onClick={save} disabled={!title.trim()} className="w-full rounded-xl bg-red-600 text-white py-2.5 font-medium disabled:opacity-40">Guardar</button>
      </div>
    </Modal>
  );
}

function BookCard({ b }) {
  const { actions } = useStore();
  const pct = bookPct(b);
  const set = (patch) => actions.saveItem('books', { ...b, ...patch });
  return (
    <Card className="space-y-2 fade-up transition-colors hover:border-red-500/40">
      <div className="flex items-start gap-2">
        <BookOpen size={18} className="text-red-500 mt-0.5 shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="font-medium truncate">{b.title}</p>
          {b.author && <p className="text-xs text-muted truncate">{b.author}</p>}
        </div>
        <ConfirmButton onConfirm={() => actions.deleteItem('books', b.id)} className="p-1.5 rounded-lg" icon={<Trash2 size={14} />} confirmLabel="¿Borrar?" />
      </div>
      {b.status !== 'want' && b.pages > 0 && (
        <div>
          <div className="h-1.5 rounded-full bg-raised overflow-hidden"><div className="h-full rounded-full bg-red-500 transition-[width] duration-700 ease-out" style={{ width: `${pct * 100}%` }} /></div>
          <p className="text-xs text-muted mt-1 tabular-nums">{b.status === 'done' ? b.pages : b.page || 0} / {b.pages} págs · {Math.round(pct * 100)}%</p>
        </div>
      )}
      {b.status === 'reading' && (
        <div className="flex items-center gap-2">
          <input type="number" min="0" max={b.pages || undefined} value={b.page || 0} onChange={(e) => set({ page: Math.max(0, Number(e.target.value) || 0) })} aria-label="Página actual" className="w-20 rounded-lg bg-raised border border-line px-2 py-1 text-sm tabular-nums" />
          <span className="text-xs text-muted flex-1">página actual</span>
          <button onClick={() => set({ status: 'done', page: b.pages, finishedAt: new Date().toISOString() })} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white px-2.5 py-1 text-xs"><Check size={12} /> Terminado</button>
        </div>
      )}
      {b.status === 'want' && <button onClick={() => set({ status: 'reading' })} className="rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink hover:border-red-500/50">Empezar a leer</button>}
      {b.status === 'done' && (
        <div className="flex items-center gap-0.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} onClick={() => set({ rating: b.rating === n ? 0 : n })} aria-label={`${n} estrellas`} className="p-0.5">
              <Star size={16} className={`transition-colors ${n <= (b.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-muted'}`} />
            </button>
          ))}
          <button onClick={() => set({ status: 'reading' })} className="ml-auto text-xs text-muted hover:text-ink">Reabrir</button>
        </div>
      )}
    </Card>
  );
}

export default function ReadingPage() {
  const { books } = useStore();
  const now = useNow(3600000);
  const [tab, setTab] = useState('reading');
  const [adding, setAdding] = useState(false);
  const st = readingStats(books, now);
  const list = books.filter((b) => b.status === tab);
  return (
    <div className="p-4 md:p-6 max-w-3xl xl:max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Lectura</h1>
        <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-white px-3 py-1.5 text-sm"><Plus size={15} /> Libro</button>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Card><p className="text-[11px] uppercase tracking-wider text-muted">Este año</p><p className="text-lg font-semibold tabular-nums">{st.doneYear} libros</p></Card>
        <Card><p className="text-[11px] uppercase tracking-wider text-muted">Total leídos</p><p className="text-lg font-semibold tabular-nums">{st.done}</p></Card>
        <Card><p className="text-[11px] uppercase tracking-wider text-muted">Páginas</p><p className="text-lg font-semibold tabular-nums">{st.pagesRead}</p></Card>
      </div>
      <Segmented value={tab} onChange={setTab} options={BOOK_STATUS.map((s) => ({ v: s.id, l: `${s.label} (${books.filter((b) => b.status === s.id).length})` }))} />
      {list.length === 0 ? <p className="text-sm text-muted py-6 text-center">Nada aquí todavía.</p> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{list.map((b) => <BookCard key={b.id} b={b} />)}</div>
      )}
      {adding && <BookEditor onClose={() => setAdding(false)} />}
    </div>
  );
}
