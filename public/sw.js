/* Only for the notices on the phone: it shows them and opens the app where they point. It keeps no copy of any page,
   so what you see is always the latest. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let n = {}; try { n = e.data.json(); } catch { /* shown all the same: a silent one loses the permission */ }
  e.waitUntil(self.registration.showNotification(n.title || 'Fénix', { body: n.body || 'Te espera tu estudio de hoy.', icon: '/icon-192.png?v=3', badge: '/icon-192.png?v=3', lang: 'es', tag: 'fenix', renotify: true, data: { url: typeof n.url === 'string' && n.url.startsWith('#/') ? n.url : '#/guia' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const go = e.notification.data?.url || '#/guia';
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find((c) => new URL(c.url).pathname.replace(/\/$/, '') === '/app');
    if (open) { try { await open.focus(); open.postMessage({ go }); return; } catch { /* closed meanwhile */ } }
    await self.clients.openWindow(`/app${go}`);
  })());
});
