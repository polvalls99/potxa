// Primer la xarxa i, si no n'hi ha, l'última còpia: sempre hi ha la versió bona i obre sense connexió.
const C = 'potxa-19';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r.mode === 'navigate' ? r : new Request(r, { cache: 'no-cache' })).then(a => { if (a.ok) { const c = a.clone(); caches.open(C).then(k => k.put(r, c)); } return a; }).catch(async () => (await caches.match(r, { ignoreSearch: true })) || Response.error()));
});
