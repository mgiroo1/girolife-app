import { useState } from 'react';
import { ChevronLeft, MessageCircle, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { uid } from '../services/storage.js';
import { useNow } from '../hooks/useNow.js';
import { localDateStamp } from '../lib/dates.js';
import {
  DEFAULT_GROUPS,
  MONTHS,
  REMIND_OPTIONS,
  contactLabel,
  daysSinceContact,
  groupsInUse,
  needsContact,
  nextBirthday,
} from '../lib/social.js';
import { Card, Chip, ConfirmButton, inputCls } from './ui.jsx';

const Section = ({ title, children }) => (
  <Card className="space-y-3">
    <h2 className="text-[11px] uppercase tracking-wider text-muted">{title}</h2>
    {children}
  </Card>
);

function AddLine({ placeholder, onAdd }) {
  const [v, setV] = useState('');
  const go = () => {
    if (!v.trim()) return;
    onAdd(v.trim());
    setV('');
  };
  return (
    <div className="flex gap-2">
      <input className={inputCls} value={v} maxLength={120} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} placeholder={placeholder} />
      <button onClick={go} aria-label="Añadir" className="shrink-0 rounded-xl bg-red-600 text-white p-2.5">
        <Plus size={18} />
      </button>
    </div>
  );
}

// Lista corta de chips (Le gusta / No le gusta)
function ChipList({ items, onChange, placeholder, tone }) {
  return (
    <>
      {items.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {items.map((t, i) => (
            <span key={`${t}-${i}`} className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm ${tone}`}>
              {t}
              <button onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Quitar ${t}`} className="opacity-70 hover:opacity-100">
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
      )}
      <AddLine placeholder={placeholder} onAdd={(t) => onChange([...items, t])} />
    </>
  );
}

export default function PersonView({ person, onBack }) {
  const { people, actions } = useStore();
  const now = useNow(60000);
  const set = (patch) => actions.savePerson({ id: person.id, ...patch });
  const b = person.birthday;
  const nb = nextBirthday(person, now);
  const since = daysSinceContact(person, now);
  const overdue = needsContact(person, now);
  const groups = [...new Set([...DEFAULT_GROUPS, ...groupsInUse(people)])];
  const [newGroup, setNewGroup] = useState('');
  const setBirthday = (patch) => {
    const next = { d: b?.d || null, m: b?.m || null, y: b?.y || null, ...patch };
    set({ birthday: next.d || next.m || next.y ? next : null });
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={onBack} aria-label="Volver a Social" className="p-1.5 -ml-1.5 rounded-lg text-muted hover:text-ink">
          <ChevronLeft size={22} />
        </button>
        <input
          className="flex-1 min-w-0 bg-transparent text-xl font-semibold focus:outline-none border-b border-transparent focus:border-red-500"
          value={person.name}
          maxLength={40}
          onChange={(e) => set({ name: e.target.value })}
          aria-label="Nombre"
        />
        <ConfirmButton
          onConfirm={() => {
            actions.deletePerson(person.id);
            onBack();
          }}
          icon={<Trash2 size={15} />}
          confirmLabel="¿Borrar?"
        >
          {''}
        </ConfirmButton>
      </div>

      <Section title="Grupo">
        <div className="flex flex-wrap gap-2">
          {groups.map((g) => (
            <Chip key={g} active={person.group === g} onClick={() => set({ group: person.group === g ? '' : g })}>
              {g}
            </Chip>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            className={inputCls}
            value={newGroup}
            maxLength={20}
            onChange={(e) => setNewGroup(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newGroup.trim()) {
                set({ group: newGroup.trim() });
                setNewGroup('');
              }
            }}
            placeholder="Otro grupo…"
          />
          <button
            onClick={() => {
              if (!newGroup.trim()) return;
              set({ group: newGroup.trim() });
              setNewGroup('');
            }}
            aria-label="Usar grupo"
            className="shrink-0 rounded-xl border border-line px-3 text-sm text-muted"
          >
            Usar
          </button>
        </div>
      </Section>

      <Section title="Cumpleaños">
        <div className="grid grid-cols-[1fr_1.4fr_1fr] gap-2">
          <select className={inputCls} value={b?.d || ''} onChange={(e) => setBirthday({ d: Number(e.target.value) || null })} aria-label="Día">
            <option value="">Día</option>
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select className={inputCls} value={b?.m || ''} onChange={(e) => setBirthday({ m: Number(e.target.value) || null })} aria-label="Mes">
            <option value="">Mes</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <input
            type="number"
            inputMode="numeric"
            min="1900"
            max={new Date().getFullYear()}
            className={inputCls}
            value={b?.y || ''}
            onChange={(e) => setBirthday({ y: Number(e.target.value) || null })}
            placeholder="Año"
            aria-label="Año (opcional)"
          />
        </div>
        {nb && (
          <p className="text-xs text-muted">
            🎂 {nb.days === 0 ? 'Es hoy' : nb.days === 1 ? 'Es mañana' : `Faltan ${nb.days} días`}
            {nb.age ? ` · cumple ${nb.age}` : ''}
          </p>
        )}
      </Section>

      <Section title="Contacto">
        <button
          onClick={() => set({ lastContact: localDateStamp(new Date()) })}
          className="w-full rounded-xl bg-red-600 text-white font-medium py-3 inline-flex items-center justify-center gap-2"
        >
          <MessageCircle size={17} /> Hablamos / Quedamos hoy
        </button>
        <p className={`text-sm ${overdue ? 'text-amber-500' : 'text-muted'}`}>
          {since == null ? 'Sin contacto registrado.' : `Último contacto: ${contactLabel(since).toLowerCase()}.`}
        </p>
        <div>
          <p className="text-xs text-muted mb-2">Recordarme si pasan…</p>
          <div className="flex flex-wrap gap-2">
            <Chip active={!person.remindDays} onClick={() => set({ remindDays: null })}>
              Nunca
            </Chip>
            {REMIND_OPTIONS.map((n) => (
              <Chip key={n} active={person.remindDays === n} onClick={() => set({ remindDays: n })}>
                {n} días
              </Chip>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Le gusta / Intereses">
        <ChipList items={person.likes} onChange={(likes) => set({ likes })} placeholder="Añadir (p. ej. el fútbol)" tone="border-emerald-500/40 text-emerald-500" />
      </Section>

      <Section title="No le gusta">
        <ChipList items={person.dislikes} onChange={(dislikes) => set({ dislikes })} placeholder="Añadir" tone="border-red-500/40 text-red-500" />
      </Section>

      <Section title="Ideas de regalo">
        {person.gifts.length > 0 && (
          <ul className="space-y-1.5">
            {person.gifts.map((g) => (
              <li key={g.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={g.bought}
                  onChange={() => set({ gifts: person.gifts.map((x) => (x.id === g.id ? { ...x, bought: !x.bought } : x)) })}
                  className="h-5 w-5 accent-red-600 shrink-0"
                  aria-label={`Comprado: ${g.text}`}
                />
                <span className={`flex-1 min-w-0 text-sm break-words ${g.bought ? 'line-through text-muted' : ''}`}>{g.text}</span>
                <button onClick={() => set({ gifts: person.gifts.filter((x) => x.id !== g.id) })} aria-label="Quitar idea" className="p-1 text-muted hover:text-red-500">
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <AddLine placeholder="Nueva idea de regalo" onAdd={(text) => set({ gifts: [...person.gifts, { id: uid(), text, bought: false }] })} />
      </Section>

      <Section title="Notas sueltas">
        {person.notes.length > 0 && (
          <ul className="space-y-2">
            {[...person.notes].reverse().map((n) => (
              <li key={n.id} className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm break-words">{n.text}</p>
                  {n.at && <p className="text-[11px] text-muted">{n.at.split('-').reverse().join('/')}</p>}
                </div>
                <button onClick={() => set({ notes: person.notes.filter((x) => x.id !== n.id) })} aria-label="Quitar nota" className="p-1 text-muted hover:text-red-500">
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <AddLine placeholder="Apunta algo rápido" onAdd={(text) => set({ notes: [...person.notes, { id: uid(), text, at: localDateStamp(new Date()) }] })} />
      </Section>
    </div>
  );
}
