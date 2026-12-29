import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, ImagePlus, PenLine, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { uid } from '../services/storage.js';
import { localDateStamp } from '../lib/dates.js';
import {
  WORD_PRESETS, WRITING_STATUS, WRITING_TYPES, compressImage, countChars, countParagraphs, countWords,
  newWriting, rangeState, statusOf, typeOf,
} from '../lib/writings.js';
import { Card, ConfirmButton, Field, Segmented, inputCls } from './ui.jsx';

const STATUS_STYLE = {
  draft: { color: '#a3a3a3' },
  done: { color: '#fb923c' },
  corrected: { color: '#34d399' },
};
const RANGE_STYLE = {
  none: { color: 'rgb(var(--c-muted))', label: '' },
  low: { color: '#fbbf24', label: 'por debajo del mínimo' },
  ok: { color: '#34d399', label: 'dentro del rango' },
  high: { color: '#f97316', label: 'por encima del máximo' },
};

function StatusBadge({ status }) {
  const s = statusOf(status);
  const c = STATUS_STYLE[s.id].color;
  return <span className="rounded-full px-2 py-0.5 text-[11px] whitespace-nowrap" style={{ color: c, background: `${c}1f`, border: `1px solid ${c}55` }}>{s.label}</span>;
}

// ---------- Ampliar la foto del enunciado ----------
function Lightbox({ src, onClose }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4 cursor-zoom-out" onClick={onClose}>
      <img src={src} alt="Enunciado ampliado" className="max-w-full max-h-full rounded-lg shadow-2xl" />
      <button onClick={onClose} aria-label="Cerrar" className="absolute top-4 right-4 p-2 rounded-full bg-black/60 text-white"><X size={20} /></button>
    </div>
  );
}

