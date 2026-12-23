import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { useNow } from '../hooks/useNow.js';
import { localDateStamp } from '../lib/dates.js';
import { EXPENSE_CATS, INCOME_CATS, budgetSummary, catOf, eur } from '../lib/sections.js';
import { Card, ConfirmButton, Field, Modal, Segmented, inputCls } from '../components/ui.jsx';

function TxEditor({ onClose }) {
  const { actions } = useStore();
  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('comida');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(localDateStamp());
  const cats = type === 'income' ? INCOME_CATS : EXPENSE_CATS;
  const val = Number(String(amount).replace(',', '.'));
  const ok = Number.isFinite(val) && val > 0;
  const save = () => {
    if (!ok) return;
    actions.saveItem('transactions', { type, amount: Math.round(val * 100) / 100, category, note: note.trim(), date });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="Nuevo movimiento">
      <div className="space-y-3">
        <Segmented
          value={type}
          onChange={(v) => {
            setType(v);
            setCategory(v === 'income' ? 'sueldo' : 'comida');
          }}
          options={[{ v: 'expense', l: 'Gasto' }, { v: 'income', l: 'Ingreso' }]}
        />
        <Field label="Importe (€)">
          <input autoFocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} placeholder="0,00" className={`${inputCls} text-lg tabular-nums`} />
        </Field>
        <Field label="Categoría">
          <div className="flex flex-wrap gap-1.5">
            {cats.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`px-3 py-1.5 rounded-full text-sm border transition-all duration-200 ${category === c.id ? 'bg-red-600 border-red-600 text-white scale-105' : 'bg-raised border-line text-muted hover:text-ink'}`}
              >
                {c.emoji} {c.label}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Nota (opcional)">
          <input value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Fecha">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
        </Field>
        <button disabled={!ok} onClick={save} className="w-full rounded-xl bg-red-600 text-white py-2.5 font-medium disabled:opacity-40">
          Guardar
        </button>
      </div>
    </Modal>
  );
}

function DailyBars({ daily }) {
  const max = Math.max(...daily, 1);
  const W = 300, H = 90, cw = W / daily.length;
  return (
    <svg viewBox={`0 0 ${W} ${H + 14}`} className="w-full" role="img" aria-label="Gasto diario">
      {daily.map((v, i) => (
        <rect key={i} x={i * cw + cw * 0.15} width={cw * 0.7} rx="2" fill="rgb(239 68 68)" fillOpacity={v ? 0.7 : 0.12}
          style={{ y: H - (v / max) * H - (v ? 0 : -2), height: v ? (v / max) * H : 2, transition: 'y .45s cubic-bezier(.2,.8,.2,1), height .45s cubic-bezier(.2,.8,.2,1)' }}>
          <title>{`Día ${i + 1}: ${eur(v)}`}</title>
        </rect>
      ))}
      {[1, 8, 15, 22, daily.length].map((d) => (
        <text key={d} x={(d - 1) * cw + cw / 2} y={H + 11} textAnchor="middle" fontSize="8" fill="currentColor" opacity="0.5">{d}</text>
      ))}
    </svg>
  );
}

