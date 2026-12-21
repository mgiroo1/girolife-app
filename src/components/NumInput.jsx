import { evalNum, fmtGrade } from '../lib/uni.js';
import { inputCls } from './ui.jsx';

// Campo numérico que admite fórmulas con "=" como en Excel (=15/2, =(6+8)/2).
// Si empieza por "=" muestra debajo el resultado; en rojo si no se entiende.
export default function NumInput({ value, onChange, placeholder, className = inputCls, preview = true, style }) {
  const r = evalNum(value);
  const isFormula = String(value || '').trim().startsWith('=');
  return (
    <div>
      <input
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${className} ${r === undefined ? '!border-red-500' : ''}`}
        style={style}
      />
      {preview && isFormula && (
        <p className={`text-[11px] mt-1 tabular-nums ${r === undefined ? 'text-red-500' : 'text-muted'}`}>
          {r === undefined ? 'Fórmula no válida' : `= ${fmtGrade(r)}`}
        </p>
      )}
    </div>
  );
}
