import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, HandCoins, Pencil, Plus, Repeat, Trash2, Undo2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { fmtMonthName, fmtMonthYear, localDateStamp } from '../lib/dates.js';
import { uid } from '../services/storage.js';
import { allCats, budgetSummary, catOf, eur, eur0, isPending, monthlySeries, owedOf } from '../lib/sections.js';
import { Card, ConfirmButton, Field, Modal, Segmented, inputCls } from '../components/ui.jsx';

const GREEN = '#4ade80';
const ORANGE = '#f97316';
const fmtShort = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '');

// Alta / edición de un movimiento (los nuevos pueden repetirse cada mes)
function TxEditor({ type: typeProp, tx, onClose }) {
  const { settings, actions } = useStore();
  const type = tx?.type || typeProp;
  const custom = settings.budgetCats || [];
  const cats = allCats(type, custom);
  const [amount, setAmount] = useState(tx ? String(tx.amount).replace('.', ',') : '');
  const [category, setCategory] = useState(tx?.category || cats[0].id);
  const [note, setNote] = useState(tx?.note || '');
  const [date, setDate] = useState(tx?.date || localDateStamp());
  const [monthly, setMonthly] = useState(false);
  const [owed, setOwed] = useState(!!tx?.owed);
  const [owedBy, setOwedBy] = useState(tx?.owedBy || '');
  const [owedAmt, setOwedAmt] = useState(tx?.owed && tx.owedAmount != null ? String(tx.owedAmount).replace('.', ',') : ''); // vacío = el total del gasto
  const [adding, setAdding] = useState(false);
  const [newCat, setNewCat] = useState('');
  const val = Number(String(amount).replace(',', '.'));
  const owedVal = owedAmt.trim() === '' ? val : Number(owedAmt.replace(',', '.'));
  const owedOn = type === 'expense' && owed && !monthly;
  const owedOk = !owedOn || (Number.isFinite(owedVal) && owedVal > 0 && owedVal <= val + 0.0001);
  const ok = Number.isFinite(val) && val > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date) && owedOk;

  const addCat = () => {
    const label = newCat.trim();
    if (!label) return;
    const id = `c${uid()}`;
    actions.setSettings({ budgetCats: [...custom, { id, label, type }] });
    setCategory(id);
    setNewCat('');
    setAdding(false);
  };
  const save = () => {
    if (!ok) return;
    const amountR = Math.round(val * 100) / 100;
    const owedFields = owedOn
      ? { owed: true, owedAmount: Math.round(owedVal * 100) / 100, owedBy: owedBy.trim(), owedSettled: !!tx?.owedSettled, ...(tx?.owedSettled && tx.owedSettledAt ? { owedSettledAt: tx.owedSettledAt } : {}) }
      : { owed: false, owedAmount: undefined, owedBy: undefined, owedSettled: undefined, owedSettledAt: undefined };
    if (tx) {
      actions.saveItem('transactions', { ...tx, amount: amountR, category, note: note.trim(), date, ...owedFields });
    } else if (monthly) {
      const rid = uid();
      actions.saveItem('budgetRecurring', { id: rid, type, amount: amountR, category, note: note.trim(), day: Number(date.slice(8, 10)), from: date.slice(0, 7), generated: [] });
      // el de este mes lo crea la sincronización (si la fecha ya llegó); si es futura se creará cuando toque
    } else {
      actions.saveItem('transactions', { type, amount: amountR, category, note: note.trim(), date, ...(owedOn ? owedFields : {}) });
    }
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={`${tx ? 'Editar' : 'Nuevo'} ${type === 'income' ? 'ingreso' : 'gasto'}`}>
      <div className="space-y-3">
        <Field label="Importe (€)">
          <input autoFocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} placeholder="0,00" aria-label="Importe" className={`${inputCls} text-lg tabular-nums`} />
        </Field>
        <Field label="Concepto">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="p. ej. Cena amigos" className={inputCls} />
        </Field>
        <Field label="Categoría">
          <div className="flex flex-wrap gap-1.5">
            {cats.map((c) => (
              <button key={c.id} type="button" onClick={() => setCategory(c.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border transition-all duration-200 ${category === c.id ? 'text-white scale-105' : 'bg-raised border-line text-muted hover:text-ink'}`}
                style={category === c.id ? { background: c.color, borderColor: c.color } : undefined}>
                <span className="h-2 w-2 rounded-full" style={{ background: c.color }} /> {c.label}
              </button>
            ))}
            {adding ? (
              <span className="inline-flex gap-1">
                <input autoFocus value={newCat} onChange={(e) => setNewCat(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCat()} placeholder="Nueva" className="w-28 rounded-full bg-raised border border-line px-3 py-1 text-sm" />
                <button type="button" onClick={addCat} className="rounded-full bg-red-600 text-white px-3 text-sm">OK</button>
              </span>
            ) : (
              <button type="button" onClick={() => setAdding(true)} className="px-3 py-1.5 rounded-full text-sm border border-dashed border-line text-muted hover:text-ink">+ Añadir</button>
            )}
          </div>
        </Field>
        <Field label="Fecha">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
        </Field>
        {type === 'expense' && !monthly && (
          <div className="rounded-xl border border-line bg-raised/50 p-3 space-y-2.5">
            <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
              <input type="checkbox" checked={owed} onChange={(e) => setOwed(e.target.checked)} className="accent-orange-500" />
              <HandCoins size={14} className="text-muted" /> Me lo deben
            </label>
            {owed && (
              <div className="grid grid-cols-2 gap-2.5 fade-up">
                <Field label="¿Quién?">
                  <input value={owedBy} onChange={(e) => setOwedBy(e.target.value)} placeholder="Nombre o grupo" aria-label="¿Quién me debe?" className={inputCls} />
                </Field>
                <Field label="Importe que me deben (€)">
                  <input inputMode="decimal" value={owedAmt} onChange={(e) => setOwedAmt(e.target.value)} placeholder={amount || '0,00'} aria-label="Importe que me deben" className={`${inputCls} tabular-nums`} />
                </Field>
                {!owedOk && <p className="col-span-2 text-xs text-red-400">Debe ser mayor que 0 y no superar el gasto.</p>}
              </div>
            )}
          </div>
        )}
        {!tx && (
          <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
            <input type="checkbox" checked={monthly} onChange={(e) => setMonthly(e.target.checked)} className="accent-orange-500" />
            <Repeat size={14} className="text-muted" /> Repetir cada mes (día {Number(date.slice(8, 10)) || '—'})
          </label>
        )}
        <button disabled={!ok} onClick={save} className="w-full rounded-xl bg-red-600 text-white py-2.5 font-medium disabled:opacity-40">Guardar</button>
      </div>
    </Modal>
  );
}

function Donut({ cats, total }) {
  const [hov, setHov] = useState(null);
  const R = 70, C = 2 * Math.PI * R;
  let acc = 0;
  const h = hov !== null ? cats[hov] : null;
  return (
    <div className="flex items-center gap-8 flex-wrap justify-center">
      <svg viewBox="0 0 200 200" className="w-48 h-48 shrink-0" role="img" aria-label="Gastos por categoría">
        <circle cx="100" cy="100" r={R} fill="none" stroke="rgb(var(--c-raised))" strokeWidth="26" />
        <g transform="rotate(-90 100 100)">
          {cats.map((c, i) => {
            const len = (c.value / total) * C;
            const el = (
              <circle key={c.id} cx="100" cy="100" r={R} fill="none" stroke={c.color} strokeWidth={hov === i ? 32 : 26}
                strokeDasharray={`${Math.max(len - 2, 0)} ${C - Math.max(len - 2, 0)}`} strokeDashoffset={-acc}
                style={{ transition: 'stroke-dasharray .7s cubic-bezier(.2,.8,.2,1), stroke-width .2s', filter: hov === i ? `drop-shadow(0 0 6px ${c.color})` : 'none', cursor: 'pointer' }}
                onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(null)}>
                <title>{`${c.label}: ${eur(c.value)}`}</title>
              </circle>
            );
            acc += len;
            return el;
          })}
        </g>
        <text x="100" y="98" textAnchor="middle" fontSize="22" fontWeight="600" fill="currentColor">{eur0(h ? h.value : total)}</text>
        <text x="100" y="116" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.55">{h ? h.label : 'Total'}</text>
      </svg>
      <ul className="space-y-2 min-w-[200px] flex-1 max-w-xs">
        {cats.map((c, i) => (
          <li key={c.id} onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(null)}
            className={`flex items-center gap-2 text-sm transition-opacity ${hov !== null && hov !== i ? 'opacity-40' : ''}`}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
            <span className="flex-1">{c.label}</span>
            <span className="tabular-nums text-muted">{eur(c.value)}</span>
            <span className="tabular-nums w-10 text-right">{Math.round((c.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bars({ series }) {
  const [hov, setHov] = useState(null);
  const W = 460, H = 190, L = 44, T = 10, B = 24;
  const max = Math.max(...series.flatMap((s) => [s.income, s.expense]), 1);
  const step = [50, 100, 250, 500, 1000, 2000, 5000].find((s) => max / s <= 4) || 10000;
  const top = Math.ceil(max / step) * step;
  const y = (v) => T + (1 - v / top) * (H - T - B);
  const cw = (W - L) / series.length;
  const ticks = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  const h = hov !== null ? series[hov] : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Ingresos contra gastos">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="currentColor" opacity="0.1" />
            <text x={L - 6} y={y(v) + 3} textAnchor="end" fontSize="9" fill="currentColor" opacity="0.5">{eur0(v)}</text>
          </g>
        ))}
        {series.map((s, i) => {
          const x0 = L + cw * i + cw * 0.18;
          const bw = cw * 0.3;
          return (
            <g key={i} onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(null)} opacity={hov === null || hov === i ? 1 : 0.55} style={{ transition: 'opacity .2s' }}>
              <rect x={L + cw * i} y={T} width={cw} height={H - T - B} fill="transparent" />
              <rect x={x0} width={bw} rx="3" fill={GREEN} style={{ y: y(s.income), height: Math.max(y(0) - y(s.income), 0), transition: 'y .6s cubic-bezier(.2,.8,.2,1), height .6s cubic-bezier(.2,.8,.2,1)' }} />
              <rect x={x0 + bw + 4} width={bw} rx="3" fill={ORANGE} style={{ y: y(s.expense), height: Math.max(y(0) - y(s.expense), 0), transition: 'y .6s cubic-bezier(.2,.8,.2,1), height .6s cubic-bezier(.2,.8,.2,1)' }} />
              <text x={L + cw * i + cw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.6">{fmtMonthName(s.d).slice(0, 3)}</text>
            </g>
          );
        })}
      </svg>
      {h && (
        <div className="absolute top-1 right-2 rounded-lg border border-line bg-surface/95 px-2.5 py-1.5 text-xs shadow-lg pointer-events-none">
          <p className="font-medium mb-0.5">{fmtMonthYear(h.d)}</p>
          <p style={{ color: GREEN }}>Ingresos {eur(h.income)}</p>
          <p style={{ color: ORANGE }}>Gastos {eur(h.expense)}</p>
          <p className="text-muted">Ahorro {eur(h.income - h.expense)}</p>
        </div>
      )}
    </div>
  );
}

function TxRow({ t, custom, onEdit, onDelete }) {
  const c = catOf(t.type, t.category, custom);
  return (
    <li className="flex items-center gap-3 py-2.5 group/row">
      <span className="h-2 w-2 rounded-full shrink-0" style={{ background: t.type === 'income' ? GREEN : c.color }} />
      <span className="flex-1 min-w-0 truncate text-sm">
        {t.note || c.label}
        <span className="text-muted"> · {fmtShort(t.date)} · {c.label}</span>
        {t.recurringId && <Repeat size={11} className="inline ml-1.5 text-muted" aria-label="Mensual" />}
      </span>
      {owedOf(t) > 0 && (
        <span className={`hidden sm:inline-flex rounded-full px-2 py-0.5 text-[11px] whitespace-nowrap ${t.owedSettled ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
          {t.owedSettled ? 'Cobrado' : `Me deben ${eur(owedOf(t))}${t.owedBy ? ` · ${t.owedBy}` : ''}`}
        </span>
      )}
      <span className={`text-sm font-medium tabular-nums ${t.type === 'income' ? 'text-emerald-400' : ''}`}>{t.type === 'income' ? '+' : '−'}{eur(t.amount)}</span>
      {onEdit && (
        <span className="flex items-center opacity-0 group-hover/row:opacity-100 transition-opacity">
          <button onClick={() => onEdit(t)} aria-label="Editar" className="p-1.5 rounded-lg text-muted hover:text-ink"><Pencil size={14} /></button>
          <ConfirmButton onConfirm={() => onDelete(t)} confirmLabel="¿Borrar?" className="!px-1.5 !py-1.5 !border-transparent" icon={<Trash2 size={14} />} />
        </span>
      )}
    </li>
  );
}

// Pendiente de cobro (Me deben)
function OwedCard({ pending, settled, total, custom, onEdit }) {
  const { actions } = useStore();
  const [showSettled, setShowSettled] = useState(false);
  const settle = (t) => actions.saveItem('transactions', { ...t, owedSettled: true, owedSettledAt: new Date().toISOString() });
  const undo = (t) => actions.saveItem('transactions', { ...t, owedSettled: false, owedSettledAt: undefined });
  const row = (t, done) => {
    const c = catOf(t.type, t.category, custom);
    return (
      <li key={t.id} className="flex items-center gap-2.5 py-2.5">
        <span className="flex-1 min-w-0 text-sm">
          <span className="block truncate">{t.note || c.label}</span>
          <span className="block text-xs text-muted truncate">{t.owedBy ? `${t.owedBy} · ` : ''}{fmtShort(t.date)}{owedOf(t) < t.amount ? ` · de ${eur(t.amount)}` : ''}</span>
        </span>
        <span className={`text-sm font-medium tabular-nums ${done ? 'text-muted line-through' : 'text-emerald-400'}`}>+{eur(owedOf(t))}</span>
        {done ? (
          <button onClick={() => undo(t)} className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-xs text-muted hover:text-ink"><Undo2 size={12} /> Deshacer</button>
        ) : (
          <button onClick={() => settle(t)} className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-400 hover:bg-emerald-500/20"><Check size={12} /> Cobrado</button>
        )}
        <button onClick={() => onEdit(t)} aria-label="Editar" className="p-1.5 rounded-lg text-muted hover:text-ink"><Pencil size={13} /></button>
      </li>
    );
  };
  return (
    <Card>
      <div className="flex items-center justify-between mb-1 gap-2">
        <h2 className="font-semibold flex items-center gap-2"><HandCoins size={16} className="text-amber-400" /> Pendiente de cobro (Me deben)</h2>
        <span className="text-lg font-semibold tabular-nums text-emerald-400">+{eur(total)}</span>
      </div>
      {pending.length === 0 ? <p className="text-sm text-muted py-3">Nada pendiente de cobro.</p> : (
        <ul className="divide-y divide-line max-h-[260px] overflow-y-auto pr-1">{pending.map((t) => row(t, false))}</ul>
      )}
      {settled.length > 0 && (
        <div className="mt-2 border-t border-line pt-2">
          <button onClick={() => setShowSettled((v) => !v)} className="text-xs text-muted hover:text-ink">{showSettled ? 'Ocultar' : 'Ver'} cobrados ({settled.length})</button>
          {showSettled && <ul className="divide-y divide-line max-h-[200px] overflow-y-auto pr-1 fade-up">{settled.map((t) => row(t, true))}</ul>}
        </div>
      )}
    </Card>
  );
}

function AllModal({ onClose, onEdit }) {
  const { transactions, budgetRecurring, settings, actions } = useStore();
  const custom = settings.budgetCats || [];
  const [type, setType] = useState('all');
  const [cat, setCat] = useState('all');
  const list = useMemo(
    () => transactions.filter((t) => (type === 'all' || t.type === type) && (cat === 'all' || t.category === cat)).sort((a, b) => (a.date < b.date ? 1 : -1)),
    [transactions, type, cat],
  );
  const catOptions = [...allCats('expense', custom), ...allCats('income', custom)].filter((c, i, a) => a.findIndex((x) => x.id === c.id) === i);
  return (
    <Modal open onClose={onClose} title="Todos los movimientos" wide="xl">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <Segmented value={type} onChange={setType} options={[{ v: 'all', l: 'Todos' }, { v: 'income', l: 'Ingresos' }, { v: 'expense', l: 'Gastos' }]} />
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoría" className="rounded-xl bg-raised border border-line px-3 py-1.5 text-sm">
          <option value="all">Todas las categorías</option>
          {catOptions.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <span className="text-xs text-muted ml-auto">{list.length} movimientos</span>
      </div>
      {list.length === 0 ? <p className="text-sm text-muted py-4">Nada con esos filtros.</p> : (
        <ul className="divide-y divide-line max-h-[45vh] overflow-y-auto pr-1">
          {list.map((t) => <TxRow key={t.id} t={t} custom={custom} onEdit={onEdit} onDelete={(x) => actions.deleteItem('transactions', x.id)} />)}
        </ul>
      )}
      <h3 className="text-[11px] uppercase tracking-wider text-muted mt-5 mb-1">Movimientos mensuales</h3>
      {budgetRecurring.length === 0 ? <p className="text-sm text-muted">Ninguno. Al crear un movimiento marca «Repetir cada mes».</p> : (
        <ul className="divide-y divide-line">
          {budgetRecurring.map((r) => {
            const c = catOf(r.type, r.category, custom);
            return (
              <li key={r.id} className="flex items-center gap-3 py-2">
                <Repeat size={13} className="text-muted" />
                <span className="flex-1 text-sm truncate">{r.note || c.label} <span className="text-muted">· día {r.day} · {c.label}</span></span>
                <span className={`text-sm tabular-nums ${r.type === 'income' ? 'text-emerald-400' : ''}`}>{r.type === 'income' ? '+' : '−'}{eur(r.amount)}</span>
                <ConfirmButton onConfirm={() => actions.deleteItem('budgetRecurring', r.id)} confirmLabel="¿Parar?" className="!px-2 !py-1" icon={<Trash2 size={13} />} />
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}

export default function BudgetPage() {
  const { transactions, settings, actions } = useStore();
  const now = useNow(60000);
  const custom = settings.budgetCats || [];
  const [off, setOff] = useState(0);
  const [editor, setEditor] = useState(null); // { type } | { tx }
  const [all, setAll] = useState(false);
  const month = new Date(now.getFullYear(), now.getMonth() + off, 1);
  const sum = useMemo(() => budgetSummary(transactions, month, custom), [transactions, off, now.getMonth(), custom]);
  const series = useMemo(() => monthlySeries(transactions, month, 6), [transactions, off, now.getMonth()]);
  const recent = sum.list.slice(0, 5);
  const hasOwed = sum.pending.length > 0 || sum.settled.length > 0;

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-2xl font-semibold">Budget</h1>
        <div className="flex items-center gap-1 rounded-xl border border-line bg-surface px-1 py-1">
          <button onClick={() => setOff((v) => v - 1)} aria-label="Mes anterior" className="p-1.5 rounded-lg hover:bg-raised"><ChevronLeft size={16} /></button>
          <span className="text-sm font-medium px-2 min-w-[130px] text-center">{fmtMonthYear(month)}</span>
          <button onClick={() => setOff((v) => v + 1)} aria-label="Mes siguiente" className="p-1.5 rounded-lg hover:bg-raised"><ChevronRight size={16} /></button>
        </div>
        <span className="flex-1" />
        <button onClick={() => setEditor({ type: 'income' })} className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/50 text-emerald-400 bg-emerald-500/5 hover:bg-emerald-500/15 px-3.5 py-2 text-sm font-medium">
          <Plus size={15} /> Ingreso
        </button>
        <button onClick={() => setEditor({ type: 'expense' })} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-white hover:bg-red-500 px-3.5 py-2 text-sm font-medium shadow-lg shadow-red-600/20">
          <Plus size={15} /> Gasto
        </button>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Card><p className="text-sm text-muted">Balance</p><p className="text-3xl font-semibold tabular-nums mt-1">{eur0(sum.balance)}</p><p className="text-xs text-muted mt-1">{sum.pendingTotal > 0 ? `Real disponible · ${eur0(sum.pendingTotal)} por cobrar` : 'Balance total acumulado'}</p></Card>
        <Card><p className="text-sm text-muted">Ingresos mes</p><p className="text-3xl font-semibold tabular-nums mt-1 text-emerald-400">+{eur0(sum.income)}</p><p className="text-xs text-muted mt-1">{fmtMonthYear(month)}</p></Card>
        <Card><p className="text-sm text-muted">Gastos mes</p><p className="text-3xl font-semibold tabular-nums mt-1 text-red-400">−{eur0(sum.expense)}</p><p className="text-xs text-muted mt-1">{fmtMonthYear(month)} · neto</p></Card>
        <Card>
          <p className="text-sm text-muted">Ahorro</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className={`text-3xl font-semibold tabular-nums ${sum.saved < 0 ? 'text-red-400' : ''}`}>{sum.saved >= 0 ? '+' : '−'}{eur0(Math.abs(sum.saved))}</span>
            {sum.income > 0 && <span className={`text-xs rounded-full px-2 py-0.5 ${sum.saved >= 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>({Math.round(sum.savedPct * 100)}%)</span>}
          </p>
          <p className="text-xs text-muted mt-1">Capacidad de ahorro</p>
        </Card>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <Card className="min-h-[280px]">
          <h2 className="font-semibold mb-4">Gastos por categoría</h2>
          {sum.cats.length === 0 ? <p className="text-sm text-muted py-10 text-center">Sin gastos este mes.</p> : <Donut cats={sum.cats} total={sum.expense} />}
        </Card>
        <Card className="min-h-[280px]">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold">Ingresos vs Gastos</h2>
            <span className="flex items-center gap-3 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: GREEN }} />Ingresos</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: ORANGE }} />Gastos</span>
            </span>
          </div>
          <Bars series={series} />
        </Card>
      </div>

      <div className={`grid gap-3 ${hasOwed ? 'xl:grid-cols-2' : ''} items-start`}>
      <Card>
        <div className="flex items-center justify-between mb-1">
          <h2 className="font-semibold">Últimos movimientos</h2>
          <button onClick={() => setAll(true)} className="text-xs text-muted hover:text-red-500 transition-colors">Ver todos</button>
        </div>
        {recent.length === 0 ? <p className="text-sm text-muted py-4">Nada este mes. Añade un ingreso o un gasto arriba.</p> : (
          <ul className="divide-y divide-line">
            {recent.map((t) => <TxRow key={t.id} t={t} custom={custom} onEdit={(x) => setEditor({ tx: x })} onDelete={(x) => actions.deleteItem('transactions', x.id)} />)}
          </ul>
        )}
      </Card>
      {hasOwed && <OwedCard pending={sum.pending} settled={sum.settled} total={sum.pendingTotal} custom={custom} onEdit={(x) => setEditor({ tx: x })} />}
      </div>

      {editor && <TxEditor type={editor.type} tx={editor.tx} onClose={() => setEditor(null)} />}
      {all && <AllModal onClose={() => setAll(false)} onEdit={(t) => { setAll(false); setEditor({ tx: t }); }} />}
    </div>
  );
}
