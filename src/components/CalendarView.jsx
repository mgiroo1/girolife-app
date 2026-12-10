import { useEffect, useRef } from 'react';
import { Check, Flag, GraduationCap, Repeat } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { PALETTE, resolveCat } from '../lib/categories.js';
import { DEFAULT_BLOCK_MIN } from '../lib/constants.js';
import { blockKind, fixedOnDay, minToHHMM } from '../lib/fixed.js';
import { birthdaysOn } from '../lib/social.js';
import { addDays, endOf, fmtTime, isSameDay, minutesOfDay, startOfDay, startOfWeek } from '../lib/dates.js';

const HOUR_H = 56; // px por hora
const GUTTER = 44; // ancho de la columna de horas
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const pad = (n) => String(n).padStart(2, '0');

// Reparte en "carriles" los bloques que se solapan
function layoutDay(items) {
  const sorted = [...items].sort((a, b) => a.s - b.s || b.e - a.e);
  const out = [];
  let cluster = [];
  let clusterEnd = -1;
  const flush = () => {
    if (!cluster.length) return;
    const lanes = [];
    cluster.forEach((it) => {
      let l = lanes.findIndex((end) => end <= it.s);
      if (l === -1) {
        l = lanes.length;
        lanes.push(it.e);
      } else lanes[l] = it.e;
      it.lane = l;
    });
    cluster.forEach((it) => out.push({ ...it, lanes: lanes.length }));
    cluster = [];
  };
  sorted.forEach((it) => {
    if (it.s >= clusterEnd) {
      flush();
      clusterEnd = it.e;
    } else clusterEnd = Math.max(clusterEnd, it.e);
    cluster.push(it);
  });
  flush();
  return out;
}

