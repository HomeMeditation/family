// Кешує застосунок, щоб він відкривався й без інтернету.
const CACHE = 'family-v4';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('family-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Спершу мережа (оновлення підхоплюються одразу, повз 10-хвилинний кеш GitHub Pages), без мережі — кеш.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./')))
  );
});

// Сповіщення. iOS вимагає показувати кожне, інакше забере дозвіл.
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch { /* порожнє */ }
  e.waitUntil(self.registration.showNotification(m.title || 'Мурмяу', { body: m.body || '', icon: 'icon-192.png', tag: m.tag, data: { tab: m.tab || 'today' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const tab = e.notification.data?.tab || 'today';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const w = list.find(c => c.url.startsWith(self.registration.scope));
    if (w) { w.postMessage({ tab }); return w.focus(); }
    return self.clients.openWindow('./#' + tab);
  }));
});
