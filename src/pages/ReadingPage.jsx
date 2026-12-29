import { useRef, useState } from 'react';
import { BookOpen, Check, Flame, Library, Plus, Star, Target, Timer, Trash2, Upload, X } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { localDateStamp } from '../lib/dates.js';
import { BOOK_SORTS, BOOK_STATUS, allGenres, bookGenres, bookPct, genreColor, lastReadLabel, librarySort, readingStats } from '../lib/sections.js';
import BookCover from '../components/BookCover.jsx';
import { Card, ConfirmButton, Field, Modal, Segmented, inputCls } from '../components/ui.jsx';

// Píldoras de género: máximo 2 y un badge +N con el resto
function GenrePills({ book, custom }) {
  const list = bookGenres(book);
  if (!list.length) return null;
  const pill = (g) => {
    const c = genreColor(g, custom);
    return <span key={g} className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] whitespace-nowrap" style={{ color: c, background: `${c}1f`, border: `1px solid ${c}40` }}>{g}</span>;
  };
  return (
    <div className="flex flex-wrap gap-1 items-center">
      {list.slice(0, 2).map(pill)}
      {list.length > 2 && <span title={list.slice(2).join(', ')} className="inline-flex rounded-full px-1.5 py-0.5 text-[11px] text-muted border border-line">+{list.length - 2}</span>}
    </div>
  );
}

const STATUS_LABEL = { reading: 'Leyendo', want: 'Pendiente', done: 'Leído' };
const ICON = { reading: BookOpen, want: Library, done: Check };

// Reduce una imagen subida a ~300 px de ancho para no llenar el almacenamiento
const fileToCover = (file) =>
  new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 300 / img.width);
        const c = document.createElement('canvas');
        c.width = img.width * k;
        c.height = img.height * k;
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve('');
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });

