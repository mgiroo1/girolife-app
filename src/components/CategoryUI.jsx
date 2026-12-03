import { useStore } from '../store/StoreProvider.jsx';
import { PALETTE, resolveCat } from '../lib/categories.js';
import { Chip } from './ui.jsx';

// Etiqueta pequeña: «Deporte · Ping pong» (la subcategoría hereda el color del padre salvo que tenga uno propio)
export function CatTag({ cat, className = '' }) {
  if (!cat) return null;
  return (
    <span className={`rounded-full border px-2 py-0.5 ${cat.chip} ${className}`}>
      {cat.label}
      {cat.subLabel && <span className="opacity-75"> · {cat.subLabel}</span>}
    </span>
  );
}

// Categoría + subcategorías opcionales como chips rápidos debajo.
// value: { category, subcategory } · onChange recibe el mismo formato.
export function CategoryPicker({ category, subcategory, onChange, allowClear = true }) {
  const { categories } = useStore();
  const current = categories.find((c) => c.id === category);

  if (!categories.length) {
    return <p className="text-sm text-muted">No hay categorías. Créalas en Ajustes → Categorías.</p>;
  }

  const pickCat = (c) => {
    if (category === c.id) {
      if (allowClear) onChange({ category: null, subcategory: null });
      return;
    }
    onChange({ category: c.id, subcategory: null });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <Chip
            key={c.id}
            active={category === c.id}
            activeClass={PALETTE[c.color]?.chip || PALETTE.slate.chip}
            onClick={() => pickCat(c)}
          >
            {c.label}
          </Chip>
        ))}
      </div>
      {current && current.subs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pl-1">
          <span className="text-[11px] text-muted">Subcategoría</span>
          {current.subs.map((s) => {
            const p = PALETTE[s.color] || PALETTE[current.color] || PALETTE.slate;
            return (
              <Chip
                key={s.id}
                active={subcategory === s.id}
                activeClass={p.chip}
                className="!px-2.5 !py-1 !text-xs"
                onClick={() =>
                  onChange({ category: current.id, subcategory: subcategory === s.id ? null : s.id })
                }
              >
                {s.label}
              </Chip>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Filtro por categoría padre (al filtrar un padre se muestran también todas sus subcategorías).
// hidden: ids ocultos ('none' = sin categoría). Todo visible por defecto.
export function CategoryFilter({ hidden, setHidden, showNone = false }) {
  const { categories } = useStore();
  const toggle = (id) => setHidden((h) => (h.includes(id) ? h.filter((x) => x !== id) : [...h, id]));
  return (
    <div className="flex flex-wrap gap-2">
      {categories.map((c) => (
        <Chip
          key={c.id}
          active={!hidden.includes(c.id)}
          activeClass={PALETTE[c.color]?.chip || PALETTE.slate.chip}
          onClick={() => toggle(c.id)}
        >
          {c.label}
        </Chip>
      ))}
      {showNone && (
        <Chip active={!hidden.includes('none')} activeClass={PALETTE.slate.chip} onClick={() => toggle('none')}>
          Sin categoría
        </Chip>
      )}
    </div>
  );
}

export const isHidden = (hidden, item) => hidden.includes(item.category || 'none');

export { resolveCat };
