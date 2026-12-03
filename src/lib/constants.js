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
