import { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { PALETTE, PALETTE_KEYS } from '../lib/categories.js';
import { Card, ConfirmButton, inputCls } from './ui.jsx';

function ColorDots({ value, onChange, allowInherit = false }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {allowInherit && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className={`h-7 px-2 rounded-full border text-xs ${
            value == null ? 'border-red-500 text-red-500' : 'border-line text-muted'
          }`}
        >
          Heredar
        </button>
      )}
      {PALETTE_KEYS.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onChange(k)}
          aria-label={PALETTE[k].name}
          title={PALETTE[k].name}
          className={`h-7 w-7 rounded-full ${PALETTE[k].dot} flex items-center justify-center ${
            value === k ? 'ring-2 ring-offset-2 ring-offset-surface ring-ink' : ''
          }`}
        >
          {value === k && <Check size={14} className="text-white mix-blend-difference" />}
        </button>
      ))}
    </div>
  );
}

// Formulario en línea para crear/editar una categoría o una subcategoría
function InlineForm({ initial, isSub, onSave, onCancel }) {
  const [label, setLabel] = useState(initial?.label || '');
  const [color, setColor] = useState(initial ? initial.color : isSub ? null : 'sky');
  const ok = label.trim().length > 0;
  const save = () => ok && onSave({ label: label.trim(), color });
  return (
    <div className="rounded-xl border border-line bg-raised p-3 space-y-3">
      <input
        autoFocus
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && save()}
        placeholder={isSub ? 'Nombre de la subcategoría' : 'Nombre de la categoría'}
        className={inputCls}
      />
      <ColorDots value={color} onChange={setColor} allowInherit={isSub} />
      <div className="flex gap-2">
        <button
          onClick={save}
          disabled={!ok}
          className="flex-1 rounded-xl bg-red-600 text-white text-sm font-medium py-2 disabled:opacity-40"
        >
          Guardar
        </button>
        <button onClick={onCancel} className="rounded-xl border border-line px-3 py-2 text-sm text-muted">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

export default function CategoriesManager() {
  const { categories, tasks, fixed, actions } = useStore();
  // editing: null | { kind: 'cat'|'sub', catId?, id? }  (id ausente = crear)
  const [editing, setEditing] = useState(null);
  const same = (e, kind, catId, id) => e && e.kind === kind && (e.catId ?? null) === (catId ?? null) && (e.id ?? null) === (id ?? null);

  const usage = (catId, subId) => {
    const hit = (x) => x.category === catId && (subId ? x.subcategory === subId : true);
    return tasks.filter(hit).length + fixed.filter(hit).length;
  };

  return (
    <Card className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold">Categorías</h2>
        <p className="text-xs text-muted mt-0.5">
          Si borras una categoría, sus tareas pasan al Inbox y sus bloques a «Sin categoría». Si borras una
          subcategoría, lo que la usaba se queda en la categoría padre.
        </p>
      </div>

      <ul className="space-y-3">
        {categories.map((c) => {
          const n = usage(c.id);
          return (
            <li key={c.id} className="rounded-xl border border-line p-3 space-y-2">
              {same(editing, 'cat', null, c.id) ? (
                <InlineForm
                  initial={c}
                  onSave={({ label, color }) => {
                    actions.saveCategory({ id: c.id, label, color });
                    setEditing(null);
                  }}
                  onCancel={() => setEditing(null)}
                />
              ) : (
                <div className="flex items-center gap-2">
                  <span className={`h-3 w-3 rounded-full shrink-0 ${(PALETTE[c.color] || PALETTE.slate).dot}`} />
                  <span className="flex-1 min-w-0 truncate font-medium text-sm">{c.label}</span>
                  <span className="text-xs text-muted">{n} en uso</span>
                  <button
                    onClick={() => setEditing({ kind: 'cat', id: c.id })}
                    aria-label={`Editar ${c.label}`}
                    className="p-1.5 rounded-lg text-muted hover:text-ink"
                  >
                    <Pencil size={15} />
                  </button>
                  <ConfirmButton
                    icon={<Trash2 size={14} />}
                    confirmLabel={n ? `¿Reasignar ${n}?` : '¿Borrar?'}
                    onConfirm={() => actions.deleteCategory(c.id)}
                    className="!px-2 !py-1.5"
                  >
                    <span className="sr-only">Borrar {c.label}</span>
                  </ConfirmButton>
                </div>
              )}

              <ul className="pl-5 space-y-1.5">
                {c.subs.map((s) => {
                  const sn = usage(c.id, s.id);
                  const p = PALETTE[s.color] || PALETTE[c.color] || PALETTE.slate;
                  return (
                    <li key={s.id}>
                      {same(editing, 'sub', c.id, s.id) ? (
                        <InlineForm
                          isSub
                          initial={s}
                          onSave={({ label, color }) => {
                            actions.saveSub(c.id, { id: s.id, label, color });
                            setEditing(null);
                          }}
                          onCancel={() => setEditing(null)}
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${p.dot}`} />
                          <span className="flex-1 min-w-0 truncate text-sm">{s.label}</span>
                          <span className="text-xs text-muted">{sn} en uso</span>
                          <button
                            onClick={() => setEditing({ kind: 'sub', catId: c.id, id: s.id })}
                            aria-label={`Editar ${s.label}`}
                            className="p-1.5 rounded-lg text-muted hover:text-ink"
                          >
                            <Pencil size={14} />
                          </button>
                          <ConfirmButton
                            icon={<Trash2 size={13} />}
                            confirmLabel="¿Borrar?"
                            onConfirm={() => actions.deleteSub(c.id, s.id)}
                            className="!px-2 !py-1.5"
                          >
                            <span className="sr-only">Borrar {s.label}</span>
                          </ConfirmButton>
                        </div>
                      )}
                    </li>
                  );
                })}
                <li>
                  {same(editing, 'sub', c.id, null) ? (
                    <InlineForm
                      isSub
                      onSave={({ label, color }) => {
                        actions.saveSub(c.id, { label, color });
                        setEditing(null);
                      }}
                      onCancel={() => setEditing(null)}
                    />
                  ) : (
                    <button
                      onClick={() => setEditing({ kind: 'sub', catId: c.id })}
                      className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink"
                    >
                      <Plus size={13} /> Subcategoría
                    </button>
                  )}
                </li>
              </ul>
            </li>
          );
        })}
      </ul>

      {same(editing, 'cat', null, null) ? (
        <InlineForm
          onSave={({ label, color }) => {
            actions.saveCategory({ label, color });
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <button
          onClick={() => setEditing({ kind: 'cat' })}
          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-raised px-3 py-2 text-sm"
        >
          <Plus size={15} /> Nueva categoría
        </button>
      )}
    </Card>
  );
}
