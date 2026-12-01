import { Lock } from 'lucide-react';
import { NAV_ITEMS } from '../components/Nav.jsx';
import DictatorMascot from '../components/DictatorMascot.jsx';

const BLURBS = {
  uni: 'Asignaturas, entregas, exámenes y horario de clases.',
  habits: 'Rachas diarias y seguimiento de hábitos.',
  gym: 'Rutinas, series, pesos y progresión.',
  social: 'Personas, quedadas y recordatorios de contacto.',
};

export default function ComingSoonPage({ id }) {
  const item = NAV_ITEMS.find((i) => i.id === id);
  const Icon = item?.icon || Lock;
  return (
    <div className="p-6 max-w-md mx-auto flex flex-col items-center text-center gap-3 py-20">
      <DictatorMascot size={80} mood="neutral" />
      <div className="flex items-center gap-2 text-muted">
        <Icon size={18} />
        <span className="text-lg font-semibold text-ink">{item?.label}</span>
      </div>
      <span className="text-[11px] uppercase tracking-wider border border-line rounded-full px-3 py-1 text-muted">
        Próximamente
      </span>
      <p className="text-sm text-muted">{BLURBS[id]}</p>
      <p className="text-xs text-muted">Primero cumple lo de la Fase 1.</p>
    </div>
  );
}
