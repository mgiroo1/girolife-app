import { useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { PALETTE, PALETTE_KEYS } from '../lib/categories.js';
import { TERMS, academicYear, courseOptions } from '../lib/uni.js';
import { ConfirmButton, Field, Modal, inputCls } from './ui.jsx';

export const subjectPalette = (s) => PALETTE[s?.color] || PALETTE.slate;

export function SubjectEditor({ subject, onClose, onSaved }) {
  const { actions, subjects } = useStore();
  const [course, setCourse] = useState(subject?.course || '');
  const [term, setTerm] = useState(subject?.term || '');
  const courses = courseOptions(new Date(), subjects);
  const [name, setName] = useState(subject?.name || '');
  const [code, setCode] = useState(subject?.code || '');
  const [color, setColor] = useState(subject?.color || 'sky');
  const valid = name.trim() && code.trim();
  const save = () => {
    if (!valid) return;
    actions.saveSubject({ ...subject, id: subject?.id, course, term, name: name.trim(), code: code.trim().toUpperCase().slice(0, 5), color });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={subject ? 'Editar asignatura' : 'Nueva asignatura'}>
      <div className="space-y-4">
        <Field label="Nombre">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Antropología" className={inputCls} />
        </Field>
        <Field label="Siglas (máx. 5)">
          <input
            value={code}
            maxLength={5}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ANT"
            className={inputCls}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Curso">
            <select value={course} onChange={(e) => setCourse(e.target.value)} className={inputCls}>
              <option value="">Sin asignar</option>
              {courses.map((c) => (
                <option key={c} value={c}>
                  {c}
                  {c === academicYear(new Date()) ? ' (actual)' : ''}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Semestre">
            <select value={term} onChange={(e) => setTerm(e.target.value)} className={inputCls}>
              <option value="">Sin asignar</option>
              {TERMS.map((t) => (
                <option key={t.v} value={t.v}>
                  {t.l}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Color">
          <div className="flex flex-wrap gap-2">
            {PALETTE_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setColor(k)}
                aria-label={PALETTE[k].name}
                className={`h-8 w-8 rounded-full ${PALETTE[k].dot} flex items-center justify-center ${
                  color === k ? 'ring-2 ring-offset-2 ring-offset-surface ring-ink' : ''
                }`}
              >
                {color === k && <Check size={15} className="text-white mix-blend-difference" />}
              </button>
            ))}
          </div>
        </Field>
      </div>
      <div className="flex items-center gap-2 mt-6">
        <button
          onClick={save}
          disabled={!valid}
          className="flex-1 rounded-xl bg-red-600 text-white font-medium py-2.5 disabled:opacity-40"
        >
          Guardar
        </button>
        {subject && (
          <ConfirmButton
            icon={<Trash2 size={16} />}
            confirmLabel="¿Borrar todo?"
            onConfirm={() => {
              actions.deleteSubject(subject.id);
              onClose();
              onSaved?.('deleted');
            }}
          >
            Borrar
          </ConfirmButton>
        )}
      </div>
      {subject && (
        <p className="text-xs text-muted mt-3">Borrar una asignatura elimina también sus exámenes, entregas y temario.</p>
      )}
    </Modal>
  );
}
