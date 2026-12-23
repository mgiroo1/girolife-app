import { useEffect, useRef, useState } from 'react';
import { Check, Flag, GraduationCap, Repeat } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { PALETTE, resolveCat } from '../lib/categories.js';
import { DEFAULT_BLOCK_MIN } from '../lib/constants.js';
import { blockKind, fixedOnDay, minToHHMM } from '../lib/fixed.js';
import { addDays, endOf, fmtTime, isSameDay, localDateStamp, minutesOfDay, startOfDay, startOfWeek } from '../lib/dates.js';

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

const SNAP = 15; // minutos
const snap = (v) => Math.round(v / SNAP) * SNAP;

function DayColumn({ date, tasks, fixed, events = [], now, onSlot, onTask, onFixed, onMove, onMoveFixed }) {
  const { categories } = useStore();
  // Arrastre con el ratón: mover (cuerpo del bloque) o cambiar duración (borde inferior)
  const [drag, setDrag] = useState(null); // { id, mode, dMin, dDur }
  const session = useRef(null);
  const justDragged = useRef(false);

  // kind 'task' → onMove(t, {start, duration}) · kind 'fixed' → onMoveFixed(f, {stamp, startMin, endMin})
  const begin = (ev, t, s, e, mode, kind = 'task') => {
    if (!(kind === 'fixed' ? onMoveFixed : onMove) || ev.button !== 0) return;
    ev.stopPropagation();
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
    const id = kind === 'fixed' ? `fx-${t.id}-${t.occKey}` : t.id;
    session.current = { id, kind, mode, x0: ev.clientX, y0: ev.clientY, s, e, moved: false, dMin: 0, dDur: 0 };
  };
  const track = (ev) => {
    const ss = session.current;
    if (!ss) return;
    const dy = ev.clientY - ss.y0;
    if (!ss.moved && Math.abs(dy) < 4 && Math.abs(ev.clientX - ss.x0) < 4) return;
    ss.moved = true;
    const dMinRaw = (dy / HOUR_H) * 60;
    if (ss.mode === 'resize') {
      ss.dDur = Math.max(snap(ss.e - ss.s + dMinRaw), SNAP) - (ss.e - ss.s);
      ss.dDur = Math.min(ss.dDur, 1440 - ss.e);
    } else {
      ss.dMin = Math.min(Math.max(snap(ss.s + dMinRaw), 0), 1440 - (ss.e - ss.s)) - ss.s;
    }
    setDrag({ id: ss.id, mode: ss.mode, dMin: ss.dMin, dDur: ss.dDur });
  };
  const finish = (ev, t) => {
    const ss = session.current;
    session.current = null;
    setDrag(null);
    if (!ss) return;
    ev.currentTarget.releasePointerCapture?.(ev.pointerId);
    if (!ss.moved) return; // fue un clic: lo gestiona onClick
    justDragged.current = true;
    setTimeout(() => (justDragged.current = false), 0);
    let day = date;
    if (ss.mode === 'move') {
      const col = document.elementsFromPoint(ev.clientX, ev.clientY).find((el) => el.dataset?.day);
      if (col) day = new Date(col.dataset.day);
    }
    const startMin = ss.s + ss.dMin;
    if (ss.kind === 'fixed') {
      const endMin = ss.e + ss.dMin + ss.dDur;
      const stamp = localDateStamp(day);
      if (stamp !== t.date || startMin !== t.startMin || endMin !== t.endMin) onMoveFixed(t, { stamp, startMin, endMin });
      return;
    }
    const when = startOfDay(day);
    when.setMinutes(startMin);
    const duration = ss.e - ss.s + ss.dDur;
    if (when.toISOString() !== new Date(t.start).toISOString() || duration !== (t.duration || DEFAULT_BLOCK_MIN)) {
      onMove(t, { start: when.toISOString(), duration });
    }
  };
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
    <div className="flex-1 relative border-l border-line" data-day={startOfDay(date).toISOString()} onClick={click}>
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
        const key = `fx-${f.id}-${f.occKey}`;
        const dr = drag && drag.id === key ? drag : null;
        const canDrag = !!onMoveFixed && !f.cancelled;
        const sMin = f.startMin;
        const eMin = f.endMin;
        return (
          <div
            key={key}
            role="button"
            tabIndex={0}
            onPointerDown={(ev) => canDrag && begin(ev, f, sMin, eMin, 'move', 'fixed')}
            onPointerMove={track}
            onPointerUp={(ev) => finish(ev, f)}
            onPointerCancel={() => {
              session.current = null;
              setDrag(null);
            }}
            onClick={(ev) => {
              ev.stopPropagation();
              if (!justDragged.current) onFixed?.(f);
            }}
            onKeyDown={(ev) => ev.key === 'Enter' && onFixed?.(f)}
            className={`absolute inset-x-0.5 rounded-md border border-dashed px-1.5 py-0.5 text-left overflow-hidden text-[11px] leading-tight select-none touch-none ${
              canDrag ? 'cursor-grab' : 'cursor-pointer'
            } ${cat ? cat.fixed : 'border-line'} ${f.cancelled ? 'opacity-45' : ''} ${
              dr ? 'z-30 shadow-xl shadow-black/50 !cursor-grabbing ring-2 ring-red-500/70' : 'transition-shadow duration-150 hover:shadow-lg hover:shadow-black/30'
            }`}
            style={{
              position: 'absolute',
              top: ((sMin + (dr?.dMin || 0)) / 60) * HOUR_H + 1,
              height: Math.max((((eMin - sMin) + (dr?.dDur || 0)) / 60) * HOUR_H - 2, 20),
              backgroundImage:
                'repeating-linear-gradient(135deg, rgb(var(--c-ink) / 0.06) 0 6px, transparent 6px 12px)',
            }}
          >
            <span className={`font-medium block truncate text-ink/80 ${f.cancelled ? 'line-through' : ''}`}>
              {blockKind(f) === 'once' ? <Flag size={10} className="inline mr-0.5" /> : <Repeat size={10} className="inline mr-0.5" />}
              {f.title}
            </span>
            <span className="text-muted">
              {f.cancelled ? 'Cancelado' : dr ? `${minToHHMM(sMin + dr.dMin)}–${minToHHMM(eMin + dr.dMin + dr.dDur)}` : `${minToHHMM(sMin)}–${minToHHMM(eMin)}`}
            </span>
            {canDrag && (
              <span
                onPointerDown={(ev) => begin(ev, f, sMin, eMin, 'resize', 'fixed')}
                onPointerMove={track}
                onPointerUp={(ev) => finish(ev, f)}
                className="cursor-ns-resize"
                style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 8 }}
                aria-label="Cambiar duración"
              />
            )}
          </div>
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
        const dr = drag && drag.id === t.id ? drag : null;
        const top = ((s + (dr?.dMin || 0)) / 60) * HOUR_H + 1;
        const height = Math.max((((e - s) + (dr?.dDur || 0)) / 60) * HOUR_H - 2, 20);
        return (
          <div
            key={t.id}
            role="button"
            tabIndex={0}
            onPointerDown={(ev) => begin(ev, t, s, e, 'move')}
            onPointerMove={track}
            onPointerUp={(ev) => finish(ev, t)}
            onPointerCancel={() => {
              session.current = null;
              setDrag(null);
            }}
            onClick={(ev) => {
              ev.stopPropagation();
              if (!justDragged.current) onTask(t);
            }}
            onKeyDown={(ev) => ev.key === 'Enter' && onTask(t)}
            className={`absolute rounded-md border-l-4 px-1.5 py-0.5 text-left overflow-hidden text-[11px] leading-tight select-none touch-none ${
              onMove ? 'cursor-grab' : 'cursor-pointer'
            } ${cat ? cat.block : 'bg-raised border-line'} ${done ? 'opacity-50' : ''} ${overdue ? 'ring-1 ring-red-500' : ''} ${
              dr ? 'z-30 shadow-xl shadow-black/50 !cursor-grabbing ring-2 ring-red-500/70 scale-[1.02]' : 'transition-[box-shadow,transform] duration-150 hover:shadow-lg hover:shadow-black/30'
            }`}
            style={{
              position: 'absolute',
              top,
              height,
              left: `calc(${(lane / lanes) * 100}% + 1px)`,
              width: `calc(${100 / lanes}% - 2px)`,
            }}
          >
            <span className={`font-medium block truncate ${done ? 'line-through' : ''}`}>
              {done && <Check size={10} className="inline mr-0.5" />}
              {t.title}
            </span>
            <span className="text-muted">
              {dr ? `${minToHHMM(s + dr.dMin)}–${minToHHMM(e + dr.dMin + dr.dDur)}` : fmtTime(t.start)}
            </span>
            {onMove && (
              <span
                onPointerDown={(ev) => begin(ev, t, s, e, 'resize')}
                onPointerMove={track}
                onPointerUp={(ev) => finish(ev, t)}
                className="cursor-ns-resize"
                style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 8 }}
                aria-label="Cambiar duración"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function CalendarView({ tasks, fixed = [], events = [], mode, anchor, now, onSlot, onTask, onFixed, onPickDay, onMove, onMoveFixed }) {
  const days =
    mode === 'week'
      ? Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(anchor), i))
      : [startOfDay(anchor)];
  const scroller = useRef(null);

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
                onMove={onMove}
                onMoveFixed={onMoveFixed}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