// Ficha del libro: alta y edición
function BookSheet({ book, onClose }) {
  const { actions, settings } = useStore();
  const custom = settings.bookGenres || [];
  const [newG, setNewG] = useState(null); // null = cerrado
  const [f, setF] = useState(() => ({ title: '', author: '', genres: [], pages: '', page: 0, status: 'want', rating: 0, goal: '', notes: '', cover: '', ...book, genres: bookGenres(book) }));
  const fileRef = useRef(null);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const addGenre = () => {
    const g = (newG || '').trim();
    if (g && !allGenres(custom).some((x) => x.toLowerCase() === g.toLowerCase())) actions.setSettings({ bookGenres: [...custom, g] });
    if (g) { const name = allGenres(custom).find((x) => x.toLowerCase() === g.toLowerCase()) || g; set({ genres: f.genres.includes(name) ? f.genres : [...f.genres, name] }); }
    setNewG(null);
  };
  const save = () => {
    if (!f.title.trim()) return;
    const pages = Number(f.pages) || 0;
    const page = Math.min(Math.max(Number(f.page) || 0, 0), pages || Infinity);
    const finishing = f.status === 'done' && book?.status !== 'done';
    actions.saveItem('books', {
      ...f,
      title: f.title.trim(),
      author: (f.author || '').trim(),
      pages,
      page: f.status === 'done' ? pages || page : f.status === 'want' ? 0 : page,
      goal: Number(f.goal) || 0,
      addedAt: f.addedAt || new Date().toISOString(),
      finishedAt: f.status === 'done' ? (finishing || !f.finishedAt ? new Date().toISOString() : f.finishedAt) : null,
    });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={book ? 'Ficha del libro' : 'Añadir libro'} wide="xl">
      <div className="grid gap-5 md:grid-cols-[150px_1fr]">
        <div className="space-y-2">
          <BookCover book={f} className="w-full aspect-[120/170]" />
          <button type="button" onClick={() => fileRef.current?.click()} className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-line py-1.5 text-xs text-muted hover:text-ink">
            <Upload size={13} /> Imagen propia
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => e.target.files[0] && set({ cover: await fileToCover(e.target.files[0]) })} />
          <input value={f.cover?.startsWith('data:') ? '' : f.cover || ''} onChange={(e) => set({ cover: e.target.value })} placeholder="o URL de portada" aria-label="URL de portada" className="w-full rounded-lg bg-raised border border-line px-2 py-1 text-xs" />
          {f.cover && <button type="button" onClick={() => set({ cover: '' })} className="w-full text-xs text-muted hover:text-ink">Usar portada generada</button>}
        </div>
        <div className="space-y-3">
          <Field label="Título"><input autoFocus value={f.title} onChange={(e) => set({ title: e.target.value })} className={inputCls} /></Field>
          <Field label="Autor"><input value={f.author} onChange={(e) => set({ author: e.target.value })} className={inputCls} /></Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Páginas"><input type="number" min="0" value={f.pages} onChange={(e) => set({ pages: e.target.value })} className={inputCls} /></Field>
            <Field label="Página actual"><input type="number" min="0" value={f.page} onChange={(e) => set({ page: e.target.value })} className={inputCls} /></Field>
            <Field label="Meta (págs/día)"><input type="number" min="0" value={f.goal} onChange={(e) => set({ goal: e.target.value })} className={inputCls} /></Field>
          </div>
          <Field label="Géneros (opcional, puedes elegir varios)">
            <div className="flex flex-wrap gap-1.5">
              {allGenres(custom).map((g) => {
                const c = genreColor(g, custom);
                const on = f.genres.includes(g);
                return (
                  <button key={g} type="button" onClick={() => set({ genres: on ? f.genres.filter((x) => x !== g) : [...f.genres, g] })} className="rounded-full px-2.5 py-1 text-xs transition-colors" style={{ color: on ? '#fff' : c, background: on ? `${c}66` : `${c}14`, border: `1px solid ${c}${on ? 'aa' : '40'}` }}>{g}</button>
                );
              })}
              {newG === null ? (
                <button type="button" onClick={() => setNewG('')} className="rounded-full border border-dashed border-line px-2.5 py-1 text-xs text-muted hover:text-ink">+ Añadir género</button>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <input autoFocus value={newG} onChange={(e) => setNewG(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addGenre(); } if (e.key === 'Escape') setNewG(null); }} placeholder="Nuevo género" aria-label="Nuevo género" className="w-32 rounded-full bg-raised border border-line px-2.5 py-1 text-xs" />
                  <button type="button" onClick={addGenre} className="rounded-full bg-red-600 text-white px-2.5 py-1 text-xs">Añadir</button>
                </span>
              )}
            </div>
          </Field>
          <Field label="Estado"><Segmented value={f.status} onChange={(v) => set({ status: v })} options={BOOK_STATUS.map((s) => ({ v: s.id, l: s.label }))} /></Field>
          <Field label="Valoración">
            <div className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => set({ rating: f.rating === n ? 0 : n })} aria-label={`${n} estrellas`} className="p-0.5">
                  <Star size={22} className={`transition-colors ${n <= (f.rating || 0) ? 'fill-orange-400 text-orange-400' : 'text-muted'}`} />
                </button>
              ))}
            </div>
          </Field>
          <Field label="Notas y citas">
            <textarea value={f.notes} onChange={(e) => set({ notes: e.target.value })} rows={4} className={`${inputCls} resize-none`} placeholder="Ideas, citas, páginas a recordar…" />
          </Field>
          <div className="flex gap-2 pt-1">
            {book && <ConfirmButton onConfirm={() => { actions.deleteBook(book.id); onClose(); }} confirmLabel="¿Borrar libro?" className="!px-3 !py-2" icon={<Trash2 size={15} />} />}
            <button onClick={save} disabled={!f.title.trim()} className="flex-1 rounded-xl bg-red-600 hover:bg-red-500 text-white py-2.5 font-medium disabled:opacity-40">Guardar</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

