// English › Writings: lógica pura (tipos, estados, contadores e imagen del enunciado)
export const WRITING_TYPES = [
  { id: 'essay', label: 'Essay' },
  { id: 'email', label: 'Email / Letter' },
  { id: 'review', label: 'Review' },
  { id: 'report', label: 'Report' },
  { id: 'article', label: 'Article' },
  { id: 'story', label: 'Story' },
  { id: 'other', label: 'Otros' },
];
export const WRITING_STATUS = [
  { id: 'draft', label: 'Borrador' },
  { id: 'done', label: 'Hecho' },
  { id: 'corrected', label: 'Corregido' },
];
export const WORD_PRESETS = [
  { id: 'b2', label: 'B2 · 140–190', min: 140, max: 190 },
  { id: 'c1', label: 'C1 · 220–260', min: 220, max: 260 },
];
export const typeOf = (id) => WRITING_TYPES.find((t) => t.id === id) || WRITING_TYPES[WRITING_TYPES.length - 1];
export const statusOf = (id) => WRITING_STATUS.find((s) => s.id === id) || WRITING_STATUS[0];

// Palabras = grupos de caracteres separados por espacios/saltos (los espacios sueltos y líneas vacías no cuentan)
export const countWords = (text) => {
  const t = String(text || '').trim();
  return t ? t.split(/\s+/).length : 0;
};
export const countChars = (text) => String(text || '').length;
export const countParagraphs = (text) => String(text || '').split(/\n\s*\n/).filter((p) => p.trim()).length;

// 'none' (sin objetivo) | 'low' (por debajo del mínimo) | 'ok' | 'high' (por encima del máximo)
export function rangeState(words, min, max) {
  const lo = Number(min) || 0;
  const hi = Number(max) || 0;
  if (!lo && !hi) return 'none';
  if (lo && words < lo) return 'low';
  if (hi && words > hi) return 'high';
  return 'ok';
}

export const newWriting = (id, today) => ({
  id, title: '', type: 'essay', date: today, status: 'draft', min: '', max: '', grade: '',
  prompt: '', image: '', text: '', feedback: '', createdAt: new Date().toISOString(),
});

// Limpieza al leer datos (copias antiguas sin `writings` o con campos que faltan)
export function cleanWriting(w) {
  return {
    ...w,
    title: String(w.title || ''),
    type: WRITING_TYPES.some((t) => t.id === w.type) ? w.type : 'other',
    status: WRITING_STATUS.some((s) => s.id === w.status) ? w.status : 'draft',
    date: typeof w.date === 'string' ? w.date : '',
    min: w.min === '' || w.min == null ? '' : Number(w.min) || '',
    max: w.max === '' || w.max == null ? '' : Number(w.max) || '',
    grade: String(w.grade || ''),
    prompt: String(w.prompt || ''),
    image: typeof w.image === 'string' ? w.image : '',
    text: String(w.text || ''),
    feedback: String(w.feedback || ''),
  };
}

// Redimensiona (máx. 1200 px de ancho) y comprime a JPEG antes de guardar en localStorage
export function compressImage(file, maxW = 1200, quality = 0.75) {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onerror = () => resolve('');
    r.onload = () => {
      const img = new Image();
      img.onerror = () => resolve('');
      img.onload = () => {
        const k = Math.min(1, maxW / img.width);
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; // las capturas con transparencia no quedan negras al pasar a JPEG
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
