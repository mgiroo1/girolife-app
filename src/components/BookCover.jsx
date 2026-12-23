// Portada minimalista generada (SVG, sin conexión): fondo oscuro con motivo naranja según el título.
// Si el libro tiene imagen propia (URL o archivo), se usa esa.
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export default function BookCover({ book, className = '' }) {
  if (book.cover) {
    return <img src={book.cover} alt={book.title} className={`object-cover rounded-md ${className}`} draggable={false} />;
  }
  const h = hash(book.title || '?');
  const variant = h % 4;
  const o = '#f97316';
  const words = (book.title || '').split(' ').slice(0, 4);
  return (
    <svg viewBox="0 0 120 170" className={`rounded-md ${className}`} role="img" aria-label={book.title}>
      <defs>
        <linearGradient id={`bg${h}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1c1917" /><stop offset="1" stopColor="#0c0a09" /></linearGradient>
      </defs>
      <rect width="120" height="170" fill={`url(#bg${h})`} />
      <rect x="0.5" y="0.5" width="119" height="169" fill="none" stroke={o} strokeOpacity="0.35" />
      {variant === 0 && [18, 30, 42, 54].map((r) => <circle key={r} cx="60" cy="68" r={r} fill="none" stroke={o} strokeOpacity={0.9 - r / 80} />)}
      {variant === 0 && <circle cx="60" cy="68" r="8" fill={o} />}
      {variant === 1 && Array.from({ length: 9 }, (_, i) => <circle key={i} cx="60" cy="68" r={6 + i * 6} fill="none" stroke={o} strokeOpacity="0.8" strokeDasharray={`${2 + (h % 3)} ${3 + i}`} />)}
      {variant === 2 && [0, 1, 2, 3, 4].map((i) => <path key={i} d={`M0 ${110 - i * 10} Q60 ${70 - i * 10 + (h % 20)} 120 ${100 - i * 10}`} fill="none" stroke={o} strokeOpacity={0.9 - i * 0.15} strokeWidth="2" />)}
      {variant === 3 && Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (_, c) => <rect key={`${r}${c}`} x={22 + c * 17} y={26 + r * 17} width="11" height="11" rx="2" fill={o} fillOpacity={((h >> (r * 5 + c)) & 1) ? 0.9 : 0.15} />))}
      {words.map((w, i) => (
        <text key={i} x="60" y={128 + i * 11} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fafaf9" letterSpacing="0.5">{w.toUpperCase().slice(0, 14)}</text>
      ))}
      {book.author && <text x="60" y="162" textAnchor="middle" fontSize="6" fill={o} letterSpacing="1">{book.author.toUpperCase().slice(0, 22)}</text>}
    </svg>
  );
}
