import { useState } from 'react';
import { Copy, Plus, Share2, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { copyText, shareText } from '../services/share.js';
import { ConfirmButton, inputCls } from '../components/ui.jsx';

const fmtAt = (iso) =>
  iso ? new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
const joinNotes = (list) => list.map((n) => `- ${n.text}`).join('\n');

// Notas rápidas del móvil: se apuntan aquí y se pasan al PC copiando o compartiendo el texto.
export default function NotesPage() {
  const { notes, actions } = useStore();
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');

  const flash = (m) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 2500);
  };
  const add = () => {
    if (!text.trim()) return;
    actions.addNote(text);
    setText('');
  };
  const doCopy = async (t) => flash((await copyText(t)) ? 'Copiado' : 'No se pudo copiar');
  const doShare = async (t) => {
    const r = await shareText(t);
    if (r === 'copied') flash('Copiado (no hay menú de compartir)');
    else if (r === 'failed') flash('No se pudo compartir');
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl xl:max-w-6xl mx-auto space-y-4">
      <h1 className="text-xl font-semibold">Notas rápidas</h1>

      <div className="flex gap-2">
        <input
          className={inputCls}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder="Apunta algo para pasarlo al PC…"
          aria-label="Nueva nota"
        />
        <button onClick={add} disabled={!text.trim()} aria-label="Añadir nota" className="shrink-0 rounded-xl bg-red-600 text-white p-2.5 disabled:opacity-40">
          <Plus size={18} />
        </button>
      </div>

      {notes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => doShare(joinNotes(notes))} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-white px-3 py-2 text-sm">
            <Share2 size={15} /> Compartir todas
          </button>
          <button onClick={() => doCopy(joinNotes(notes))} className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-raised px-3 py-2 text-sm">
            <Copy size={15} /> Copiar todas
          </button>
          <span className="flex-1" />
          <ConfirmButton onConfirm={actions.clearNotes} icon={<Trash2 size={15} />} confirmLabel="¿Vaciar?">
            Vaciar
          </ConfirmButton>
        </div>
      )}
      {msg && <p className="text-sm text-emerald-500">{msg}</p>}

      {notes.length === 0 ? (
        <p className="text-sm text-muted text-center py-10">Sin notas. Lo que apuntes aquí lo pasas luego al PC con «Compartir» o «Copiar».</p>
      ) : (
        <ul className="space-y-2">
          {notes.map((n) => (
            <li key={n.id} className="rounded-2xl border border-line bg-surface p-3.5 flex items-start gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-sm break-words whitespace-pre-wrap">{n.text}</p>
                {n.at && <p className="text-[11px] text-muted mt-0.5">{fmtAt(n.at)}</p>}
              </div>
              <button onClick={() => doShare(n.text)} aria-label="Compartir nota" className="p-1.5 text-muted hover:text-ink">
                <Share2 size={16} />
              </button>
              <button onClick={() => doCopy(n.text)} aria-label="Copiar nota" className="p-1.5 text-muted hover:text-ink">
                <Copy size={16} />
              </button>
              <button onClick={() => actions.deleteNote(n.id)} aria-label="Borrar nota" className="p-1.5 text-muted hover:text-red-500">
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
