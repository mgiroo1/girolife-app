import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { uid } from '../services/storage.js';
import { DEFAULT_GROUPS, contactLabel, daysSinceContact, fmtBirthday, groupsInUse, needsContact, newPerson } from '../lib/social.js';
import { Chip, Modal, inputCls } from '../components/ui.jsx';
import PersonView from '../components/PersonView.jsx';

export default function SocialPage() {
  const { people, actions } = useStore();
  const now = useNow(60000);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [newGroup, setNewGroup] = useState('');

  const groups = useMemo(() => groupsInUse(people), [people]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return people
      .filter((p) => (!group || p.group === group) && (!t || p.name.toLowerCase().includes(t)))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [people, q, group]);

  const open = people.find((p) => p.id === openId);
  if (open) return <PersonView person={open} onBack={() => setOpenId(null)} />;

  const create = () => {
    if (!name.trim()) return;
    const p = newPerson(uid(), name.trim(), newGroup);
    actions.savePerson(p);
    setAdding(false);
    setName('');
    setNewGroup('');
    setOpenId(p.id);
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Social</h1>
        <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-white px-3 py-1.5 text-sm">
          <Plus size={15} /> Persona
        </button>
      </div>

      {people.length > 0 && (
        <>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className={`${inputCls} !pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" aria-label="Buscar persona" />
          </div>
          {groups.length > 0 && (
            <div className="flex gap-2 overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <Chip active={!group} onClick={() => setGroup(null)} className="shrink-0 whitespace-nowrap">
                Todos
              </Chip>
              {groups.map((g) => (
                <Chip key={g} active={group === g} onClick={() => setGroup(group === g ? null : g)} className="shrink-0 whitespace-nowrap">
                  {g}
                </Chip>
              ))}
            </div>
          )}
        </>
      )}

      {people.length === 0 && <p className="text-sm text-muted text-center py-10">Aún no hay nadie. Añade a tus amigos, familia y gente de la uni.</p>}
      {people.length > 0 && list.length === 0 && <p className="text-sm text-muted text-center py-6">Sin resultados.</p>}

      <ul className="space-y-2">
        {list.map((p) => {
          const since = daysSinceContact(p, now);
          const overdue = needsContact(p, now);
          return (
            <li key={p.id}>
              <button
                onClick={() => setOpenId(p.id)}
                className="w-full text-left rounded-2xl border border-line bg-surface px-3.5 py-3 flex items-center gap-3 active:scale-[0.99] transition-transform"
              >
                <span className="h-9 w-9 shrink-0 rounded-full bg-red-600/15 text-red-500 font-bold flex items-center justify-center">
                  {(p.name.trim()[0] || '?').toUpperCase()}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-medium truncate">{p.name || 'Sin nombre'}</span>
                  <span className="block text-xs text-muted truncate">
                    {[p.group, p.birthday ? `🎂 ${fmtBirthday(p.birthday)}` : ''].filter(Boolean).join(' · ') || 'Sin datos'}
                  </span>
                </span>
                {since != null && (
                  <span className={`text-[11px] whitespace-nowrap ${overdue ? 'text-amber-500 font-medium' : 'text-muted'}`}>{contactLabel(since)}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <Modal open={adding} onClose={() => setAdding(false)} title="Nueva persona">
        <div className="space-y-3">
          <input
            className={inputCls}
            value={name}
            maxLength={40}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && create()}
            placeholder="Nombre"
          />
          <div className="flex flex-wrap gap-2">
            {[...new Set([...DEFAULT_GROUPS, ...groups])].map((g) => (
              <Chip key={g} active={newGroup === g} onClick={() => setNewGroup(newGroup === g ? '' : g)}>
                {g}
              </Chip>
            ))}
          </div>
          <button onClick={create} disabled={!name.trim()} className="w-full rounded-xl bg-red-600 text-white font-medium py-3 disabled:opacity-40">
            Crear ficha
          </button>
        </div>
      </Modal>
    </div>
  );
}
