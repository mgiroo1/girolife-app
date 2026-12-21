import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export const inputCls =
  'w-full rounded-xl bg-raised border border-line px-3 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:border-red-500 shadow-[inset_0_1px_3px_rgb(0_0_0/0.35)]';

export function Chip({
  active,
  onClick,
  children,
  className = '',
  activeClass = 'bg-red-600 border-red-600 text-white',
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
        active ? activeClass : 'bg-raised border-line text-muted hover:text-ink'
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function Segmented({ value, onChange, options }) {
  return (
    <div className="inline-flex rounded-xl border border-line bg-raised p-0.5">
      {options.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          className={`px-3 py-1 text-sm rounded-[10px] transition-colors ${
            value === o.v ? 'bg-red-600 text-white' : 'text-muted'
          }`}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label, desc }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full flex items-center gap-3 rounded-xl border border-line bg-raised px-3 py-3 text-left"
    >
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        {desc && <span className="block text-xs text-muted mt-0.5">{desc}</span>}
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-red-600' : 'bg-line'}`}>
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`}
        />
      </span>
    </button>
  );
}

export function Field({ label, children }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-muted mb-1.5">{label}</div>
      {children}
    </div>
  );
}

// Botón de doble toque: el primero arma, el segundo confirma (se desarma a los 3 s)
export function ConfirmButton({ onConfirm, children, confirmLabel = '¿Seguro?', className = '', icon }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const click = () => {
    if (armed) {
      clearTimeout(timer.current);
      setArmed(false);
      onConfirm();
    } else {
      setArmed(true);
      timer.current = setTimeout(() => setArmed(false), 3000);
    }
  };
  return (
    <button
      type="button"
      onClick={click}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm border ${
        armed ? 'bg-red-600 border-red-600 text-white' : 'border-line text-muted hover:text-red-500'
      } ${className}`}
    >
      {icon}
      {armed ? confirmLabel : children}
    </button>
  );
}

export function Card({ className = '', children }) {
  return <div className={`rounded-2xl border border-line bg-surface p-4 ${className}`}>{children}</div>;
}

// Hoja inferior en móvil, diálogo centrado en pantallas grandes
export function Modal({ open, onClose, title, children, wide = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  // En un portal a <body>: así queda centrado en la ventana aunque un ancestro tenga transform/animación
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="backdrop-in absolute inset-0 bg-black/70" onClick={onClose} />
      <div
        className={`modal-in relative w-full ${wide === 'xl' ? 'md:max-w-3xl' : wide ? 'md:max-w-2xl' : 'md:max-w-md'} max-h-[90dvh] overflow-y-auto rounded-t-2xl md:rounded-2xl bg-surface border border-line safe-bottom`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 bg-surface border-b border-line">
          <h2 className="font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Cerrar" className="p-1 text-muted hover:text-ink">
            <X size={20} />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
