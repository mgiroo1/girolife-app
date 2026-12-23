// Categorías dinámicas: paleta, valores por defecto y utilidades puras (sin React ni localStorage).
// Las clases de Tailwind van completas porque necesita ver los strings enteros para generarlas.
export const PALETTE = {
  sky: {
    name: 'Azul',
    chip: 'bg-sky-500/15 text-sky-500 border-sky-500/40',
    dot: 'bg-sky-500',
    block: 'bg-sky-500/20 border-sky-500',
    fixed: 'bg-sky-500/10 border-sky-500/60',
  },
  violet: {
    name: 'Violeta',
    chip: 'bg-violet-500/15 text-violet-500 border-violet-500/40',
    dot: 'bg-violet-500',
    block: 'bg-violet-500/20 border-violet-500',
    fixed: 'bg-violet-500/10 border-violet-500/60',
  },
  emerald: {
    name: 'Verde',
    chip: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40',
    dot: 'bg-emerald-500',
    block: 'bg-emerald-500/20 border-emerald-500',
    fixed: 'bg-emerald-500/10 border-emerald-500/60',
  },
  amber: {
    name: 'Ámbar',
    chip: 'bg-amber-500/15 text-amber-500 border-amber-500/40',
    dot: 'bg-amber-500',
    block: 'bg-amber-500/20 border-amber-500',
    fixed: 'bg-amber-500/10 border-amber-500/60',
  },
  rose: {
    name: 'Rosa',
    chip: 'bg-rose-500/15 text-rose-500 border-rose-500/40',
    dot: 'bg-rose-500',
    block: 'bg-rose-500/20 border-rose-500',
    fixed: 'bg-rose-500/10 border-rose-500/60',
  },
  orange: {
    name: 'Naranja',
    chip: 'bg-orange-500/15 text-orange-500 border-orange-500/40',
    dot: 'bg-orange-500',
    block: 'bg-orange-500/20 border-orange-500',
    fixed: 'bg-orange-500/10 border-orange-500/60',
  },
  teal: {
    name: 'Turquesa',
    chip: 'bg-teal-500/15 text-teal-500 border-teal-500/40',
    dot: 'bg-teal-500',
    block: 'bg-teal-500/20 border-teal-500',
    fixed: 'bg-teal-500/10 border-teal-500/60',
  },
  pink: {
    name: 'Fucsia',
    chip: 'bg-pink-500/15 text-pink-500 border-pink-500/40',
    dot: 'bg-pink-500',
    block: 'bg-pink-500/20 border-pink-500',
    fixed: 'bg-pink-500/10 border-pink-500/60',
  },
  lime: {
    name: 'Lima',
    chip: 'bg-lime-500/15 text-lime-500 border-lime-500/40',
    dot: 'bg-lime-500',
    block: 'bg-lime-500/20 border-lime-500',
    fixed: 'bg-lime-500/10 border-lime-500/60',
  },
  indigo: {
    name: 'Índigo',
    chip: 'bg-indigo-500/15 text-indigo-500 border-indigo-500/40',
    dot: 'bg-indigo-500',
    block: 'bg-indigo-500/20 border-indigo-500',
    fixed: 'bg-indigo-500/10 border-indigo-500/60',
  },
  yellow: {
    name: 'Amarillo',
    chip: 'bg-yellow-400/15 text-yellow-400 border-yellow-400/40',
    dot: 'bg-yellow-400',
    block: 'bg-yellow-400/20 border-yellow-400',
    fixed: 'bg-yellow-400/10 border-yellow-400/60',
  },
  navy: {
    name: 'Azul oscuro',
    chip: 'bg-blue-800/25 text-blue-400 border-blue-700/60',
    dot: 'bg-blue-700',
    block: 'bg-blue-800/30 border-blue-700',
    fixed: 'bg-blue-800/15 border-blue-700/60',
  },
  maroon: {
    name: 'Rojo oscuro',
    chip: 'bg-red-800/25 text-red-400 border-red-700/60',
    dot: 'bg-red-800',
    block: 'bg-red-800/30 border-red-700',
    fixed: 'bg-red-800/15 border-red-700/60',
  },
  white: {
    name: 'Blanco',
    chip: 'bg-zinc-200/15 text-ink border-zinc-300/60',
    dot: 'bg-white border border-zinc-400',
    block: 'bg-zinc-200/25 border-zinc-300',
    fixed: 'bg-zinc-200/15 border-zinc-300/60',
  },
  black: {
    name: 'Negro',
    chip: 'bg-black/30 text-ink border-zinc-500/70',
    dot: 'bg-black border border-zinc-500',
    block: 'bg-zinc-900/60 border-zinc-500',
    fixed: 'bg-zinc-900/40 border-zinc-500/70',
  },
  slate: {
    name: 'Gris',
    chip: 'bg-slate-500/15 text-slate-500 border-slate-500/40',
    dot: 'bg-slate-500',
    block: 'bg-slate-500/20 border-slate-500',
    fixed: 'bg-slate-500/10 border-slate-500/60',
  },
};
export const PALETTE_KEYS = Object.keys(PALETTE);

