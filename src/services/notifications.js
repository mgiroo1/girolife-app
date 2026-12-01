// Notificaciones locales del Modo Dictador (solo en la app Android; en web no hace nada).
// Se programa una notificación para el momento en que vence cada tarea planificada.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { endOf } from '../lib/dates.js';

const isNative = () => Capacitor.isNativePlatform();
const MAX_SCHEDULED = 60;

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
    if (notifications.length) {
      await LocalNotifications.cancel({ notifications: notifications.map((n) => ({ id: n.id })) });
    }
  } catch (e) {
    console.warn('cancelAll', e);
  }
}

export async function syncNotifications(tasks) {
  if (!isNative()) return;
  try {
    await cancelAll();
    const now = Date.now();
    const notifications = tasks
      .filter((t) => t.status === 'planned' && t.start)
      .map((t) => ({ t, at: endOf(t).getTime() }))
      .filter((x) => x.at > now)
      .sort((a, b) => a.at - b.at)
      .slice(0, MAX_SCHEDULED)
      .map(({ t, at }) => ({
        id: hashId(t.id),
        title: 'El Dictador te vigila',
        body: `¿Has hecho «${t.title}»?`,
        schedule: { at: new Date(at), allowWhileIdle: true },
      }));
    if (notifications.length) await LocalNotifications.schedule({ notifications });
  } catch (e) {
    console.warn('syncNotifications', e);
  }
}
