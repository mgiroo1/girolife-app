// El Dictador: un huevo negro de ojos rojos que te mira mal.
// mood: 'neutral' | 'angry' | 'pleased'   ·   talking: mueve la boca   ·   mark: '?' | '!' sobre la cabeza
export default function DictatorMascot({ mood = 'neutral', size = 96, talking = false, mark = null, className = '' }) {
  const angry = mood === 'angry';
  const pleased = mood === 'pleased';
  return (
    <svg
      viewBox="0 0 120 150"
      width={size}
      height={size * 1.25}
      className={className}
      role="img"
      aria-label="El Dictador"
    >
      <defs>
        <radialGradient id="dmEgg" cx="38%" cy="28%" r="85%">
          <stop offset="0" stopColor="#4a4a52" />
          <stop offset="0.45" stopColor="#16161a" />
          <stop offset="1" stopColor="#050506" />
        </radialGradient>
      </defs>

      <ellipse cx="60" cy="144" rx="32" ry="4.5" fill="#000" opacity="0.35" />
      <path
        d="M60 6C92 6 112 56 112 92C112 124 90 144 60 144C30 144 8 124 8 92C8 56 28 6 60 6Z"
        fill="url(#dmEgg)"
        stroke="#27272a"
        strokeWidth="1.2"
      />
      <ellipse cx="38" cy="42" rx="6" ry="13" transform="rotate(-25 38 42)" fill="#fff" opacity="0.1" />

      {/* Ojos */}
      {pleased ? (
        <g className="eye-glow" fill="none" stroke="#ff1f1f" strokeWidth="4.5" strokeLinecap="round">
          <path d="M34 80Q44 70 54 80" />
          <path d="M66 80Q76 70 86 80" />
        </g>
      ) : (
        <>
          <g className="eye-glow">
            <ellipse cx="44" cy="78" rx="10" ry="7.5" fill="#ff1f1f" />
            <ellipse cx="76" cy="78" rx="10" ry="7.5" fill="#ff1f1f" />
          </g>
          <ellipse cx="44" cy="79" rx="1.8" ry="5" fill="#2b0000" />
          <ellipse cx="76" cy="79" rx="1.8" ry="5" fill="#2b0000" />
          {/* Cejas: cortan la parte alta del ojo */}
          <line
            x1={angry ? 32 : 33}
            y1={angry ? 64 : 67}
            x2={angry ? 55 : 56}
            y2={angry ? 76 : 70}
            stroke="#0a0a0c"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <line
            x1={angry ? 88 : 87}
            y1={angry ? 64 : 67}
            x2={angry ? 65 : 64}
            y2={angry ? 76 : 70}
            stroke="#0a0a0c"
            strokeWidth="9"
            strokeLinecap="round"
          />
        </>
      )}

      {/* Signo sobre la cabeza */}
      {mark && (
        <text
          x="60"
          y="56"
          textAnchor="middle"
          fontSize="32"
          fontWeight="800"
          fill="#ff3b3b"
          stroke="#0a0a0c"
          strokeWidth="3"
          paintOrder="stroke"
          className="eye-glow"
        >
          {mark}
        </text>
      )}

      {/* Boca */}
      {talking ? (
        <ellipse
          className="mouth-talk"
          cx="60"
          cy="110"
          rx="9"
          ry="6.5"
          fill="#1a0000"
          stroke="#7f1d1d"
          strokeWidth="2"
        />
      ) : pleased ? (
        <path d="M48 106Q60 116 74 104" fill="none" stroke="#7f1d1d" strokeWidth="3" strokeLinecap="round" />
      ) : angry ? (
        <path d="M46 113Q60 102 74 113" fill="none" stroke="#7f1d1d" strokeWidth="3" strokeLinecap="round" />
      ) : (
        <line x1="49" y1="110" x2="71" y2="110" stroke="#7f1d1d" strokeWidth="3" strokeLinecap="round" />
      )}
    </svg>
  );
}
