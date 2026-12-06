/* Busy Bee admin app: service worker.
   - Keeps the admin "shell" (HTML/JS/CSS/icons) so the app opens instantly and shows a friendly page offline.
   - Never caches /api/ calls, so leads and data are always live.
   - Shows push notifications for new leads. */
const CACHE = 'bb-admin-v1';
const SHELL = ['/admin/', '/admin/manifest.webmanifest', '/admin/icon-192.png'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('bb-admin-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith('/admin')) return;
  // pages: network first (always the latest build), cached shell when offline
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('/admin/', copy)); } return r; })
      .catch(() => caches.match('/admin/').then((r) => r || new Response('<h1 style="font-family:sans-serif">You are offline</h1><p style="font-family:sans-serif">Connect to the internet and reopen the app.</p>', { headers: { 'Content-Type': 'text/html' } }))));
    return;
  }
  // built files have a hash in their name, so a cached copy is always correct
  if (/\.(js|css|woff2?|png|svg|webmanifest)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return r; })));
  }
});

self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Busy Bee Studio', {
    body: d.body || '', tag: d.tag, renotify: !!d.tag, icon: '/admin/icon-192.png', badge: '/admin/badge-96.png',
    data: { url: d.url || '/admin/enquiries' }, vibrate: [120, 60, 120]
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/admin/', location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const win = list.find((c) => c.url.startsWith(location.origin + '/admin'));
    if (win) { win.focus(); return win.navigate ? win.navigate(url) : null; }
    return self.clients.openWindow(url);
  }));
});
