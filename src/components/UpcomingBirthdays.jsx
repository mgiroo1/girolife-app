import { useStore } from '../store/StoreProvider.jsx';
import { birthdayCountdown, upcomingBirthdays } from '../lib/social.js';

// Bloque de «Hoy»: cumpleaños de los próximos 14 días con cuenta atrás
export default function UpcomingBirthdays({ now, onOpen }) {
  const { people } = useStore();
  const list = upcomingBirthdays(people, now, 14);
  if (!list.length) return null;
  return (
    <button
      onClick={onOpen}
      className="w-full text-left rounded-2xl border border-line bg-surface p-3.5 space-y-1.5 active:scale-[0.99] transition-transform"
    >
      <h2 className="text-[11px] uppercase tracking-wider text-muted">Cumpleaños · próximos 14 días</h2>
      <ul className="space-y-1">
        {list.map((x) => (
          <li key={x.person.id} className="flex items-center gap-2 text-sm">
            <span className="flex-1 min-w-0 truncate">
              🎂 Cumple de {x.person.name}
              {x.age ? ` · ${x.age}` : ''}
            </span>
            <span className={`text-xs whitespace-nowrap ${x.days <= 1 ? 'text-red-500 font-semibold' : 'text-muted'}`}>
              {birthdayCountdown(x.days)}
            </span>
          </li>
        ))}
      </ul>
    </button>
  );
}
