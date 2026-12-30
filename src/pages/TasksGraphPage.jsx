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
import { TASK_FILTERS, closestFirst, passesFilter, validFilter } from '../lib/taskFilter.js';

const MAX_SHOWN = 10; // tareas máximas por categoría/subcategoría en el grafo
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
const isSport = (c) => c.id === 'deporte' || /deporte/i.test(c.label || '');

// Separación mínima entre nodos: los fijados (categorías, raíz y posiciones guardadas) no se mueven
function separate(nodes, pinned) {
  const GAP = 10;
  const mv = (n) => !pinned.has(n.id) && n.kind !== 'cat' && n.kind !== 'root';
  for (let it = 0; it < 90; it += 1) {
    let moved = false;
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i], b = nodes[j];
        const ma = mv(a), mb = mv(b);
        if (!ma && !mb) continue;
        const ox = a.hw + b.hw + GAP - Math.abs(a.x - b.x);
        const oy = a.hh + b.hh + GAP - Math.abs(a.y - b.y);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        const wa = ma && mb ? 0.5 : ma ? 1 : 0;
        const wb = 1 - wa;
        if (ox < oy) {
          const dir = a.x <= b.x ? -1 : 1;
          a.x += dir * ox * wa; b.x -= dir * ox * wb;
        } else {
          const dir = a.y <= b.y ? -1 : 1;
          a.y += dir * oy * wa; b.y -= dir * oy * wb;
        }
      }
    }
    if (!moved) break;
  }
}

// Nodo discreto «+N más → ver en Lista»
function moreNode(id, n, x, y, color, catId, subId, parentChain) {
  const label = `+${n} más → ver en Lista`;
  const w = 7 * label.length + 22;
  return { id, kind: 'more', x, y, w, h: 24, hw: w / 2, hh: 12, label, color, catId, subId, grpId: null, chain: [...parentChain, id] };
}

