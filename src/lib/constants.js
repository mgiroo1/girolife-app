// Clases completas (Tailwind necesita ver los strings enteros para generarlas)
export const CATEGORIES = {
  uni: {
    label: 'Uni',
    chip: 'bg-sky-500/15 text-sky-500 border-sky-500/40',
    dot: 'bg-sky-500',
    block: 'bg-sky-500/20 border-sky-500',
    fixed: 'bg-sky-500/10 border-sky-500/60',
  },
  personal: {
    label: 'Personal',
    chip: 'bg-violet-500/15 text-violet-500 border-violet-500/40',
    dot: 'bg-violet-500',
    block: 'bg-violet-500/20 border-violet-500',
    fixed: 'bg-violet-500/10 border-violet-500/60',
  },
  gym: {
    label: 'Gym',
    chip: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40',
    dot: 'bg-emerald-500',
    block: 'bg-emerald-500/20 border-emerald-500',
    fixed: 'bg-emerald-500/10 border-emerald-500/60',
  },
  social: {
    label: 'Social',
    chip: 'bg-amber-500/15 text-amber-500 border-amber-500/40',
    dot: 'bg-amber-500',
    block: 'bg-amber-500/20 border-amber-500',
    fixed: 'bg-amber-500/10 border-amber-500/60',
  },
};
export const CATEGORY_KEYS = Object.keys(CATEGORIES);

export const DURATIONS = [
  { v: 5, l: '5 min' },
  { v: 15, l: '15 min' },
  { v: 30, l: '30 min' },
  { v: 60, l: '1 h' },
  { v: 120, l: '2 h' },
];

export const PRIORITIES = [
  { v: 1, l: 'Alta' },
  { v: 2, l: 'Media' },
  { v: 3, l: 'Baja' },
];

export const REASONS = ['Pereza', 'Imprevisto', 'Me faltó tiempo', 'Se me olvidó'];

export const DEFAULT_BLOCK_MIN = 30; // alto visual en el calendario si no hay duración
export const STALE_MS = 24 * 60 * 60 * 1000; // 24 h en el Inbox = aviso