// ---------- Editor ----------
function Editor({ initial, onBack }) {
  const { actions } = useStore();
  const [w, setW] = useState(initial);
  const [saved, setSaved] = useState('idle'); // idle | pending | saved
  const [drag, setDrag] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [fbOpen, setFbOpen] = useState(!!initial.feedback);
  const fileRef = useRef(null);
  const latest = useRef(initial);
  const dirty = useRef(false);
  const timer = useRef(0);

  const flush = () => {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    dirty.current = false;
    actions.saveItem('writings', { ...latest.current, updatedAt: new Date().toISOString() });
    setSaved('saved');
  };
  const set = (patch) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setW(next);
    dirty.current = true;
    setSaved('pending');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 600);
  };
  // Al salir (o cambiar de pestaña) se guarda lo pendiente
  useEffect(() => () => flush(), []); // eslint-disable-line

  const addImage = async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    const data = await compressImage(file);
    if (data) set({ image: data });
  };
  const onPaste = (e) => {
    const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
    if (!item) return; // si es texto, se pega normal
    e.preventDefault();
    addImage(item.getAsFile());
  };
  const onDrop = (e) => {
    e.preventDefault();
    setDrag(false);
    addImage([...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith('image/')));
  };

  const words = countWords(w.text);
  const rs = rangeState(words, w.min, w.max);
  const rangeTxt = w.min && w.max ? `${w.min}–${w.max}` : w.min ? `mín. ${w.min}` : w.max ? `máx. ${w.max}` : '';

  return (
    <div className="space-y-4" onPaste={onPaste}>
      <div className="flex items-center gap-3 flex-wrap">
        <button onClick={() => { flush(); onBack(); }} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} /> Writings</button>
        <h2 className="font-semibold truncate flex-1 min-w-0">{w.title || 'Nuevo writing'}</h2>
        <span className="text-xs text-muted" aria-live="polite">{saved === 'pending' ? 'Guardando…' : saved === 'saved' ? 'Guardado' : ''}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.3fr] gap-4 items-start">
        {/* Enunciado y datos */}
        <Card className="space-y-3">
          <Field label="Título"><input value={w.title} onChange={(e) => set({ title: e.target.value })} placeholder="Título" className={inputCls} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tipo">
              <select value={w.type} onChange={(e) => set({ type: e.target.value })} className={inputCls}>
                {WRITING_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </Field>
            <Field label="Fecha"><input type="date" value={w.date} onChange={(e) => set({ date: e.target.value })} className={inputCls} /></Field>
          </div>
          <Field label="Estado">
            <Segmented value={w.status} onChange={(v) => set({ status: v })} options={WRITING_STATUS.map((s) => ({ v: s.id, l: s.label }))} />
          </Field>
          <Field label="Objetivo de palabras (opcional)">
            <div className="flex items-center gap-2">
              <input type="number" min="0" value={w.min} onChange={(e) => set({ min: e.target.value === '' ? '' : Number(e.target.value) })} placeholder="mín" aria-label="Mínimo de palabras" className={`${inputCls} tabular-nums`} />
              <span className="text-muted">–</span>
              <input type="number" min="0" value={w.max} onChange={(e) => set({ max: e.target.value === '' ? '' : Number(e.target.value) })} placeholder="máx" aria-label="Máximo de palabras" className={`${inputCls} tabular-nums`} />
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {WORD_PRESETS.map((p) => (
                <button key={p.id} type="button" onClick={() => set({ min: p.min, max: p.max })} className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${w.min === p.min && w.max === p.max ? 'border-red-500/60 text-red-400 bg-red-600/10' : 'border-line text-muted hover:text-ink'}`}>{p.label}</button>
              ))}
              {(w.min || w.max) && <button type="button" onClick={() => set({ min: '', max: '' })} className="rounded-full border border-dashed border-line px-2.5 py-1 text-xs text-muted hover:text-ink">Sin objetivo</button>}
            </div>
          </Field>
          <Field label="Nota (opcional)"><input value={w.grade} onChange={(e) => set({ grade: e.target.value })} placeholder="ej. 16/20" className={inputCls} /></Field>
          <Field label="Enunciado"><textarea value={w.prompt} onChange={(e) => set({ prompt: e.target.value })} rows={5} placeholder="Texto del enunciado…" className={`${inputCls} resize-y`} /></Field>
          <Field label="Foto del enunciado">
            {w.image ? (
              <div className="space-y-2">
                <button type="button" onClick={() => setZoom(true)} className="block w-full rounded-xl overflow-hidden border border-line cursor-zoom-in" aria-label="Ampliar foto"><img src={w.image} alt="Enunciado" className="w-full max-h-64 object-contain bg-black/30" /></button>
                <div className="flex gap-2">
                  <button type="button" onClick={() => fileRef.current?.click()} className="flex-1 rounded-lg border border-line py-1.5 text-xs text-muted hover:text-ink">Sustituir</button>
                  <button type="button" onClick={() => set({ image: '' })} className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-red-400">Quitar</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => fileRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
                className={`w-full rounded-xl border border-dashed px-3 py-5 text-center text-xs transition-colors ${drag ? 'border-red-500 bg-red-600/10 text-ink' : 'border-line text-muted hover:text-ink'}`}>
                <ImagePlus size={20} className="mx-auto mb-1.5" />
                Sube un archivo, arrástralo aquí o pega con <kbd className="border border-line rounded px-1">Ctrl</kbd>+<kbd className="border border-line rounded px-1">V</kbd>
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { addImage(e.target.files[0]); e.target.value = ''; }} />
          </Field>
        </Card>

        {/* Escritura */}
        <Card className="!p-0 flex flex-col overflow-hidden">
          <textarea value={w.text} onChange={(e) => set({ text: e.target.value })} placeholder="Start writing here…" spellCheck
            className="w-full min-h-[420px] lg:min-h-[520px] resize-y bg-transparent px-5 py-4 text-[15px] leading-relaxed focus:outline-none placeholder:text-muted" />
          <div className="flex items-center gap-x-4 gap-y-1 flex-wrap border-t border-line bg-raised/60 px-5 py-2.5 text-sm">
            <span className="font-semibold tabular-nums" style={{ color: RANGE_STYLE[rs].color }} title={RANGE_STYLE[rs].label}>
              {words} {words === 1 ? 'palabra' : 'palabras'}{rangeTxt && <span className="font-normal opacity-80"> / {rangeTxt}</span>}
            </span>
            <span className="text-muted tabular-nums">{countChars(w.text)} caracteres</span>
            <span className="text-muted tabular-nums">{countParagraphs(w.text)} {countParagraphs(w.text) === 1 ? 'párrafo' : 'párrafos'}</span>
            {rs !== 'none' && <span className="text-xs" style={{ color: RANGE_STYLE[rs].color }}>{RANGE_STYLE[rs].label}</span>}
          </div>
        </Card>
      </div>

      <Card className="!p-0">
        <button type="button" onClick={() => setFbOpen((o) => !o)} className="w-full flex items-center gap-2 px-4 py-3 text-sm font-medium text-left">
          {fbOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />} Correcciones / Feedback
          {!fbOpen && w.feedback && <span className="text-xs text-muted font-normal">· con apuntes</span>}
        </button>
        {fbOpen && (
          <div className="px-4 pb-4">
            <textarea value={w.feedback} onChange={(e) => set({ feedback: e.target.value })} rows={6} placeholder="Fallos, vocabulario útil, versión corregida…" className={`${inputCls} resize-y`} />
          </div>
        )}
      </Card>
      {zoom && w.image && <Lightbox src={w.image} onClose={() => setZoom(false)} />}
    </div>
  );
}

// ---------- Galería ----------
export default function WritingsTab() {
  const { writings, actions } = useStore();
  const [editing, setEditing] = useState(null); // writing (nuevo o existente)
  const [fStatus, setFStatus] = useState('all');
  const [fType, setFType] = useState('all');

  const list = useMemo(
    () => [...writings]
      .filter((x) => (fStatus === 'all' || x.status === fStatus) && (fType === 'all' || x.type === fType))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '')),
    [writings, fStatus, fType],
  );

  if (editing) return <Editor key={editing.id} initial={editing} onBack={() => setEditing(null)} />;

  const chip = (on) => `rounded-full border px-2.5 py-1 text-xs transition-colors ${on ? 'border-red-500/60 text-red-400 bg-red-600/10' : 'border-line text-muted hover:text-ink'}`;
  const filtered = fStatus !== 'all' || fType !== 'all';

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="font-semibold">Writings <span className="text-muted font-normal text-sm">({filtered ? `${list.length} / ${writings.length}` : writings.length})</span></h2>
        <span className="flex-1" />
        <button onClick={() => setEditing(newWriting(uid(), localDateStamp()))} className="inline-flex items-center gap-1.5 h-9 rounded-xl bg-red-600 hover:bg-red-500 text-white px-3.5 text-sm font-medium shadow-lg shadow-red-600/25"><Plus size={15} /> Nuevo writing</button>
      </div>

      {writings.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => setFStatus('all')} className={chip(fStatus === 'all')}>Todos</button>
            {WRITING_STATUS.map((s) => <button key={s.id} onClick={() => setFStatus(fStatus === s.id ? 'all' : s.id)} className={chip(fStatus === s.id)}>{s.label}</button>)}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => setFType('all')} className={chip(fType === 'all')}>Todos</button>
            {WRITING_TYPES.map((t) => <button key={t.id} onClick={() => setFType(fType === t.id ? 'all' : t.id)} className={chip(fType === t.id)}>{t.label}</button>)}
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <Card className="text-center py-10">
          <PenLine size={26} className="mx-auto text-muted mb-2" />
          <p className="text-sm text-muted">{writings.length ? 'Ningún writing coincide con los filtros.' : 'Aún no tienes writings. Empieza con «Nuevo writing».'}</p>
        </Card>
      ) : (
        <div className="grid gap-3 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
          {list.map((x) => {
            const wc = countWords(x.text);
            const rs = rangeState(wc, x.min, x.max);
            return (
              <div key={x.id} className="relative rounded-2xl border border-line bg-surface p-3 flex gap-3 transition-all duration-200 hover:border-red-500/40 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/40 fade-up">
                <button onClick={() => setEditing(x)} className="flex-1 min-w-0 flex gap-3 text-left" aria-label={`Abrir ${x.title || 'writing'}`}>
                  {x.image && <img src={x.image} alt="" className="w-16 h-16 rounded-lg object-cover border border-line shrink-0" />}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="font-medium leading-snug line-clamp-2 break-words pr-7">{x.title || 'Sin título'}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">{typeOf(x.type).label}</span>
                      <StatusBadge status={x.status} />
                      {x.grade && <span className="rounded-full px-2 py-0.5 text-[11px] text-ink border border-red-500/40 bg-red-600/10">{x.grade}</span>}
                    </div>
                    <p className="text-xs text-muted tabular-nums">
                      {x.date && <span>{new Date(`${x.date}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })} · </span>}
                      <span style={rs !== 'none' ? { color: RANGE_STYLE[rs].color } : undefined}>{wc} {wc === 1 ? 'palabra' : 'palabras'}</span>
                    </p>
                  </div>
                </button>
                <ConfirmButton onConfirm={() => actions.deleteItem('writings', x.id)} className="!absolute top-2 right-2 !p-1.5 !rounded-lg" icon={<Trash2 size={13} />} confirmLabel="¿Borrar?" />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