function buildGraph(categories, tasks, now, pins, showAll, subjects = []) {
  const subjMap = new Map(subjects.map((x) => [x.id, x]));
  const nodes = [{ id: 'root', kind: 'root', x: 0, y: 0, r: 54, hw: 70, hh: 70 }];
  const edges = [];
  const n = Math.max(categories.length, 1);
  categories.forEach((c, i) => {
    const mine = tasks.filter((t) => t.category === c.id);
    const subIds = new Set((c.subs || []).map((s) => s.id));
    const directAll = mine.filter((t) => !t.subcategory || !subIds.has(t.subcategory)).sort(closestFirst);
    const direct = directAll.slice(0, MAX_SHOWN);
    const directMore = directAll.length - direct.length;
    const items = [...(c.subs || []).filter((s) => showAll || mine.some((t) => t.subcategory === s.id)).map((s) => ({ kind: 'sub', s })), ...direct.map((t) => ({ kind: 'task', t })), ...(directMore > 0 ? [{ kind: 'more', n: directMore }] : [])];
    const th = -Math.PI / 2 + (i * 2 * Math.PI) / n + 0.35;
    const R = 270 + Math.min(items.length * 12, 100);
    const color = hexOf(c.color);
    const cx = Math.cos(th) * R;
    const cy = Math.sin(th) * R;
    const cat = { id: `cat:${c.id}`, kind: 'cat', x: cx, y: cy, r: 40, hw: 50, hh: 50, label: c.label, count: mine.length, color, cat: c, catId: c.id, chain: ['root', `cat:${c.id}`] };
    nodes.push(cat);
    edges.push({ from: 'root', to: cat.id, color, bend: 0.12, chain: cat.chain });
    const span = items.length <= 1 ? 0 : Math.min(Math.PI * 1.25, 0.62 * items.length);
    items.forEach((it, k) => {
      const a = items.length <= 1 ? th : th - span / 2 + (span * (k + 0.5)) / items.length;
      if (it.kind === 'sub') {
        const sx = cx + Math.cos(a) * 125;
        const sy = cy + Math.sin(a) * 125;
        const stAll = mine.filter((t) => t.subcategory === it.s.id).sort(closestFirst);
        const st = stAll.slice(0, MAX_SHOWN);
        const stMore = stAll.length - st.length;
        const sn = { id: `sub:${it.s.id}`, kind: 'sub', x: sx, y: sy, r: 16, w: Math.max(64, 7.2 * it.s.label.length + 40), h: 30, hw: Math.max(64, 7.2 * it.s.label.length + 40) / 2, hh: 15, label: it.s.label, count: stAll.length, color, catId: c.id, subId: it.s.id, chain: [...cat.chain, `sub:${it.s.id}`] };
        nodes.push(sn);
        edges.push({ from: cat.id, to: sn.id, color, bend: 0.2, chain: sn.chain });
        // Dentro de una subcategoría (p. ej. Uni › Estudio) las tareas de una asignatura cuelgan de un nodo de asignatura
        const byS = new Map();
        const loose = [];
        st.forEach((t) => {
          const sj = subjMap.get(t.subjectId);
          if (!sj) { loose.push(t); return; }
          if (!byS.has(sj.id)) byS.set(sj.id, { sj, list: [] });
          byS.get(sj.id).list.push(t);
        });
        const kids = [...[...byS.values()].map((x) => ({ kind: 'grp', ...x })), ...loose.map((t) => ({ kind: 'task', t })), ...(stMore > 0 ? [{ kind: 'more', n: stMore }] : [])];
        const sspan = kids.length <= 1 ? 0 : Math.min(Math.PI * 1.1, 0.7 * kids.length);
        kids.forEach((kd, j) => {
          const bb = kids.length <= 1 ? a : a - sspan / 2 + (sspan * (j + 0.5)) / kids.length;
          if (kd.kind === 'more') {
            nodes.push(moreNode(`more:sub:${it.s.id}`, kd.n, sx + Math.cos(bb) * 120, sy + Math.sin(bb) * 120, color, c.id, it.s.id, sn.chain));
            edges.push({ from: sn.id, to: `more:sub:${it.s.id}`, color, bend: 0.25, chain: [...sn.chain, `more:sub:${it.s.id}`] });
            return;
          }
          if (kd.kind === 'task') {
            const p = pill(kd.t, now);
            const d = 75 + p.w / 2 + (j % 2) * 24;
            nodes.push({ id: `t:${kd.t.id}`, kind: 'task', x: sx + Math.cos(bb) * d, y: sy + Math.sin(bb) * d, task: kd.t, color, ...p, hw: p.w / 2, hh: p.h / 2, catId: c.id, subId: it.s.id, grpId: null, chain: [...sn.chain, `t:${kd.t.id}`] });
            edges.push({ from: sn.id, to: `t:${kd.t.id}`, color, bend: 0.25, chain: [...sn.chain, `t:${kd.t.id}`] });
            return;
          }
          const gid = `grp:${it.s.id}:${kd.sj.id}`;
          const label = kd.sj.code || kd.sj.name;
          const gw = Math.max(54, 7.2 * label.length + 34);
          const gx = sx + Math.cos(bb) * 120;
          const gy = sy + Math.sin(bb) * 120;
          const gn = { id: gid, kind: 'grp', x: gx, y: gy, w: gw, h: 26, hw: gw / 2, hh: 13, label, count: stAll.filter((t) => t.subjectId === kd.sj.id).length, color, catId: c.id, subId: it.s.id, chain: [...sn.chain, gid] };
          nodes.push(gn);
          edges.push({ from: sn.id, to: gid, color, bend: 0.2, chain: gn.chain });
          const gspan = kd.list.length <= 1 ? 0 : Math.min(Math.PI * 1.2, 0.5 * kd.list.length);
          kd.list.forEach((t, m) => {
            const cc = kd.list.length <= 1 ? bb : bb - gspan / 2 + (gspan * (m + 0.5)) / kd.list.length;
            const p = pill(t, now);
            const d = 70 + p.w / 2 + (m % 2) * 22;
            nodes.push({ id: `t:${t.id}`, kind: 'task', x: gx + Math.cos(cc) * d, y: gy + Math.sin(cc) * d, task: t, color, ...p, hw: p.w / 2, hh: p.h / 2, catId: c.id, subId: it.s.id, grpId: gid, chain: [...gn.chain, `t:${t.id}`] });
            edges.push({ from: gid, to: `t:${t.id}`, color, bend: 0.25, chain: [...gn.chain, `t:${t.id}`] });
          });
        });
      } else if (it.kind === 'more') {
        nodes.push(moreNode(`more:cat:${c.id}`, it.n, cx + Math.cos(a) * 130, cy + Math.sin(a) * 130, color, c.id, null, cat.chain));
        edges.push({ from: cat.id, to: `more:cat:${c.id}`, color, bend: 0.22, chain: [...cat.chain, `more:cat:${c.id}`] });
      } else {
        const p = pill(it.t, now);
        const d = 75 + p.w / 2 + (k % 2) * 26;
        nodes.push({ id: `t:${it.t.id}`, kind: 'task', x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, task: it.t, color, ...p, hw: p.w / 2, hh: p.h / 2, catId: c.id, subId: null, chain: [...cat.chain, `t:${it.t.id}`] });
        edges.push({ from: cat.id, to: `t:${it.t.id}`, color, bend: 0.22, chain: [...cat.chain, `t:${it.t.id}`] });
      }
    });
  });
  const pinned = new Set();
  nodes.forEach((nd) => {
    const p = pins?.[nd.id];
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) { nd.x = p.x; nd.y = p.y; pinned.add(nd.id); }
  });
  separate(nodes, pinned);
  const byId = Object.fromEntries(nodes.map((x) => [x.id, x]));
  return { nodes, edges, byId };
}