function DayColumn({ date, tasks, fixed, events = [], now, onSlot, onTask, onFixed }) {
  const { categories } = useStore();
  const isToday = isSameDay(date, now);
  const fx = fixedOnDay(fixed, date);
  const items = layoutDay(
    [...tasks, ...events]
      .filter((t) => isSameDay(new Date(t.start), date))
      .map((t) => {
        const s = minutesOfDay(new Date(t.start));
        return { t, s, e: Math.min(1440, s + (t.duration || DEFAULT_BLOCK_MIN)) };
      }),
  );

  const click = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mins = Math.floor(((e.clientY - rect.top) / HOUR_H) * 4) * 15; // saltos de 15 min
    const d = startOfDay(date);
    d.setMinutes(Math.min(mins, 1425));
    onSlot(d);
  };

  return (
    <div className="flex-1 relative border-l border-line" onClick={click}>
      {HOURS.map((h) => (
        <div key={h} className="absolute inset-x-0 border-t border-line/60" style={{ top: h * HOUR_H }} />
      ))}

      {isToday && (
        <div
          className="absolute inset-x-0 z-10 border-t-2 border-red-500 pointer-events-none"
          style={{ top: (minutesOfDay(now) / 60) * HOUR_H }}
        >
          <span className="absolute -left-1 -top-[5px] h-2 w-2 rounded-full bg-red-500" />
        </div>
      )}

      {fx.map((f) => {
        const cat = resolveCat(categories, f.category, f.subcategory);
        return (
          <button
            key={`fx-${f.id}-${f.occKey}`}
            onClick={(ev) => {
              ev.stopPropagation();
              onFixed?.(f);
            }}
            className={`absolute inset-x-0.5 rounded-md border border-dashed px-1.5 py-0.5 text-left overflow-hidden text-[11px] leading-tight ${
              cat ? cat.fixed : 'border-line'
            } ${f.cancelled ? 'opacity-45' : ''}`}
            style={{
              top: (f.startMin / 60) * HOUR_H + 1,
              height: Math.max(((f.endMin - f.startMin) / 60) * HOUR_H - 2, 20),
              backgroundImage:
                'repeating-linear-gradient(135deg, rgb(var(--c-ink) / 0.06) 0 6px, transparent 6px 12px)',
            }}
          >
            <span className={`font-medium block truncate text-ink/80 ${f.cancelled ? 'line-through' : ''}`}>
              {blockKind(f) === 'once' ? <Flag size={10} className="inline mr-0.5" /> : <Repeat size={10} className="inline mr-0.5" />}
              {f.title}
            </span>
            <span className="text-muted">
              {f.cancelled ? 'Cancelado' : `${minToHHMM(f.startMin)}–${minToHHMM(f.endMin)}`}
            </span>
          </button>
        );
      })}

      {items.map(({ t, s, e, lane, lanes }) => {
        if (t.isEvent) {
          const p = PALETTE[t.subject?.color] || PALETTE.slate;
          return (
            <div
              key={t.id}
              onClick={(ev) => ev.stopPropagation()}
              title={t.title}
              className={`absolute rounded-md border-2 px-1.5 py-0.5 overflow-hidden text-[11px] leading-tight ${p.block} ${
                t.done ? 'opacity-50' : ''
              }`}
              style={{
                top: (s / 60) * HOUR_H + 1,
                height: Math.max(((e - s) / 60) * HOUR_H - 2, 20),
                left: `calc(${(lane / lanes) * 100}% + 1px)`,
                width: `calc(${100 / lanes}% - 2px)`,
              }}
            >
              <span className={`font-semibold block truncate ${t.done ? 'line-through' : ''}`}>
                <GraduationCap size={10} className="inline mr-0.5" />
                {t.subject ? `${t.subject.code} · ` : ''}
                {t.title}
              </span>
              <span className="text-muted">{fmtTime(t.start)}</span>
            </div>
          );
        }
        const cat = resolveCat(categories, t.category, t.subcategory);
        const done = t.status === 'done';
        const overdue = !done && endOf(t) <= now;
        return (
          <button
            key={t.id}
            onClick={(ev) => {
              ev.stopPropagation();
              onTask(t);
            }}
            className={`absolute rounded-md border-l-4 px-1.5 py-0.5 text-left overflow-hidden text-[11px] leading-tight ${
              cat ? cat.block : 'bg-raised border-line'
            } ${done ? 'opacity-50' : ''} ${overdue ? 'ring-1 ring-red-500' : ''}`}
            style={{
              top: (s / 60) * HOUR_H + 1,
              height: Math.max(((e - s) / 60) * HOUR_H - 2, 20),
              left: `calc(${(lane / lanes) * 100}% + 1px)`,
              width: `calc(${100 / lanes}% - 2px)`,
            }}
          >
            <span className={`font-medium block truncate ${done ? 'line-through' : ''}`}>
              {done && <Check size={10} className="inline mr-0.5" />}
              {t.title}
            </span>
            <span className="text-muted">{fmtTime(t.start)}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function CalendarView({ tasks, fixed = [], events = [], mode, anchor, now, onSlot, onTask, onFixed, onPickDay }) {
  const days =
    mode === 'week'
      ? Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(anchor), i))
      : [startOfDay(anchor)];
  const scroller = useRef(null);
  const { people } = useStore();

  // Al abrir / cambiar de vista, desplaza a ~1 h antes de la hora actual
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = Math.max(0, (new Date().getHours() - 1) * HOUR_H);
  }, [mode]);

  return (
    <div className="h-full flex flex-col rounded-2xl border border-line bg-surface overflow-hidden">
      <div ref={scroller} className="flex-1 min-h-0 overflow-auto">
        <div className={mode === 'week' ? 'min-w-[680px] md:min-w-0' : ''}>
          <div className="sticky top-0 z-20 flex bg-surface border-b border-line">
            <div style={{ width: GUTTER }} className="shrink-0" />
            {days.map((d) => {
              const today = isSameDay(d, now);
              return (
                <button
                  key={d.toISOString()}
                  onClick={() => onPickDay(d)}
                  className="flex-1 py-2 text-center border-l border-line"
                >
                  <div className="text-[11px] uppercase text-muted">
                    {d.toLocaleDateString('es-ES', { weekday: 'short' })}
                  </div>
                  <div
                    className={`mx-auto mt-0.5 h-7 w-7 flex items-center justify-center rounded-full text-sm font-medium ${
                      today ? 'bg-red-600 text-white' : isSameDay(d, anchor) ? 'border border-red-500' : ''
                    }`}
                  >
                    {d.getDate()}
                  </div>
                </button>
              );
            })}
          </div>

          {days.some((d) => birthdaysOn(people, d).length) && (
            <div className="flex bg-surface border-b border-line">
              <div style={{ width: GUTTER }} className="shrink-0" />
              {days.map((d) => (
                <div key={d.toISOString()} className="flex-1 min-w-0 border-l border-line px-0.5 py-1 space-y-0.5">
                  {birthdaysOn(people, d).map((p) => (
                    <div key={p.id} title={`Cumple de ${p.name}`} className="rounded-md bg-red-600/15 text-red-500 text-[10px] leading-tight px-1 py-0.5 truncate">
                      🎂 {p.name}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          <div className="flex relative" style={{ height: HOUR_H * 24 }}>
            <div style={{ width: GUTTER }} className="shrink-0 relative">
              {HOURS.slice(1).map((h) => (
                <span
                  key={h}
                  className="absolute right-1.5 -translate-y-1/2 text-[10px] text-muted"
                  style={{ top: h * HOUR_H }}
                >
                  {pad(h)}:00
                </span>
              ))}
            </div>
            {days.map((d) => (
              <DayColumn
                key={d.toISOString()}
                date={d}
                tasks={tasks}
                fixed={fixed}
                events={events}
                now={now}
                onSlot={onSlot}
                onTask={onTask}
                onFixed={onFixed}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
