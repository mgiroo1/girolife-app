import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Inbox, ListChecks, Network, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { addDays, fmtDay, localDateStamp, startOfDay } from '../lib/dates.js';
import { hexOf } from '../lib/categories.js';
import { DURATIONS, PRIORITIES } from '../lib/constants.js';
import { uid } from '../services/storage.js';
import TaskEditor from '../components/TaskEditor.jsx';
import TasksPage from './TasksPage.jsx';
import InboxPage from './InboxPage.jsx';

const ORANGE = '#f97316';
const durLabel = (m) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m / 60} h`);

// Texto de metadatos: solo lo que la tarea realmente tiene
function metaOf(t, now) {
  const out = [];
  if (t.start) {
    const d = new Date(t.start);
    const same = startOfDay(d).getTime() === startOfDay(now).getTime();
    out.push(same ? 'hoy' : fmtDay(d, { weekday: 'short', day: 'numeric' }).replace('.', ''));
    out.push(d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }));
  } else if (t.due) {
    const d = new Date(`${t.due}T12:00:00`);
    const diff = Math.round((startOfDay(d) - startOfDay(now)) / 86400000);
    out.push(diff === 0 ? 'para hoy' : diff === 1 ? 'para mañana' : fmtDay(d, { weekday: 'short', day: 'numeric' }).replace('.', ''));
  }
  if (t.duration) out.push(durLabel(t.duration));
  return out.join(' · ');
}

// ---------- Distribución del grafo ----------
const pill = (t, now) => {
  const meta = metaOf(t, now);
  const w = Math.max(70, Math.min(230, 26 + 6.2 * Math.max(t.title.length, meta.length * 0.85)));
  return { w, h: meta ? 34 : 24, meta };
};

function buildGraph(categories, tasks, now) {
  const nodes = [{ id: 'root', kind: 'root', x: 0, y: 0, r: 54 }];
  const edges = [];
  const n = Math.max(categories.length, 1);
  categories.forEach((c, i) => {
    const mine = tasks.filter((t) => t.category === c.id);
    const subIds = new Set((c.subs || []).map((s) => s.id));
    const direct = mine.filter((t) => !t.subcategory || !subIds.has(t.subcategory));
    const items = [...(c.subs || []).map((s) => ({ kind: 'sub', s })), ...direct.map((t) => ({ kind: 'task', t }))];
    const th = -Math.PI / 2 + (i * 2 * Math.PI) / n + 0.35;
    const R = 245 + Math.min(items.length * 14, 110);
    const color = hexOf(c.color);
    const cx = Math.cos(th) * R;
    const cy = Math.sin(th) * R;
    const cat = { id: `cat:${c.id}`, kind: 'cat', x: cx, y: cy, r: 38, label: c.label, color, cat: c, chain: ['root', `cat:${c.id}`] };
    nodes.push(cat);
    edges.push({ from: 'root', to: cat.id, color, bend: 0.12, chain: cat.chain });
    const span = items.length <= 1 ? 0 : Math.min(Math.PI * 1.25, 0.62 * items.length);
    items.forEach((it, k) => {
      const a = items.length <= 1 ? th : th - span / 2 + (span * (k + 0.5)) / items.length;
      if (it.kind === 'sub') {
        const sx = cx + Math.cos(a) * 118;
        const sy = cy + Math.sin(a) * 118;
        const sn = { id: `sub:${it.s.id}`, kind: 'sub', x: sx, y: sy, r: 22, label: it.s.label, color, chain: [...cat.chain, `sub:${it.s.id}`] };
        nodes.push(sn);
        edges.push({ from: cat.id, to: sn.id, color, bend: 0.2, chain: sn.chain });
        const st = mine.filter((t) => t.subcategory === it.s.id);
        const sspan = st.length <= 1 ? 0 : Math.min(Math.PI * 1.1, 0.7 * st.length);
        st.forEach((t, j) => {
          const b = st.length <= 1 ? a : a - sspan / 2 + (sspan * (j + 0.5)) / st.length;
          const p = pill(t, now);
          const d = 70 + p.w / 2 + (j % 2) * 24;
          nodes.push({ id: `t:${t.id}`, kind: 'task', x: sx + Math.cos(b) * d, y: sy + Math.sin(b) * d, task: t, color, ...p, chain: [...sn.chain, `t:${t.id}`] });
          edges.push({ from: sn.id, to: `t:${t.id}`, color, bend: 0.25, chain: [...sn.chain, `t:${t.id}`] });
        });
      } else {
        const p = pill(it.t, now);
        const d = 70 + p.w / 2 + (k % 2) * 26;
        nodes.push({ id: `t:${it.t.id}`, kind: 'task', x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, task: it.t, color, ...p, chain: [...cat.chain, `t:${it.t.id}`] });
        edges.push({ from: cat.id, to: `t:${it.t.id}`, color, bend: 0.22, chain: [...cat.chain, `t:${it.t.id}`] });
      }
    });
  });
  const byId = Object.fromEntries(nodes.map((x) => [x.id, x]));
  return { nodes, edges, byId };
}

const extent = (list) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of list) {
    const hw = n.kind === 'task' ? n.w / 2 : n.r;
    const hh = n.kind === 'task' ? n.h / 2 : n.r;
    x0 = Math.min(x0, n.x - hw); x1 = Math.max(x1, n.x + hw); y0 = Math.min(y0, n.y - hh); y1 = Math.max(y1, n.y + hh);
  }
  return { x0, y0, x1, y1 };
};
const toVB = (e, pad = 70) => [e.x0 - pad, e.y0 - pad, e.x1 - e.x0 + pad * 2, e.y1 - e.y0 + pad * 2];

const curve = (a, b, bend) => {
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const dx = b.x - a.x, dy = b.y - a.y;
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${(mx - dy * bend).toFixed(1)} ${(my + dx * bend).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
};

// ---------- Panel «Nueva tarea» ----------
function Chip({ active, color, onClick, children, dashed }) {
  return (
    <button type="button" onClick={onClick}
      className={`px-3 py-1 rounded-lg text-sm border transition-all duration-200 ${dashed ? 'border-dashed' : ''} ${active ? 'text-ink font-medium' : 'border-line bg-raised/50 text-muted hover:text-ink'}`}
      style={active ? { borderColor: color || ORANGE, background: `${color || ORANGE}26`, boxShadow: `0 0 10px ${color || ORANGE}40` } : undefined}>
      {children}
    </button>
  );
}

function NewTaskPanel({ open, defaultCat, onClose }) {
  const { categories, actions } = useStore();
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState(null);
  const [sub, setSub] = useState(null);
  const [when, setWhen] = useState('none'); // none | today | tomorrow | time
  const [dt, setDt] = useState('');
  const [dur, setDur] = useState(null);
  const [prio, setPrio] = useState(2);
  const [addingSub, setAddingSub] = useState(false);
  const [newSub, setNewSub] = useState('');
  const inputRef = useRef(null);
  const c = categories.find((x) => x.id === cat);

  useEffect(() => {
    if (!open) return;
    setCat(defaultCat || null);
    setSub(null);
    setTimeout(() => inputRef.current?.focus(), 60);
  }, [open, defaultCat]);

  const reset = () => {
    setTitle(''); setSub(null); setWhen('none'); setDt(''); setDur(null); setPrio(2); setAddingSub(false); setNewSub('');
  };
  const addSub = () => {
    const label = newSub.trim();
    if (!label || !c) return;
    const id = uid();
    actions.saveSub(c.id, { id, label, color: null });
    setSub(id);
    setNewSub('');
    setAddingSub(false);
  };
  const save = () => {
    if (!title.trim()) return;
    const now = new Date();
    const t = { title: title.trim(), category: cat, subcategory: cat ? sub : null, priority: prio, duration: dur };
    if (when === 'today') t.due = localDateStamp(now);
    else if (when === 'tomorrow') t.due = localDateStamp(addDays(now, 1));
    else if (when === 'time' && dt) t.start = new Date(dt).toISOString();
    actions.createTask(t);
    reset();
    onClose();
  };

  return (
    <aside className={`absolute top-3 right-3 bottom-3 w-[380px] max-w-[92%] z-30 rounded-2xl border border-line bg-surface/95 backdrop-blur shadow-2xl shadow-black/60 flex flex-col transition-all duration-300 ease-out ${open ? 'translate-x-0 opacity-100' : 'translate-x-[110%] opacity-0 pointer-events-none'}`}
      aria-hidden={!open}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-line">
        <h2 className="font-semibold">Nueva tarea</h2>
        <button onClick={onClose} aria-label="Cerrar" className="p-1 rounded-lg text-muted hover:text-ink"><X size={17} /></button>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        <div>
          <label className="block text-[11px] uppercase tracking-wider text-muted mb-1.5">Título</label>
          <input ref={inputRef} value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} placeholder="¿Qué hay que hacer?"
            className="w-full rounded-xl bg-raised border border-line px-3 py-2.5 text-sm focus:outline-none focus:border-red-500" />
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted mb-1.5">Categoría</p>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((x) => (
              <Chip key={x.id} active={cat === x.id} color={hexOf(x.color)} onClick={() => { setCat(cat === x.id ? null : x.id); setSub(null); }}>{x.label}</Chip>
            ))}
          </div>
        </div>
        {c && (
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted mb-1.5">Subcategoría <span className="normal-case tracking-normal">(opcional)</span></p>
            <div className="flex flex-wrap gap-1.5 items-center">
              {(c.subs || []).map((s) => (
                <Chip key={s.id} active={sub === s.id} color={hexOf(c.color)} onClick={() => setSub(sub === s.id ? null : s.id)}>{s.label}</Chip>
              ))}
              {addingSub ? (
                <span className="inline-flex gap-1">
                  <input autoFocus value={newSub} onChange={(e) => setNewSub(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addSub(); if (e.key === 'Escape') setAddingSub(false); }} placeholder="Nueva…"
                    className="w-28 rounded-lg bg-raised border border-line px-2 py-1 text-sm" />
                  <button type="button" onClick={addSub} className="rounded-lg bg-red-600 text-white px-2.5 text-sm">OK</button>
                </span>
              ) : (
                <Chip dashed onClick={() => setAddingSub(true)}>+ Añadir</Chip>
              )}
            </div>
          </div>
        )}
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted mb-1.5">Fecha y hora</p>
          <div className="flex flex-wrap gap-1.5">
            <Chip active={when === 'today'} onClick={() => setWhen(when === 'today' ? 'none' : 'today')}>Hoy</Chip>
            <Chip active={when === 'tomorrow'} onClick={() => setWhen(when === 'tomorrow' ? 'none' : 'tomorrow')}>Mañana</Chip>
            <Chip active={when === 'time'} onClick={() => setWhen(when === 'time' ? 'none' : 'time')}>+ Hora</Chip>
            <Chip active={when === 'none'} onClick={() => setWhen('none')}>Sin fecha</Chip>
          </div>
          {when === 'time' && (
            <input type="datetime-local" value={dt} onChange={(e) => setDt(e.target.value)} className="mt-2 w-full rounded-xl bg-raised border border-line px-3 py-2 text-sm fade-up" />
          )}
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted mb-1.5">Duración estimada</p>
          <div className="flex flex-wrap gap-1.5">
            {DURATIONS.map((d) => <Chip key={d.v} active={dur === d.v} onClick={() => setDur(dur === d.v ? null : d.v)}>{d.l}</Chip>)}
          </div>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted mb-1.5">Prioridad</p>
          <div className="flex gap-1.5">
            {PRIORITIES.map((p) => <Chip key={p.v} active={prio === p.v} onClick={() => setPrio(p.v)}>{p.l}</Chip>)}
          </div>
        </div>
        {!cat && title.trim() && <p className="text-xs text-muted">Sin categoría la tarea irá al Inbox para clasificarla después.</p>}
      </div>
      <div className="p-4 border-t border-line">
        <button onClick={save} disabled={!title.trim()} className="w-full rounded-xl bg-red-600 hover:bg-red-500 text-white py-2.5 font-medium shadow-lg shadow-red-600/25 disabled:opacity-40 transition-colors">Guardar</button>
      </div>
    </aside>
  );
}

// ---------- Grafo ----------
function Graph({ onEdit, defaultCatChange }) {
  const { categories, tasks, actions } = useStore();
  const now = useNow(60000);
  const live = useMemo(() => tasks.filter((t) => (t.status === 'todo' || t.status === 'planned') && t.category), [tasks]);
  const g = useMemo(() => buildGraph(categories, live, now), [categories, live, now.getDate()]);
  const [focus, setFocus] = useState(null);
  const [hover, setHover] = useState(null);
  const [pop, setPop] = useState(null); // { task, x, y }
  const wrap = useRef(null);
  const svgRef = useRef(null);

  const globalVB = useMemo(() => toVB(extent(g.nodes)), [g]);
  const targetVB = useMemo(() => {
    if (!focus) return globalVB;
    const ids = new Set(['root']);
    g.nodes.forEach((n) => n.chain?.includes(`cat:${focus}`) && ids.add(n.id));
    const list = g.nodes.filter((n) => ids.has(n.id)); // incluye TAREAS para poder volver con un clic
    return list.length > 1 ? toVB(extent(list), 70) : globalVB;
  }, [focus, g, globalVB]);

  // Animación suave del viewBox
  const vbRef = useRef(null);
  const raf = useRef(0);
  const apply = (v) => svgRef.current?.setAttribute('viewBox', v.map((x) => x.toFixed(1)).join(' '));
  useEffect(() => {
    const from = vbRef.current || targetVB;
    const t0 = performance.now();
    cancelAnimationFrame(raf.current);
    const step = (t) => {
      const k = Math.min((t - t0) / 520, 1);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const v = from.map((a, i) => a + (targetVB[i] - a) * e);
      vbRef.current = v;
      apply(v);
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [targetVB]);

  useEffect(() => { defaultCatChange(focus ? focus : null); }, [focus]); // eslint-disable-line
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && setPop(null);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const hot = hover ? new Set(g.byId[hover]?.chain || [hover]) : null;
  const dimNode = (n) => (focus && n.id !== 'root' && !n.chain?.includes(`cat:${focus}`) ? 0.22 : 1);
  const openPop = (e, task) => {
    e.stopPropagation();
    const r = wrap.current.getBoundingClientRect();
    setPop({ task, x: Math.min(e.clientX - r.left + 12, r.width - 230), y: Math.min(e.clientY - r.top + 12, r.height - 150) });
  };

  return (
    <div ref={wrap} className="relative h-full overflow-hidden rounded-2xl" onClick={() => setPop(null)}
      style={{ backgroundImage: 'radial-gradient(rgb(var(--c-muted) / 0.22) 1px, transparent 1px)', backgroundSize: '22px 22px' }}>
      <svg ref={svgRef} viewBox={globalVB.join(' ')} className="w-full h-full select-none" role="img" aria-label="Grafo de tareas">
        <defs>
          <radialGradient id="rootg"><stop offset="0%" stopColor="#fb923c" /><stop offset="100%" stopColor="#ea580c" /></radialGradient>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" /></filter>
        </defs>
        {g.edges.map((e) => {
          const a = g.byId[e.from], b = g.byId[e.to];
          const on = hot && e.chain.every((id) => hot.has(id));
          return (
            <path key={e.to} d={curve(a, b, e.bend)} fill="none" stroke={e.color} strokeLinecap="round"
              strokeWidth={on ? 3 : 1.8} opacity={(hot ? (on ? 1 : 0.18) : 0.55) * dimNode(b)}
              style={{ transition: 'opacity .25s, stroke-width .25s' }} />
          );
        })}
        {g.nodes.map((n) => {
          const o = dimNode(n);
          if (n.kind === 'root') {
            return (
              <g key="root" style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); setFocus(null); }}>
                <circle r="84" fill={ORANGE} opacity="0.18" filter="url(#glow)" />
                <circle r="70" fill="none" stroke={ORANGE} opacity="0.25" />
                <circle r={n.r} fill="url(#rootg)" />
                <text textAnchor="middle" y="6" fontSize="17" fontWeight="700" fill="#fff" letterSpacing="1">TAREAS</text>
              </g>
            );
          }
          if (n.kind === 'cat' || n.kind === 'sub') {
            const isCat = n.kind === 'cat';
            const sel = isCat && focus === n.cat.id;
            return (
              <g key={n.id} transform={`translate(${n.x} ${n.y})`} opacity={o} style={{ cursor: isCat ? 'pointer' : 'default', transition: 'opacity .3s' }}
                onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)}
                onClick={isCat ? (e) => { e.stopPropagation(); setFocus(sel ? null : n.cat.id); } : undefined}>
                {isCat && <circle r={n.r + 16} fill={n.color} opacity={sel || hover === n.id ? 0.3 : 0.14} filter="url(#glow)" style={{ transition: 'opacity .25s' }} />}
                <circle r={n.r} fill={n.color} fillOpacity={isCat ? 0.35 : 0.22} stroke={n.color} strokeWidth={sel ? 3 : 1.5} />
                <text textAnchor="middle" y={isCat ? 5 : 4} fontSize={isCat ? 14 : 10.5} fontWeight={isCat ? 600 : 500} fill="currentColor">{n.label}</text>
              </g>
            );
          }
          const t = n.task;
          const on = hot?.has(n.id);
          return (
            <g key={n.id} transform={`translate(${n.x} ${n.y})`} opacity={o} style={{ cursor: 'pointer', transition: 'opacity .3s' }}
              onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} onClick={(e) => openPop(e, t)}>
              <rect x={-n.w / 2} y={-n.h / 2} width={n.w} height={n.h} rx="9" fill="rgb(var(--c-surface))" stroke={on ? n.color : 'rgb(var(--c-line))'} strokeWidth={on ? 1.8 : 1}
                style={{ filter: on ? `drop-shadow(0 0 7px ${n.color})` : 'none', transition: 'stroke .2s, filter .2s' }} />
              <circle cx={-n.w / 2 + 11} cy={n.meta ? -4 : 0} r="3.6" fill={n.color} />
              <text x={-n.w / 2 + 20} y={n.meta ? -1 : 4} fontSize="11.5" fill="currentColor">{t.title.length > 34 ? `${t.title.slice(0, 33)}…` : t.title}</text>
              {n.meta && <text x={-n.w / 2 + 20} y={12} fontSize="9.5" fill="currentColor" opacity="0.55">{n.meta}</text>}
            </g>
          );
        })}
      </svg>

      {focus && (
        <button onClick={(e) => { e.stopPropagation(); setFocus(null); }} className="absolute top-3 left-3 z-10 rounded-lg border border-line bg-surface/90 px-3 py-1.5 text-xs text-muted hover:text-ink fade-up">
          ← Vista global
        </button>
      )}
      {live.length === 0 && (
        <p className="absolute inset-x-0 bottom-6 text-center text-sm text-muted pointer-events-none">Aún no hay tareas con categoría. Pulsa N o «Nueva tarea».</p>
      )}

      {pop && (
        <div className="absolute z-20 w-[220px] rounded-xl border border-line bg-surface shadow-2xl shadow-black/60 p-3 pop-in" style={{ left: pop.x, top: pop.y }} onClick={(e) => e.stopPropagation()}>
          <p className="text-sm font-medium break-words">{pop.task.title}</p>
          {metaOf(pop.task, now) && <p className="text-xs text-muted mt-0.5">{metaOf(pop.task, now)}</p>}
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <button onClick={() => { actions.completeTask(pop.task.id); setPop(null); }} className="flex flex-col items-center gap-1 rounded-lg border border-line py-1.5 text-[11px] hover:border-emerald-500 hover:text-emerald-400"><Check size={15} />Completar</button>
            <button onClick={() => { onEdit(pop.task); setPop(null); }} className="flex flex-col items-center gap-1 rounded-lg border border-line py-1.5 text-[11px] hover:border-red-500/60"><Pencil size={15} />Editar</button>
            <button onClick={() => { actions.deleteTask(pop.task.id); setPop(null); }} className="flex flex-col items-center gap-1 rounded-lg border border-line py-1.5 text-[11px] hover:border-red-500 hover:text-red-400"><Trash2 size={15} />Borrar</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TasksGraphPage() {
  const { tasks, categories } = useStore();
  const [view, setView] = useState('graph'); // graph | list | inbox
  const [panel, setPanel] = useState(false);
  const [focusCat, setFocusCat] = useState(null);
  const [editing, setEditing] = useState(null);
  const inbox = tasks.filter((t) => t.status === 'inbox').length;
  const onFocus = useCallback((c) => setFocusCat(c), []);

  // Atajo N: nueva tarea (si no se está escribiendo)
  useEffect(() => {
    const k = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.key !== 'n' && e.key !== 'N')) return;
      const el = e.target;
      if (el.closest?.('input, textarea, select, [contenteditable=true]')) return;
      e.preventDefault();
      setPanel(true);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  if (view === 'inbox') return <div className="h-full overflow-y-auto"><InboxPage onBack={() => setView('graph')} /></div>;

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-3 px-6 pt-5 pb-3 flex-wrap">
        <h1 className="text-2xl font-semibold">Tareas</h1>
        <div className="inline-flex rounded-xl border border-line bg-surface p-0.5">
          {[{ v: 'graph', l: 'Grafo', I: Network }, { v: 'list', l: 'Lista', I: ListChecks }].map(({ v, l, I }) => (
            <button key={v} onClick={() => setView(v)} className={`inline-flex items-center gap-1.5 px-3 py-1 text-sm rounded-[10px] transition-all duration-200 ${view === v ? 'bg-red-600/20 text-red-500 border border-red-500/40' : 'text-muted border border-transparent'}`}>
              <I size={14} /> {l}
            </button>
          ))}
        </div>
        <button onClick={() => setView('inbox')} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-sm ${inbox ? 'border-red-500/60 text-red-400' : 'border-line text-muted'} hover:text-ink`}>
          <Inbox size={14} /> Inbox ({inbox})
        </button>
        <span className="flex-1" />
        <button onClick={() => setPanel(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white px-3.5 py-2 text-sm font-medium shadow-lg shadow-red-600/25">
          <Plus size={15} /> Nueva tarea <kbd className="ml-1 text-[10px] opacity-70 border border-white/30 rounded px-1">N</kbd>
        </button>
      </div>
      <div className="flex-1 min-h-0 relative px-3 pb-3">
        {view === 'graph' ? (
          <Graph onEdit={(t) => setEditing(t)} defaultCatChange={onFocus} />
        ) : (
          <div className="h-full overflow-y-auto px-3"><TasksPage embedded /></div>
        )}
        <NewTaskPanel open={panel} defaultCat={focusCat} onClose={() => setPanel(false)} />
      </div>
      {editing && <TaskEditor key={editing.id} task={editing} initialStart={null} onClose={() => setEditing(null)} />}
    </div>
  );
}
