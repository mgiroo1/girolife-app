// Notificaciones locales del Modo Dictador (solo en la app Android; en web no hace nada).
// Se programa una notificación para el momento en que vence cada tarea planificada
// y cada bloque fijo vigilado por el Dictador.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { endOf } from '../lib/dates.js';
import { upcomingTracked } from '../lib/fixed.js';

const isNative = () => Capacitor.isNativePlatform();
const MAX_SCHEDULED = 60;
const TEST_ID = 2147483001; // id reservado para la prueba (no lo toca la sincronización)

const hashId = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (Math.abs(h) % 2147483000) + 1;
};

export const notificationsAvailable = isNative;

export async function ensurePermission() {
  if (!isNative()) return false;
  let p = await LocalNotifications.checkPermissions();
  if (p.display !== 'granted') p = await LocalNotifications.requestPermissions();
  return p.display === 'granted';
}

export async function cancelAll() {
  if (!isNative()) return;
  try {
    const { notifications } = await LocalNotifications.getPending();
    const mine = notifications.filter((n) => n.id !== TEST_ID);
    if (mine.length) await LocalNotifications.cancel({ notifications: mine.map((n) => ({ id: n.id })) });
  } catch (e) {
    console.warn('cancelAll', e);
  }
}

export async function syncNotifications(tasks, fixed = [], fixedLog = [], extra = []) {
  if (!isNative()) return;
  try {
    await cancelAll();
    const now = new Date();
    const items = [
      ...tasks
        .filter((t) => t.status === 'planned' && t.start)
        .map((t) => ({ key: t.id, title: t.title, at: endOf(t) })),
      ...upcomingTracked(fixed, fixedLog, now),
      ...extra, // entregas vigiladas: { key, title, at }
    ]
      .filter((x) => x.at.getTime() > now.getTime())
      .sort((a, b) => a.at - b.at)
      .slice(0, MAX_SCHEDULED);

    const notifications = items.map((x) => ({
      id: hashId(x.key),
      title: 'El Dictador te vigila',
      body: `¿Has hecho «${x.title}»?`,
      schedule: { at: x.at, allowWhileIdle: true },
    }));
    if (notifications.length) await LocalNotifications.schedule({ notifications });
  } catch (e) {
    console.warn('syncNotifications', e);
  }
}

// Prueba desde Ajustes: pide permiso y lanza una notificación del Dictador en unos segundos.
export async function sendTestNotification(seconds = 5) {
  if (!isNative()) return { ok: false, reason: 'web' };
  const granted = await ensurePermission();
  if (!granted) return { ok: false, reason: 'permission' };
  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: TEST_ID,
          title: 'El Dictador te vigila',
          body: '¿Has hecho lo que tenías que hacer? Esto es una prueba. De momento.',
          schedule: { at: new Date(Date.now() + seconds * 1000), allowWhileIdle: true },
        },
      ],
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'error', error: String(e?.message || e) };
  }
}