const extent = (list, posOf = (n) => n) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of list) {
    const p = posOf(n);
    const hw = n.hw || n.r;
    const hh = n.hh || n.r;
    x0 = Math.min(x0, p.x - hw); x1 = Math.max(x1, p.x + hw); y0 = Math.min(y0, p.y - hh); y1 = Math.max(y1, p.y + hh);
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
  const { categories, subjects, actions } = useStore();
  const [subj, setSubj] = useState(null);
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState(null);
  const [sub, setSub] = useState(null);
  const [dt, setDt] = useState(''); // fecha (YYYY-MM-DD)
  const [tm, setTm] = useState(''); // hora opcional (HH:mm)
  const [dur, setDur] = useState(null);
  const [prio, setPrio] = useState(2);
  const [addingSub, setAddingSub] = useState(false);
  const [newSub, setNewSub] = useState('');
  const inputRef = useRef(null);
  const c = categories.find((x) => x.id === cat);
  // Uni › Estudio: se puede elegir la asignatura (agrupa las tareas en el grafo)
  const subLabel = c?.subs?.find((x) => x.id === sub)?.label || '';
  const showSubjects = cat === 'uni' && /estudio/i.test(subLabel);
  const openSubjects = subjects.filter((x) => !x.closed);

  useEffect(() => {
    if (!open) return;
    setCat(defaultCat || null);
    setSub(null);
    setTimeout(() => inputRef.current?.focus(), 60);
  }, [open, defaultCat]);

  const reset = () => {
    setTitle(''); setSub(null); setSubj(null); setDt(''); setTm(''); setDur(null); setPrio(2); setAddingSub(false); setNewSub('');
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
    if (showSubjects && subj) t.subjectId = subj;
    // Solo fecha → día límite (sin hora); fecha + hora → tarea con hora
    if (dt && tm) t.start = new Date(`${dt}T${tm}`).toISOString();
    else if (dt) t.due = dt;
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
        {showSubjects && openSubjects.length > 0 && (
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted mb-1.5">Asignatura <span className="normal-case tracking-normal">(opcional)</span></p>
            <div className="flex flex-wrap gap-1.5">
              {openSubjects.map((x) => (
                <Chip key={x.id} active={subj === x.id} color={hexOf(c.color)} onClick={() => setSubj(subj === x.id ? null : x.id)}>{x.code || x.name}</Chip>
              ))}
            </div>
          </div>
        )}
            </div>
          </div>
        )}
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted mb-1.5">Fecha <span className="normal-case tracking-normal">(la hora es opcional)</span></p>
          <div className="flex gap-2">
            <input type="date" value={dt} onChange={(e) => { setDt(e.target.value); if (!e.target.value) setTm(''); }} aria-label="Fecha"
              className="flex-1 min-w-0 rounded-xl bg-raised border border-line px-3 py-2 text-sm focus:outline-none focus:border-red-500" />
            <input type="time" value={tm} onChange={(e) => setTm(e.target.value)} disabled={!dt} aria-label="Hora (opcional)"
              className="w-28 rounded-xl bg-raised border border-line px-3 py-2 text-sm focus:outline-none focus:border-red-500 disabled:opacity-40" />
          </div>
          {dt && (
            <button type="button" onClick={() => { setDt(''); setTm(''); }} className="mt-1.5 text-xs text-muted hover:text-ink">Quitar fecha</button>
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
function Graph({ onEdit, defaultCatChange, filter, onMore }) {
  const { categories: allCats, tasks, subjects, settings, actions } = useStore();
  const now = useNow(60000);
  const live = useMemo(() => tasks.filter((t) => (t.status === 'todo' || t.status === 'planned') && t.category && passesFilter(t, filter, now)), [tasks, filter, now.getDate(), Math.floor(now.getTime() / 60000)]); // eslint-disable-line
  const showAll = !!settings.graphAll;
  const categories = useMemo(
    () => (showAll ? allCats : allCats.filter((c) => !isSport(c) && live.some((t) => t.category === c.id))),
    [allCats, live, showAll],
  );
  const pins = settings.graphPos || null;
  const g = useMemo(() => buildGraph(categories, live, now, pins, showAll, subjects), [categories, live, now.getDate(), pins, showAll, subjects]);

  const [exp, setExp] = useState(() => new Set()); // categorías desplegadas
  const [openSubs, setOpenSubs] = useState(() => new Set()); // subcategorías con sus tareas visibles
  const [openGrps, setOpenGrps] = useState(() => new Set()); // asignaturas con sus tareas visibles
  const [multi, setMulti] = useState(false); // «Expandir todo»: permite varias categorías abiertas a la vez
  const [focusSub, setFocusSub] = useState(null);
  const [hover, setHover] = useState(null);
  const [pop, setPop] = useState(null);
  const [dragPos, setDragPos] = useState(null); // { id, x, y } mientras se arrastra
  const [fitTick, setFitTick] = useState(0);
  const wrap = useRef(null);
  const svgRef = useRef(null);
  const dragRef = useRef(null);

  const posOf = useCallback((n) => (dragPos && dragPos.id === n.id ? dragPos : n), [dragPos]);
  const visible = useCallback(
    (n) => {
      if (n.kind === 'root' || n.kind === 'cat') return true;
      if (!exp.has(n.catId)) return false;
      if (n.kind === 'sub') return true;
      if (n.subId && !openSubs.has(n.subId)) return false;
      return !n.grpId || openGrps.has(n.grpId);
    },
    [exp, openSubs, openGrps],
  );
  const focusCat = focusSub ? g.byId[`sub:${focusSub}`]?.catId : null;
  const inFocus = (n) => !focusSub || n.id === 'root' || n.id === `cat:${focusCat}` || n.chain?.includes(`sub:${focusSub}`);

  // Encuadre: depende de qué está desplegado, no de dónde arrastras
  const fitKey = [[...exp].join(','), [...openSubs].join(','), [...openGrps].join(','), focusSub, showAll, fitTick, categories.map((c) => c.id).join(',')].join('|');
  const nodesRef = useRef(g);
  nodesRef.current = g;
  const visRef = useRef(visible);
  visRef.current = visible;
  const vbRef = useRef(null);
  const raf = useRef(0);
  const apply = (v) => svgRef.current?.setAttribute('viewBox', v.map((x) => x.toFixed(1)).join(' '));
  const animateTo = useCallback((target) => {
    const from = vbRef.current || target;
    const t0 = performance.now();
    cancelAnimationFrame(raf.current);
    const step = (t) => {
      const k = Math.min((t - t0) / 520, 1);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const v = from.map((a, i) => a + (target[i] - a) * e);
      vbRef.current = v;
      apply(v);
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => {
    const gr = nodesRef.current;
    let list = gr.nodes.filter((n) => visRef.current(n));
    if (focusSub) list = list.filter((n) => n.id === 'root' || n.id === `cat:${focusCat}` || n.chain?.includes(`sub:${focusSub}`));
    if (list.length) animateTo(toVB(extent(list), focusSub ? 60 : 80));
    return () => cancelAnimationFrame(raf.current);
  }, [fitKey]); // eslint-disable-line

  useEffect(() => { defaultCatChange(focusCat || (exp.size === 1 ? [...exp][0] : null)); }, [focusCat, exp]); // eslint-disable-line
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && setPop(null);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  // Zoom con la rueda (alrededor del cursor)
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      cancelAnimationFrame(raf.current);
      const v = vbRef.current || svg.viewBox.baseVal && [svg.viewBox.baseVal.x, svg.viewBox.baseVal.y, svg.viewBox.baseVal.width, svg.viewBox.baseVal.height];
      if (!v) return;
      const m = svg.getScreenCTM();
      if (!m) return;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(m.inverse());
      const f = Math.min(Math.max(Math.exp(e.deltaY * 0.0012), 0.7), 1.4);
      const w = Math.min(Math.max(v[2] * f, 160), 9000);
      const k = w / v[2];
      const nv = [p.x - (p.x - v[0]) * k, p.y - (p.y - v[1]) * k, w, v[3] * k];
      vbRef.current = nv;
      apply(nv);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const toSvg = (cx, cy) => {
    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = cx; pt.y = cy;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  };

  // Categoría: despliega subcategorías y todas sus tareas; otro clic la colapsa
  const toggleCat = (id) => {
    const subs = g.nodes.filter((n) => n.kind === 'sub' && n.catId === id).map((n) => n.subId);
    const opening = !exp.has(id);
    if (opening && !multi) {
      // Solo una categoría abierta: al abrir otra se pliega la anterior
      setExp(new Set([id]));
      setOpenSubs(new Set(subs));
      setOpenGrps(new Set());
      if (focusCat && focusCat !== id) setFocusSub(null);
      return;
    }
    setExp((s) => { const nx = new Set(s); if (opening) nx.add(id); else nx.delete(id); return nx; });
    setOpenSubs((s) => { const nx = new Set(s); subs.forEach((x) => (opening ? nx.add(x) : nx.delete(x))); return nx; });
    // Las asignaturas quedan plegadas al abrir (se ve cuántas tareas tiene cada una); se abren con un clic
    if (!opening) setOpenGrps((s) => { const nx = new Set(s); g.nodes.filter((n) => n.kind === 'grp' && n.catId === id).forEach((n) => nx.delete(n.id)); return nx; });
    if (!opening && focusCat === id) setFocusSub(null);
  };
  const toggleGrp = (n) => setOpenGrps((s) => { const nx = new Set(s); if (nx.has(n.id)) nx.delete(n.id); else nx.add(n.id); return nx; });
  const closeFocus = () => setFocusSub(null); // quita el opacado, la categoría sigue desplegada
  const toggleSub = (n) => {
    if (focusSub === n.subId) { closeFocus(); return; }
    setOpenSubs((s) => new Set(s).add(n.subId));
    setFocusSub(n.subId);
  };
  // Un nivel atrás: subcategoría → categoría → vista global
  const back = () => {
    if (focusSub) closeFocus();
    else if (exp.size) { setExp(new Set()); setOpenSubs(new Set()); setOpenGrps(new Set()); setMulti(false); }
  };
  const expandAll = () => { setMulti(true); setExp(new Set(categories.map((c) => c.id))); setOpenSubs(new Set(g.nodes.filter((n) => n.kind === 'sub').map((n) => n.subId))); setOpenGrps(new Set(g.nodes.filter((n) => n.kind === 'grp').map((n) => n.id))); setFocusSub(null); };
  const collapseAll = () => { setMulti(false); setExp(new Set()); setOpenSubs(new Set()); setOpenGrps(new Set()); setFocusSub(null); };
  const allOpen = categories.length > 0 && categories.every((c) => exp.has(c.id));
  const reset = () => { actions.setSettings({ graphPos: {} }); setFitTick((x) => x + 1); };

  const onNodeDown = (e, n) => {
    e.stopPropagation();
    svgRef.current.setPointerCapture(e.pointerId);
    const p = toSvg(e.clientX, e.clientY);
    dragRef.current = { kind: 'node', n, px: p.x, py: p.y, ox: n.x, oy: n.y, cx: e.clientX, cy: e.clientY, moved: false, ev: e };
  };
  const onBgDown = (e) => {
    if (e.target.closest?.('[data-hit]')) return;
    svgRef.current.setPointerCapture(e.pointerId);
    const v = vbRef.current || [0, 0, 1, 1];
    cancelAnimationFrame(raf.current);
    dragRef.current = { kind: 'pan', cx: e.clientX, cy: e.clientY, v0: [...v], scale: 1 / svgRef.current.getScreenCTM().a, moved: false };
  };
  const onMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.cx, e.clientY - d.cy) > 4) d.moved = true;
    if (!d.moved) return;
    if (d.kind === 'node') {
      const p = toSvg(e.clientX, e.clientY);
      setDragPos({ id: d.n.id, x: d.ox + p.x - d.px, y: d.oy + p.y - d.py });
      setPop(null);
    } else {
      const nv = [d.v0[0] - (e.clientX - d.cx) * d.scale, d.v0[1] - (e.clientY - d.cy) * d.scale, d.v0[2], d.v0[3]];
      vbRef.current = nv;
      apply(nv);
    }
  };
  const onUp = (e) => {
    const d = dragRef.current;
    dragRef.current = null;
    try { svgRef.current.releasePointerCapture(e.pointerId); } catch { /* ya liberado */ }
    if (!d) return;
    if (d.kind === 'node') {
      if (d.moved && dragPos) {
        actions.setSettings({ graphPos: { ...(settings.graphPos || {}), [d.n.id]: { x: Math.round(dragPos.x), y: Math.round(dragPos.y) } } });
        setDragPos(null);
      } else if (!d.moved) {
        if (d.n.kind === 'task') openPop(d.ev, d.n.task);
        else if (d.n.kind === 'sub') toggleSub(d.n);
        else if (d.n.kind === 'grp') toggleGrp(d.n);
        else if (d.n.kind === 'more') onMore({ catId: d.n.catId, subId: d.n.subId });
      }
    } else if (!d.moved) { setPop(null); back(); }
  };

  const hot = hover ? new Set(g.byId[hover]?.chain || [hover]) : null;
  const openPop = (e, task) => {
    const r = wrap.current.getBoundingClientRect();
    setPop({ task, x: Math.max(8, Math.min(e.clientX - r.left + 12, r.width - 230)), y: Math.max(8, Math.min(e.clientY - r.top + 12, r.height - 150)) });
  };
  const hasPins = pins && Object.keys(pins).length > 0;
  const focusNode = focusSub ? g.byId[`sub:${focusSub}`] : null;
  const catNode = focusCat ? g.byId[`cat:${focusCat}`] : null;
  const tbtn = 'rounded-lg border border-line bg-surface/90 px-3 py-1.5 text-xs text-muted hover:text-ink transition-colors';

  return (
    <div ref={wrap} className="relative h-full overflow-hidden rounded-2xl"
      style={{ backgroundImage: 'radial-gradient(rgb(var(--c-muted) / 0.22) 1px, transparent 1px)', backgroundSize: '22px 22px' }}>
      <svg ref={svgRef} viewBox="-400 -400 800 800" className="w-full h-full select-none touch-none" role="img" aria-label="Grafo de tareas"
        style={{ cursor: dragRef.current?.kind === 'pan' ? 'grabbing' : 'grab' }}
        onPointerDown={onBgDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <defs>
          <radialGradient id="rootg"><stop offset="0%" stopColor="#fb923c" /><stop offset="100%" stopColor="#ea580c" /></radialGradient>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" /></filter>
        </defs>
        {g.edges.map((e) => {
          const a = posOf(g.byId[e.from]), b = posOf(g.byId[e.to]);
          const nb = g.byId[e.to];
          const on = hot && e.chain.every((id) => hot.has(id));
          const vis = visible(nb);
          const dim = focusSub && !inFocus(nb) ? 0.18 : 1;
          return (
            <path key={e.to} d={curve(a, b, e.bend)} fill="none" stroke={e.color} strokeLinecap="round"
              strokeWidth={on ? 3 : 1.8} opacity={vis ? (hot ? (on ? 1 : 0.18) : 0.55) * dim : 0}
              style={{ transition: 'opacity .35s, stroke-width .25s', pointerEvents: 'none' }} />
          );
        })}
        {g.nodes.map((n) => {
          const p = posOf(n);
          const vis = visible(n);
          const dim = focusSub && !inFocus(n) ? 0.2 : 1;
          const inner = { opacity: vis ? dim : 0, transform: vis ? 'scale(1)' : 'scale(0.55)', transition: dragPos?.id === n.id ? 'none' : 'opacity .35s ease, transform .35s ease', pointerEvents: vis ? 'auto' : 'none' };
          if (n.kind === 'root') {
            return (
              <g key="root" data-hit style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); back(); }}>
                <circle r="84" fill={ORANGE} opacity="0.18" filter="url(#glow)" />
                <circle r="70" fill="none" stroke={ORANGE} opacity="0.25" />
                <circle r={n.r} fill="url(#rootg)" />
                <text textAnchor="middle" y="6" fontSize="17" fontWeight="700" fill="#fff" letterSpacing="1">TAREAS</text>
              </g>
            );
          }
          if (n.kind === 'cat') {
            const sel = exp.has(n.catId);
            return (
              <g key={n.id} data-hit transform={`translate(${p.x} ${p.y})`}>
                <g style={{ ...inner, cursor: 'pointer' }} onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)}
                  onClick={(e) => { e.stopPropagation(); toggleCat(n.catId); }}>
                  <circle r={n.r + 16} fill={n.color} opacity={sel || hover === n.id ? 0.3 : 0.14} filter="url(#glow)" style={{ transition: 'opacity .25s' }} />
                  <circle r={n.r} fill={n.color} fillOpacity={0.35} stroke={n.color} strokeWidth={sel ? 3 : 1.5} />
                  <text textAnchor="middle" y="1" fontSize="14" fontWeight="600" fill="currentColor">{n.label}</text>
                  <text textAnchor="middle" y="17" fontSize="10.5" fill="currentColor" opacity="0.65">{n.count} {n.count === 1 ? 'tarea' : 'tareas'}</text>
                </g>
              </g>
            );
          }
          if (n.kind === 'sub') {
            return (
              <g key={n.id} data-hit transform={`translate(${p.x} ${p.y})`}>
                <g style={{ ...inner, cursor: 'pointer' }} onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} onPointerDown={(e) => onNodeDown(e, n)}>
                  <rect x={-n.w / 2} y={-n.h / 2} width={n.w} height={n.h} rx={n.h / 2} fill={n.color} fillOpacity="0.22" stroke={n.color} strokeWidth={focusSub === n.subId ? 3 : 1.5} />
                  <text textAnchor="middle" y="4" fontSize="11.5" fontWeight="500" fill="currentColor">{n.label} <tspan opacity="0.6" fontSize="10">· {n.count}</tspan></text>
                </g>
              </g>
            );
          }
          if (n.kind === 'grp') {
            const isOpen = openGrps.has(n.id);
            return (
              <g key={n.id} data-hit transform={`translate(${p.x} ${p.y})`}>
                <g style={{ ...inner, cursor: 'pointer' }} onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} onPointerDown={(e) => onNodeDown(e, n)}>
                  <rect x={-n.w / 2} y={-n.h / 2} width={n.w} height={n.h} rx={n.h / 2} fill={n.color} fillOpacity={isOpen ? 0.3 : 0.12} stroke={n.color} strokeWidth={isOpen ? 2 : 1.2} strokeDasharray="4 3" />
                  <text textAnchor="middle" y="4" fontSize="11" fontWeight="500" fill="currentColor">{n.label} <tspan opacity="0.6" fontSize="10">· {n.count}</tspan></text>
                </g>
              </g>
            );
          }
          if (n.kind === 'more') {
            return (
              <g key={n.id} data-hit transform={`translate(${p.x} ${p.y})`}>
                <g style={{ ...inner, cursor: 'pointer' }} onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} onPointerDown={(e) => onNodeDown(e, n)}>
                  <rect x={-n.w / 2} y={-n.h / 2} width={n.w} height={n.h} rx={n.h / 2} fill="none" stroke={n.color} strokeOpacity="0.6" strokeWidth="1.2" strokeDasharray="2 3" />
                  <text textAnchor="middle" y="4" fontSize="10.5" fill="currentColor" opacity="0.75">{n.label}</text>
                </g>
              </g>
            );
          }
          const t = n.task;
          const on = hot?.has(n.id);
          return (
            <g key={n.id} data-hit transform={`translate(${p.x} ${p.y})`}>
              <g style={{ ...inner, cursor: 'grab' }} onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} onPointerDown={(e) => onNodeDown(e, n)}>
                <rect x={-n.w / 2} y={-n.h / 2} width={n.w} height={n.h} rx="9" fill="rgb(var(--c-surface))" stroke={on ? n.color : 'rgb(var(--c-line))'} strokeWidth={on ? 1.8 : 1}
                  style={{ filter: on ? `drop-shadow(0 0 7px ${n.color})` : 'none', transition: 'stroke .2s, filter .2s' }} />
                <circle cx={-n.w / 2 + 11} cy={n.meta ? -4 : 0} r="3.6" fill={n.color} />
                <text x={-n.w / 2 + 20} y={n.meta ? -1 : 4} fontSize="11.5" fill="currentColor">{t.title.length > 34 ? `${t.title.slice(0, 33)}…` : t.title}</text>
                {n.meta && <text x={-n.w / 2 + 20} y={12} fontSize="9.5" fill="currentColor" opacity="0.55">{n.meta}</text>}
              </g>
            </g>
          );
        })}
      </svg>

      <div className="absolute top-3 left-3 z-10 flex items-center gap-1 text-xs">
        <button onClick={collapseAll} className={`${tbtn} !px-2.5`}>TAREAS</button>
        {catNode && (<><span className="text-muted">›</span><button onClick={closeFocus} className={`${tbtn} !px-2.5`} style={{ color: catNode.color }}>{catNode.label}</button></>)}
        {focusNode && (<><span className="text-muted">›</span><span className={`${tbtn} !px-2.5 text-ink`}>{focusNode.label}</span></>)}
      </div>
      <div className="absolute top-3 right-3 z-10 flex gap-1.5">
        <button onClick={allOpen ? collapseAll : expandAll} className={tbtn}>{allOpen ? 'Colapsar todo' : 'Expandir todo'}</button>
        <button onClick={() => actions.setSettings({ graphAll: !showAll })} className={`${tbtn} ${showAll ? '!text-ink !border-red-500/50' : ''}`} title="Por defecto se ocultan Deporte y las categorías sin tareas activas">
          {showAll ? 'Todas las categorías' : 'Solo con tareas'}
        </button>
        <button onClick={reset} className={tbtn} title={hasPins ? 'Quitar posiciones guardadas y recolocar' : 'Recolocar y encuadrar'}>Reordenar</button>
      </div>
      {live.length === 0 && (
        <p className="absolute inset-x-0 bottom-6 text-center text-sm text-muted pointer-events-none">{filter === 'all' ? 'Aún no hay tareas con categoría. Pulsa N o «Nueva tarea».' : 'Ninguna tarea con este filtro. Cambia a «Todas» para ver el resto.'}</p>
      )}

      {pop && (
        <div className="absolute z-20 w-[220px] rounded-xl border border-line bg-surface shadow-2xl shadow-black/60 p-3 pop-in" style={{ left: pop.x, top: pop.y }} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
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
  const { tasks, settings, actions } = useStore();
  const filter = validFilter(settings.taskFilter);
  const [preset, setPreset] = useState(null); // { catId, subId } al venir de «+N más → ver en Lista»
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
            <button key={v} onClick={() => { setView(v); setPreset(null); }} className={`inline-flex items-center gap-1.5 px-3 py-1 text-sm rounded-[10px] transition-all duration-200 ${view === v ? 'bg-red-600/20 text-red-500 border border-red-500/40' : 'text-muted border border-transparent'}`}>
              <I size={14} /> {l}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-xl border border-line bg-surface p-0.5" role="group" aria-label="Filtro temporal">
          {TASK_FILTERS.map((f) => (
            <button key={f.v} onClick={() => actions.setSettings({ taskFilter: f.v })} className={`px-3 py-1 text-sm rounded-[10px] transition-all duration-200 ${filter === f.v ? 'bg-red-600/20 text-red-500 border border-red-500/40' : 'text-muted border border-transparent'}`}>
              {f.l}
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
          <Graph onEdit={(t) => setEditing(t)} defaultCatChange={onFocus} filter={filter} onMore={(p) => { setPreset(p); setView('list'); }} />
        ) : (
          <div className="h-full overflow-y-auto px-3"><TasksPage embedded filter={filter} preset={preset} onClearPreset={() => setPreset(null)} /></div>
        )}
        <NewTaskPanel open={panel} defaultCat={focusCat} onClose={() => setPanel(false)} />
      </div>
      {editing && <TaskEditor key={editing.id} task={editing} initialStart={null} onClose={() => setEditing(null)} />}
    </div>
  );
}
