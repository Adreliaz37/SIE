/* Notices on this device: ask permission, tell the server where to send them, and open the screen of the one touched.
   On an iPhone they only work from the icon on the home screen (iOS 16.4 or newer) and only after a tap. */
import { api } from './core.js';

const FLAG = 'ruta70-avisos';
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
/* 'on' | 'off' | 'blocked' (the phone says no) | 'install' (an iPhone outside its icon) | 'none' */
export function status() {
  if (!can()) return ios() && !installed() ? 'install' : 'none';
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' && localStorage.getItem(FLAG) === '1' ? 'on' : 'off';
}
export const isOn = () => status() === 'on';
/* the home offers it once, on the phone's own app, until its screen has been opened */
export const offer = () => installed() && status() === 'off' && !localStorage.getItem(FLAG);
export const seen = () => { if (!localStorage.getItem(FLAG)) localStorage.setItem(FLAG, '0'); };

const bytes = (k) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (k.length % 4)) % 4)), (c) => c.charCodeAt(0));
const worker = async () => { await navigator.serviceWorker.register('/sw.js'); return navigator.serviceWorker.ready; };
export const warm = () => { if (can()) worker().catch(() => {}); };
async function subscribe(key) {
  const reg = await worker(), want = bytes(key); let sub = await reg.pushManager.getSubscription();
  const has = sub?.options?.applicationServerKey && new Uint8Array(sub.options.applicationServerKey);
  if (has && (has.length !== want.length || has.some((b, i) => b !== want[i]))) { await sub.unsubscribe(); sub = null; } // the server has another key now
  return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want });
}
export async function on() {
  if (await Notification.requestPermission() !== 'granted') return false; // first of all: an iPhone only asks right after the tap
  const { key } = await api('/api/avisos');
  await api('/api/avisos', { sub: (await subscribe(key)).toJSON() });
  localStorage.setItem(FLAG, '1'); return true;
}
/* `pause`: signing out. This device stops getting them and they come back when signing in again. */
export async function off(pause) {
  const was = isOn(); if (!pause) localStorage.setItem(FLAG, '0'); if (!can() || (pause && !was)) return;
  const sub = await (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription();
  if (sub) { await api('/api/avisos/quitar', { endpoint: sub.endpoint }); if (!pause) await sub.unsubscribe(); }
}
/* each time the app opens: the address can change on its own, and the server should have the current one */
export async function keep() { if (isOn()) try { const { key } = await api('/api/avisos'); await api('/api/avisos', { sub: (await subscribe(key)).toJSON() }); } catch { /* offline: next time */ } }
export async function test() { const sub = await (await worker()).pushManager.getSubscription(); return sub ? api('/api/avisos/prueba', { endpoint: sub.endpoint }) : { error: 'apagado' }; }
export function listen() {
  if (!can()) return;
  navigator.serviceWorker.addEventListener('message', (e) => { const go = e.data?.go; if (typeof go === 'string' && go.startsWith('#/') && !location.hash.startsWith('#/simulacro/run')) location.hash = go; }); // never over a timed exam
}
