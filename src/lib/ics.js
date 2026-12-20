// Importación de un calendario .ics (Google Calendar → Configuración → Importar y exportar → Exportar).
// Es una importación única: los eventos pasan a ser bloques propios de la Agenda, editables, sin sincronizar.
//
//  · Evento suelto                       → bloque puntual
//  · Repetición semanal simple           → bloque recurrente (con fecha de inicio `from`, fin `until` y días cancelados)
//  · Otras repeticiones (diaria, mensual, anual, cada N semanas) → se expanden en bloques puntuales dentro de la ventana
//  · Eventos de todo el día y cancelados → se omiten (se cuentan en el resumen)
import { localDateStamp } from './dates.js';

const pad = (n) => String(n).padStart(2, '0');
const DAYS = { MO: 0, TU: 1, WE: 2, TH: 3, FR: 4, SA: 5, SU: 6 };
const wd = (d) => (d.getDay() + 6) % 7;
const stampOf = (d) => localDateStamp(d);
const dayNum = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); // inmune al cambio de hora
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// Texto → líneas lógicas (une las líneas «plegadas»)
function unfold(text) {
  return text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n').filter(Boolean);
}
const unescape = (v) => v.replace(/\\n/gi, ' ').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');

function parseLine(line) {
  const i = line.indexOf(':');
  if (i < 0) return null;
  const head = line.slice(0, i);
  const [name, ...ps] = head.split(';');
  const params = {};
  for (const p of ps) {
    const [k, v] = p.split('=');
    params[k.toUpperCase()] = (v || '').replace(/"/g, '');
  }
  return { name: name.toUpperCase(), params, value: line.slice(i + 1) };
}

// Hora de pared en una zona horaria → Date real
function zoned(y, mo, d, h, mi, s, tz) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  try {
    const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    const off = (t) => {
      const p = Object.fromEntries(fmt.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
      return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t;
    };
    const first = guess - off(guess);
    return new Date(guess - off(first));
  } catch {
    return new Date(y, mo - 1, d, h, mi, s); // zona desconocida: se toma como hora local
  }
}

// «20261220T203000Z», «20261220T203000» (+TZID) o «20261220» (todo el día)
export function parseIcsDate(value, params = {}) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim());
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  if (m[4] === undefined) return { date: new Date(y, mo - 1, d), allDay: true };
  const [h, mi, s] = [+m[4], +m[5], +(m[6] || 0)];
  if (m[7]) return { date: new Date(Date.UTC(y, mo - 1, d, h, mi, s)), allDay: false };
  if (params.TZID) return { date: zoned(y, mo, d, h, mi, s, params.TZID), allDay: false };
  return { date: new Date(y, mo - 1, d, h, mi, s), allDay: false };
}

function parseRRule(v) {
  const r = {};
  for (const part of v.split(';')) {
    const [k, val] = part.split('=');
    r[k.toUpperCase()] = val;
  }
  const byday = (r.BYDAY || '').split(',').filter(Boolean);
  const plain = byday.every((x) => /^[A-Z]{2}$/.test(x));
  return {
    freq: r.FREQ,
    interval: Math.max(1, parseInt(r.INTERVAL || '1', 10)),
    count: r.COUNT ? parseInt(r.COUNT, 10) : null,
    until: r.UNTIL ? parseIcsDate(r.UNTIL)?.date || null : null,
    byday: plain ? byday.map((x) => DAYS[x]).filter((x) => x !== undefined) : null, // null = con ordinal (1MO…): no soportado
    complex: !!(r.BYSETPOS || r.BYMONTHDAY || r.BYMONTH || r.BYWEEKNO || r.BYYEARDAY) || !plain,
  };
}

export function parseEvents(text) {
  const lines = unfold(text);
  const events = [];
  let cur = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') cur = { ex: [] };
    else if (line === 'END:VEVENT') {
      if (cur) events.push(cur);
      cur = null;
    } else if (cur) {
      const p = parseLine(line);
      if (!p) continue;
      if (p.name === 'UID') cur.uid = p.value;
      else if (p.name === 'SUMMARY') cur.summary = unescape(p.value).trim();
      else if (p.name === 'STATUS') cur.status = p.value.trim().toUpperCase();
      else if (p.name === 'DTSTART') cur.start = parseIcsDate(p.value, p.params);
      else if (p.name === 'DTEND') cur.end = parseIcsDate(p.value, p.params);
      else if (p.name === 'RRULE') cur.rrule = parseRRule(p.value);
      else if (p.name === 'EXDATE') for (const v of p.value.split(',')) { const x = parseIcsDate(v, p.params); if (x) cur.ex.push(stampOf(x.date)); }
      else if (p.name === 'RECURRENCE-ID') cur.recId = parseIcsDate(p.value, p.params);
    }
  }
  return events.filter((e) => e.start && e.start.date);
}

const minOf = (d) => d.getHours() * 60 + d.getMinutes();
function span(ev) {
  const s = ev.start.date;
  let e = ev.end?.date && ev.end.date > s ? ev.end.date : new Date(s.getTime() + 30 * 60000);
  const startMin = minOf(s);
  let endMin = stampOf(e) === stampOf(s) ? minOf(e) : 1439; // si cruza la medianoche se recorta al final del día
  if (endMin <= startMin) endMin = Math.min(1439, startMin + 30);
  return { startMin, endMin };
}