// Suma páginas sin abrir la ficha
function AddPages({ book, onDone }) {
  const { actions } = useStore();
  const [n, setN] = useState('');
  const go = () => {
    const v = Math.round(Number(n));
    if (!(v > 0)) return;
    const page = book.pages ? Math.min(book.page + v, book.pages) : (book.page || 0) + v;
    actions.saveItem('books', { ...book, page });
    actions.saveItem('readingLog', { bookId: book.id, date: localDateStamp(), pages: page - (book.page || 0) });
    onDone();
  };
  return (
    <span className="inline-flex items-center gap-1 fade-up">
      <input autoFocus type="number" min="1" value={n} onChange={(e) => setN(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go(); if (e.key === 'Escape') onDone(); }} placeholder="págs" aria-label="Páginas leídas" className="w-20 rounded-lg bg-raised border border-line px-2 py-1 text-sm" />
      <button onClick={go} className="rounded-lg bg-red-600 text-white px-2.5 py-1 text-sm">Sumar</button>
    </span>
  );
}

function Hero({ book, log, now, onOpen, custom }) {
  const { actions } = useStore();
  const [adding, setAdding] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const pct = bookPct(book);
  const last = lastReadLabel(log, book.id, now);
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-red-500/30 shadow-[0_0_40px_-18px_rgba(249,115,22,0.5)]">
      <p className="text-[11px] tracking-[0.2em] text-red-500 font-medium mb-3">LEYENDO AHORA</p>
      <div className="flex gap-6 flex-wrap sm:flex-nowrap">
        <button onClick={onOpen} className="shrink-0 transition-transform duration-200 hover:scale-[1.03]" aria-label="Abrir ficha">
          <BookCover book={book} className="w-[130px] aspect-[120/170] shadow-lg shadow-black/50 ring-1 ring-red-500/20" />
        </button>
        <div className="flex-1 min-w-0 flex flex-col justify-center">
          <h2 className="text-3xl font-semibold leading-tight">{book.title}</h2>
          {book.author && <p className="text-muted mt-1">{book.author}</p>}
          <div className="mt-2"><GenrePills book={book} custom={custom} /></div>
          <p className="mt-4 font-medium tabular-nums">{book.page || 0} / {book.pages || '?'} págs · {Math.round(pct * 100)}%</p>
          <div className="mt-2 h-2.5 rounded-full bg-raised overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-orange-600 to-orange-400 transition-[width] duration-700 ease-out shadow-[0_0_12px_rgba(249,115,22,0.7)]" style={{ width: `${pct * 100}%` }} />
          </div>
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            {book.goal > 0 && <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs"><Target size={12} className="text-red-500" /> Meta: {book.goal} págs/día</span>}
            {adding ? <AddPages book={book} onDone={() => setAdding(false)} /> : (
              <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs hover:border-red-500/60 hover:text-red-400"><Plus size={12} /> Páginas</button>
            )}
          </div>
          {pct >= 1 && book.status === 'reading' && !dismissed && (
            <div className="mt-3 flex items-center gap-2 flex-wrap rounded-xl border border-red-500/40 bg-red-600/10 px-3 py-2 text-sm fade-up">
              <span>¿Marcar como leído?</span>
              <button onClick={() => actions.saveItem('books', { ...book, status: 'done', finishedAt: new Date().toISOString() })} className="rounded-lg bg-red-600 text-white px-3 py-1 text-xs">Sí, leído</button>
              <button onClick={() => setDismissed(true)} className="rounded-lg border border-line px-3 py-1 text-xs text-muted hover:text-ink">Ahora no</button>
            </div>
          )}
          {last && <p className="mt-3 text-xs text-muted">Última lectura: {last}</p>}
        </div>
      </div>
    </section>
  );
}

