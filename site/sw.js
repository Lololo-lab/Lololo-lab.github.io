const V = 'vk-4aa33e17';
const SHELL = ['/', '/c-427Z5ASM.js',  '/app.css', '/app.js', '/f/golos-cyr.woff2', '/f/golos-lat.woff2', '/f/unb-cyr.woff2', '/i/192.png', '/manifest.webmanifest'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
// Свои файлы: сначала сеть, без сети берём сохранённую копию. Данные кабинета не сохраняем.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request).then((r) => r || (e.request.mode === 'navigate' ? caches.match('/') : Response.error()))));
});
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* пустое */ }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'ВЕКТОР', { body: d.body || '', tag: d.tag, renotify: !!d.tag, icon: '/i/192.png', badge: '/i/badge.png', data: { url: d.url || '/' } }),
    self.clients.matchAll({ type: 'window' }).then((l) => l.forEach((c) => c.postMessage('update'))),
  ]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (l) => { const c = l[0]; if (c) { try { await c.navigate(url); return await c.focus(); } catch { /* откроем новое окно */ } } return self.clients.openWindow(url); }));
});