// Fechas (inicio de día local) en que ocurre un evento recurrente, entre from y to (ambas incluidas)
function occurrenceDays(ev, from, to) {
  const r = ev.rrule;
  const start = dayStart(ev.start.date);
  const days = [];
  let count = 0;
  const limit = r.until ? dayStart(r.until) : null;
  const end = limit && limit < to ? limit : to;
  const set = r.freq === 'WEEKLY' ? (r.byday?.length ? r.byday : [wd(start)]) : null;
  for (let i = 0, d = new Date(start); d <= end && i < 6000; i++, d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)) {
    let hit = false;
    if (r.freq === 'DAILY') hit = i % r.interval === 0;
    else if (r.freq === 'WEEKLY') {
      const weeks = Math.floor((dayNum(d) - dayNum(start) + wd(start)) / 7); // semanas (desde el lunes) respecto a la del inicio
      hit = set.includes(wd(d)) && weeks % r.interval === 0;
    } else if (r.freq === 'MONTHLY') {
      const months = (d.getFullYear() - start.getFullYear()) * 12 + d.getMonth() - start.getMonth();
      hit = d.getDate() === start.getDate() && months % r.interval === 0;
    } else if (r.freq === 'YEARLY') {
      hit = d.getMonth() === start.getMonth() && d.getDate() === start.getDate() && (d.getFullYear() - start.getFullYear()) % r.interval === 0;
    }
    if (!hit) continue;
    count++;
    if (r.count && count > r.count) break;
    if (d >= from) days.push(new Date(d));
  }
  return days;
}

export function icsToBlocks(text, opts = {}) {
  const { now = new Date(), category = null, subcategory = null, pastDays = 60, futureDays = 400, uid = () => Math.random().toString(36).slice(2) } = opts;
  const from = dayStart(new Date(now.getTime() - pastDays * 86400000));
  const to = dayStart(new Date(now.getTime() + futureDays * 86400000));
  const fromStamp = stampOf(from);
  const events = parseEvents(text);

  // Cambios de una sola ocurrencia (RECURRENCE-ID) por UID
  const changes = {};
  for (const ev of events) if (ev.recId) (changes[ev.uid] ||= {})[stampOf(ev.recId.date)] = ev;

  const stats = { total: 0, blocks: 0, weekly: 0, expanded: 0, single: 0, allDay: 0, cancelled: 0, old: 0, unsupported: 0 };
  const unsupported = [];
  const blocks = [];
  const mk = (title, kind, date, days, startMin, endMin, extra = {}) => ({
    id: uid(), kind, date, title, category, subcategory, days, startMin, endMin, track: false, overrides: {}, trackedSince: null, ...extra,
  });

  for (const ev of events) {
    if (ev.recId) continue; // se aplica a su serie
    stats.total++;
    const title = ev.summary || '(sin título)';
    if (ev.status === 'CANCELLED') { stats.cancelled++; continue; }
    if (ev.start.allDay) { stats.allDay++; continue; }
    const { startMin, endMin } = span(ev);
    const ch = changes[ev.uid] || {};
    const baseId = ev.uid || `${title}@${stampOf(ev.start.date)}`;

    if (!ev.rrule) {
      if (dayStart(ev.start.date) < from) { stats.old++; continue; }
      blocks.push(mk(title, 'once', stampOf(ev.start.date), [], startMin, endMin, { icsUid: `${baseId}@${stampOf(ev.start.date)}` }));
      stats.single++;
      continue;
    }

    const r = ev.rrule;
    if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(r.freq) || r.complex) {
      stats.unsupported++;
      unsupported.push(title);
      continue;
    }

    const simpleWeekly = r.freq === 'WEEKLY' && r.interval === 1;
    if (simpleWeekly) {
      const set = r.byday?.length ? r.byday : [wd(ev.start.date)];
      // último día de la serie: UNTIL o, con COUNT, la última ocurrencia calculada
      let until = r.until ? stampOf(r.until) : null;
      if (r.count) {
        const all = occurrenceDays(ev, dayStart(ev.start.date), new Date(ev.start.date.getFullYear() + 10, 0, 1));
        if (all.length) until = stampOf(all[all.length - 1]);
      }
      if (until && until < fromStamp) { stats.old++; continue; }
      const overrides = {};
      for (const s of ev.ex) overrides[s] = { cancelled: true };
      for (const [orig, c] of Object.entries(ch)) {
        const cs = c.status === 'CANCELLED' ? null : span(c);
        if (!cs) { overrides[orig] = { cancelled: true }; continue; }
        const o = { startMin: cs.startMin, endMin: cs.endMin };
        if (stampOf(c.start.date) !== orig) o.moveTo = stampOf(c.start.date);
        overrides[orig] = o;
      }
      blocks.push(mk(title, 'weekly', null, [...set].sort((a, b) => a - b), startMin, endMin, {
        from: stampOf(ev.start.date), ...(until ? { until } : {}), overrides, icsUid: baseId,
      }));
      stats.weekly++;
      continue;
    }

    // Resto de repeticiones: se expanden a bloques puntuales dentro de la ventana
    const exSet = new Set(ev.ex);
    for (const d of occurrenceDays(ev, from, to)) {
      const s = stampOf(d);
      if (exSet.has(s)) continue;
      const c = ch[s];
      if (c && c.status === 'CANCELLED') continue;
      const sp = c ? span(c) : { startMin, endMin };
      const date = c ? stampOf(c.start.date) : s;
      blocks.push(mk(c?.summary || title, 'once', date, [], sp.startMin, sp.endMin, { icsUid: `${baseId}@${s}` }));
      stats.expanded++;
    }
  }
  stats.blocks = blocks.length;
  return { blocks, stats, unsupported };
}