export default function ReadingPage() {
  const { books, readingLog, settings, actions } = useStore();
  const custom = settings.bookGenres || [];
  const now = useNow(3600000);
  const [tab, setTab] = useState('all'); // filtro de estado: all | reading | want | done
  const [genreF, setGenreF] = useState('all');
  const [yearF, setYearF] = useState('all');
  const sort = BOOK_SORTS.some((o) => o.id === settings.bookSort) ? settings.bookSort : 'recent';
  const [sheet, setSheet] = useState(null); // { book } | { new: true }
  const [heroId, setHeroId] = useState(null);
  const st = readingStats(books, readingLog, now);
  const reading = books.filter((b) => b.status === 'reading');
  const hero = reading.find((b) => b.id === heroId) || reading[0];
  const library = librarySort(books, { status: tab, genre: genreF, sort, year: tab === 'done' ? yearF : 'all' });
  const usedGenres = allGenres(custom).filter((g) => books.some((b) => bookGenres(b).includes(g)));
  const doneYears = Object.keys(st.byYear).sort().reverse();
  const filtered = tab !== 'all' || genreF !== 'all' || (tab === 'done' && yearF !== 'all');
  const clearFilters = () => { setTab('all'); setGenreF('all'); setYearF('all'); };
  const yearNow = String(now.getFullYear());
  const yearsTip = Object.keys({ ...st.byYear, [yearNow]: 0 }).sort().reverse().map((y) => `${y}: ${st.byYear[y] || 0}`).join(' · ');
  const nn = (v, one, many) => `${v} ${v === 1 ? one : many}`;
  const pillCls = 'inline-flex items-center gap-1.5 h-9 rounded-xl border border-line bg-surface px-3 text-sm whitespace-nowrap';
  const T = [{ id: 'reading', l: 'Leyendo', I: BookOpen }, { id: 'want', l: 'Pendientes', I: Library }, { id: 'done', l: 'Leídos', I: Check }];

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <h1 className="text-2xl font-semibold">Reading List</h1>
        <div className="inline-flex rounded-xl border border-line bg-surface p-0.5">
          {T.map(({ id, l, I }) => (
            <button key={id} onClick={() => setTab(tab === id ? 'all' : id)} className={`inline-flex items-center gap-1.5 px-3 py-1 text-sm rounded-[10px] border transition-all duration-200 ${tab === id ? 'bg-red-600/20 text-red-500 border-red-500/40' : 'text-muted border-transparent hover:text-ink'}`}>
              <I size={14} /> {l}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <div className="flex flex-wrap items-center justify-end gap-2 whitespace-nowrap">
          <span className={pillCls} title={`${yearsTip} · Total: ${nn(st.done, 'libro', 'libros')}`}>
            <span className="text-muted">Leídos {yearNow}</span><span className="font-semibold tabular-nums">{st.doneYear}</span>
          </span>
          <span className={pillCls} title="Páginas totales">
            <span className="font-semibold tabular-nums">{st.pagesRead.toLocaleString('es-ES')}</span><span className="text-muted">{st.pagesRead === 1 ? 'pág' : 'págs'}</span>
          </span>
          <span className={`${pillCls} ${st.streak ? 'text-amber-500' : 'text-muted'}`} title={`Racha de lectura: ${nn(st.streak, 'día seguido', 'días seguidos')}`}>
            <Flame size={15} /><span className="font-semibold tabular-nums">{st.streak}</span>
          </span>
          <button onClick={() => setSheet({ new: true })} className="inline-flex items-center gap-1.5 h-9 rounded-xl bg-red-600 hover:bg-red-500 text-white px-3.5 text-sm font-medium shadow-lg shadow-red-600/25"><Plus size={15} /> Añadir libro</button>
        </div>
      </div>

      {(tab === 'reading' || tab === 'all') && (hero ? (
        <>
          {reading.length > 1 && (
            <div className="flex gap-1.5 flex-wrap">
              {reading.map((b) => (
                <button key={b.id} onClick={() => setHeroId(b.id)} className={`px-3 py-1 rounded-full text-xs border transition-colors ${b.id === hero.id ? 'border-red-500/60 text-red-400' : 'border-line text-muted hover:text-ink'}`}>{b.title}</button>
              ))}
            </div>
          )}
          <Hero key={hero.id} custom={custom} book={hero} log={readingLog} now={now} onOpen={() => setSheet({ book: hero })} />
        </>
      ) : (
        <Card className="text-center py-8"><p className="text-muted text-sm">Ningún libro en curso. Empieza uno desde Pendientes o añade uno nuevo.</p></Card>
      ))}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <h2 className="font-semibold">Biblioteca ({filtered ? `${library.length} / ${books.length}` : library.length} {books.length === 1 ? 'libro' : 'libros'})</h2>
        <select aria-label="Filtrar por estado" value={tab} onChange={(e) => setTab(e.target.value)} className="rounded-lg bg-raised border border-line px-2 py-1 text-xs">
          <option value="all">Todos</option>
          <option value="reading">Leyendo</option>
          <option value="want">Pendientes</option>
          <option value="done">Leídos</option>
        </select>
        <select aria-label="Filtrar por género" value={genreF} onChange={(e) => setGenreF(e.target.value)} className="rounded-lg bg-raised border border-line px-2 py-1 text-xs">
          <option value="all">Todos los géneros</option>
          {usedGenres.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <select aria-label="Ordenar" value={sort} onChange={(e) => actions.setSettings({ bookSort: e.target.value })} className="rounded-lg bg-raised border border-line px-2 py-1 text-xs">
          {BOOK_SORTS.map((o) => <option key={o.id} value={o.id}>{o.l}</option>)}
        </select>
        {tab === 'done' && doneYears.length > 1 && (
          <select aria-label="Filtrar por año" value={yearF} onChange={(e) => setYearF(e.target.value)} className="rounded-lg bg-raised border border-line px-2 py-1 text-xs">
            <option value="all">Todos los años</option>
            {doneYears.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        )}
        {filtered && <button onClick={clearFilters} className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink"><X size={12} /> Limpiar filtros</button>}
      </div>
      {library.length === 0 ? <p className="text-sm text-muted py-6 text-center">{filtered ? 'Ningún libro coincide con los filtros. ' : 'Nada aquí todavía.'}{filtered && <button onClick={clearFilters} className="underline text-red-400">Limpiar filtros</button>}</p> : (
        <div className="grid gap-3 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
          {library.map((b) => {
            const I = ICON[b.status];
            return (
              <button key={b.id} onClick={() => setSheet({ book: b })} className="text-left rounded-2xl border border-line bg-surface p-3 flex gap-3.5 items-stretch transition-all duration-200 hover:border-red-500/40 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/40 fade-up">
                <BookCover book={b} className="w-[96px] shrink-0 aspect-[2/3] rounded-lg object-cover shadow-md shadow-black/40 self-start" />
                <div className="min-w-0 flex-1 flex flex-col">
                  <p className="font-medium leading-snug line-clamp-2 break-words" title={b.title}>{b.title}</p>
                  <p className="text-xs text-muted truncate mt-0.5">{b.author || ' '}</p>
                  {bookGenres(b).length > 0 && <div className="mt-1.5"><GenrePills book={b} custom={custom} /></div>}
                  {b.status === 'done' && (
                    <div className="flex gap-0.5 mt-2">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={13} className={n <= (b.rating || 0) ? 'fill-orange-400 text-orange-400' : 'text-muted/40'} />)}</div>
                  )}
                  {b.status === 'reading' && b.pages > 0 && (
                    <div className="mt-2">
                      <div className="h-1.5 rounded-full bg-raised overflow-hidden"><div className="h-full bg-red-500 transition-[width] duration-700" style={{ width: `${bookPct(b) * 100}%` }} /></div>
                      <p className="mt-1 text-[11px] text-muted tabular-nums">{b.page || 0} / {b.pages} págs · {Math.round(bookPct(b) * 100)}%</p>
                    </div>
                  )}
                  <span className="mt-auto pt-2 self-start">
                    <span className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-0.5 text-[11px] text-muted">
                      <I size={10} /> {b.status === 'done' && b.rating ? `${STATUS_LABEL.done} · ${b.rating} ${b.rating === 1 ? 'estrella' : 'estrellas'}` : STATUS_LABEL[b.status]}
                    </span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
      {sheet && <BookSheet book={sheet.book} onClose={() => setSheet(null)} />}
    </div>
  );
}
