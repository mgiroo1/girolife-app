import { useEffect, useRef, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { Modal, inputCls } from './ui.jsx';

// Botón flotante (+) siempre visible. "Tarea rápida": escribes y se guarda en el Inbox.
//  - Enter: guarda y deja abierto para apuntar otra.
//  - Listo: guarda lo que haya escrito (si hay algo) y cierra.
export default function QuickCapture() {
  const { actions } = useStore();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(0);
  const ref = useRef(null);

  useEffect(() => {
    if (open) {
      setSaved(0);
      const t = setTimeout(() => ref.current?.focus(), 60);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [open]);

  const save = () => {
    const v = text.trim();
    if (!v) return false;
    actions.addInbox(v);
    setText('');
    setSaved((n) => n + 1);
    return true;
  };

  const onEnter = (e) => {
    e.preventDefault();
    if (save()) ref.current?.focus();
  };

  const finish = () => {
    save();
    setText('');
    setOpen(false);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Tarea rápida"
        className="fixed z-40 right-4 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] md:bottom-6 md:right-6 h-14 w-14 rounded-full bg-red-600 text-white shadow-lg shadow-red-900/40 flex items-center justify-center active:scale-95 transition-transform"
      >
        <Plus size={28} />
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Tarea rápida">
        <form onSubmit={onEnter} className="space-y-3">
          <input
            ref={ref}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onEnter(e);
            }}
            placeholder="lavar ropa, comprar pilas…"
            className={inputCls}
            enterKeyHint="done"
          />
          <div className="min-h-[24px] text-sm">
            {saved > 0 ? (
              <span className="text-emerald-500 flex items-center gap-1">
                <Check size={16} /> Guardada en el Inbox ({saved})
              </span>
            ) : (
              <span className="text-xs text-muted">
                Sin fecha ni categoría. Pulsa Listo (o Enter) para guardarla.
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={finish}
            className="w-full rounded-xl border-2 border-red-500 bg-red-600 text-white font-semibold py-3 active:scale-[0.99] transition-transform"
          >
            Listo
          </button>
        </form>
      </Modal>
    </>
  );
}