// Estructura: [{ id, label, color, subs: [{ id, label, color|null }] }]  (color de sub null = hereda)
export const defaultCategories = () => [
  {
    id: 'uni',
    label: 'Uni',
    color: 'sky',
    subs: [
      { id: 'uni-estudio', label: 'Estudio', color: null },
      { id: 'uni-lab', label: 'Lab', color: null },
      { id: 'uni-examen', label: 'Examen', color: null },
    ],
  },
  { id: 'personal', label: 'Personal', color: 'violet', subs: [] },
  {
    id: 'deporte',
    label: 'Deporte',
    color: 'emerald',
    subs: [
      { id: 'deporte-gym', label: 'Gym', color: null },
      { id: 'deporte-pingpong', label: 'Ping pong', color: null },
    ],
  },
  { id: 'social', label: 'Social', color: 'amber', subs: [] },
];

// Datos antiguos (v1.3 y anteriores) usaban la categoría 'gym': ahora es Deporte · Gym.
export const migrateLegacyCategory = (item) =>
  item && item.category === 'gym' ? { ...item, category: 'deporte', subcategory: 'deporte-gym' } : item;

// Devuelve null si no hay categoría (o ya no existe). Si existe: etiquetas + clases de color.
export function resolveCat(categories, categoryId, subId) {
  const c = (categories || []).find((x) => x.id === categoryId);
  if (!c) return null;
  const s = subId ? c.subs.find((x) => x.id === subId) : null;
  const p = PALETTE[s?.color] || PALETTE[c.color] || PALETTE.slate;
  return {
    id: c.id,
    label: c.label,
    subId: s ? s.id : null,
    subLabel: s ? s.label : null,
    full: s ? c.label + ' · ' + s.label : c.label,
    chip: p.chip,
    dot: p.dot,
    block: p.block,
    fixed: p.fixed,
  };
}

// Garantiza que todo lo que apunta a una categoría/subcategoría existe; si no, 'Sin categoría'.
export function sanitizeRefs(item, categories) {
  if (!item) return item;
  const c = categories.find((x) => x.id === item.category);
  const category = c ? c.id : null;
  const sub = c && item.subcategory && c.subs.some((s) => s.id === item.subcategory) ? item.subcategory : null;
  if (category === (item.category ?? null) && sub === (item.subcategory ?? null)) return item;
  return { ...item, category, subcategory: sub };
}

// Color real (hex) de cada color de la paleta, para dibujos SVG (grafo de tareas)
export const COLOR_HEX = {
  sky: '#0ea5e9', violet: '#8b5cf6', emerald: '#10b981', amber: '#f59e0b', rose: '#f43f5e', orange: '#f97316',
  teal: '#14b8a6', pink: '#ec4899', lime: '#84cc16', indigo: '#6366f1', yellow: '#eab308', navy: '#3b5bdb',
  maroon: '#be123c', white: '#e5e7eb', black: '#52525b', slate: '#6b7fb3',
};
export const hexOf = (key) => COLOR_HEX[key] || COLOR_HEX.slate;
