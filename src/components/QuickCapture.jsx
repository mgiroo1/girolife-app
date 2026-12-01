import { useEffect, useRef, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { Modal, inputCls } from './ui.jsx';

// Botón flotante (+) siempre visible + input mínimo. Enter guarda en el Inbox.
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

  const submit = (e) => {
    e.preventDefault();
    const v = text.trim();
    if (!v) return;
    actions.addInbox(v);
    setText('');
    setSaved((n) => n + 1);
    ref.current?.focus();
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Captura rápida"
        className="fixed z-40 right-4 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] md:bottom-6 md:right-6 h-14 w-14 rounded-full bg-red-600 text-white shadow-lg shadow-red-900/40 flex items-center justify-center active:scale-95 transition-transform"
      >
        <Plus size={28} />
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Captura rápida">
        <form onSubmit={submit} className="space-y-3">
          <input
            ref={ref}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="lavar ropa, comprar pilas…  (Enter para guardar)"
            className={inputCls}
            enterKeyHint="done"
          />
          <div className="flex items-center justify-between min-h-[24px]">
            {saved > 0 ? (
              <span className="text-sm text-emerald-500 flex items-center gap-1">
                <Check size={16} /> Guardado en el Inbox ({saved})
              </span>
            ) : (
              <span className="text-xs text-muted">Sin fecha ni categoría. Ya lo clasificarás.</span>
            )}
            <button type="button" onClick={() => setOpen(false)} className="text-sm text-muted hover:text-ink">
              Listo
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