export default function BudgetPage() {
  const { transactions, settings, actions } = useStore();
  const now = useNow(60000);
  const [off, setOff] = useState(0);
  const [adding, setAdding] = useState(false);
  const month = new Date(now.getFullYear(), now.getMonth() + off, 1);
  const sum = useMemo(() => budgetSummary(transactions, month), [transactions, off, now.getMonth()]);
  const limit = Number(settings.budgetLimit) || 0;
  const pct = limit ? Math.min(sum.expense / limit, 1) : 0;

  return (
    <div className="p-4 md:p-6 max-w-3xl xl:max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Budget</h1>
        <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-white px-3 py-1.5 text-sm">
          <Plus size={15} /> Movimiento
        </button>
      </div>

      <div className="flex items-center justify-between">
        <button onClick={() => setOff((v) => v - 1)} aria-label="Mes anterior" className="p-1.5 rounded-lg hover:bg-raised"><ChevronLeft size={18} /></button>
        <span className="font-semibold capitalize">{month.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}</span>
        <button onClick={() => setOff((v) => v + 1)} aria-label="Mes siguiente" className="p-1.5 rounded-lg hover:bg-raised"><ChevronRight size={18} /></button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card><p className="text-[11px] uppercase tracking-wider text-muted">Ingresos</p><p className="text-lg font-semibold text-emerald-500 tabular-nums">{eur(sum.income)}</p></Card>
        <Card><p className="text-[11px] uppercase tracking-wider text-muted">Gastos</p><p className="text-lg font-semibold tabular-nums">{eur(sum.expense)}</p></Card>
        <Card><p className="text-[11px] uppercase tracking-wider text-muted">Balance</p><p className={`text-lg font-semibold tabular-nums ${sum.balance < 0 ? 'text-red-500' : ''}`}>{eur(sum.balance)}</p></Card>
      </div>

      <Card className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Límite mensual de gasto</h2>
          <input
            inputMode="decimal"
            value={settings.budgetLimit ?? ''}
            onChange={(e) => actions.setSettings({ budgetLimit: e.target.value.replace(',', '.') })}
            placeholder="sin límite"
            aria-label="Límite mensual"
            className="w-28 rounded-lg bg-raised border border-line px-2 py-1 text-sm text-right tabular-nums"
          />
        </div>
        {limit > 0 && (
          <>
            <div className="h-2 rounded-full bg-raised overflow-hidden">
              <div className={`h-full rounded-full transition-[width] duration-700 ease-out ${sum.expense > limit ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${pct * 100}%` }} />
            </div>
            <p className="text-xs text-muted tabular-nums">
              {sum.expense > limit ? `Te has pasado ${eur(sum.expense - limit)}` : `Te quedan ${eur(limit - sum.expense)} de ${eur(limit)}`}
            </p>
          </>
        )}
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold mb-2">Gasto por día</h2>
          <DailyBars daily={sum.daily} />
        </Card>
        <Card>
          <h2 className="text-sm font-semibold mb-2">Por categoría</h2>
          {sum.cats.length === 0 ? <p className="text-sm text-muted">Sin gastos este mes.</p> : (
            <ul className="space-y-2">
              {sum.cats.map((c) => (
                <li key={c.id}>
                  <div className="flex justify-between text-sm"><span>{c.emoji} {c.label}</span><span className="tabular-nums text-muted">{eur(c.value)}</span></div>
                  <div className="h-1.5 rounded-full bg-raised overflow-hidden mt-1">
                    <div className="h-full rounded-full bg-red-500 transition-[width] duration-700 ease-out" style={{ width: `${(c.value / sum.cats[0].value) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="text-sm font-semibold mb-2">Movimientos</h2>
        {sum.list.length === 0 ? <p className="text-sm text-muted">Nada este mes. Añade el primero con «Movimiento».</p> : (
          <ul className="divide-y divide-line">
            {sum.list.map((t) => {
              const c = catOf(t.type, t.category);
              return (
                <li key={t.id} className="flex items-center gap-3 py-2 fade-up">
                  <span className="text-lg w-7 text-center">{c.emoji}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate">{t.note || c.label}</p>
                    <p className="text-xs text-muted">{c.label} · {new Date(`${t.date}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}</p>
                  </div>
                  <span className={`text-sm font-medium tabular-nums ${t.type === 'income' ? 'text-emerald-500' : ''}`}>{t.type === 'income' ? '+' : '−'}{eur(t.amount)}</span>
                  <ConfirmButton onConfirm={() => actions.deleteItem('transactions', t.id)} confirmLabel="¿Borrar?" className="p-1.5 rounded-lg text-muted hover:text-red-500" icon={<Trash2 size={14} />} />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {adding && <TxEditor onClose={() => setAdding(false)} />}
    </div>
  );
}
