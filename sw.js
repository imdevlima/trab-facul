/* Service worker: guarda o app em cache para funcionar offline. Aumente VERSION ao publicar mudanças. */
const VERSION = 'soma-v6';
const ARQUIVOS = ['./', 'index.html', 'loja.html', 'app.css', 'loja.css', 'style.css', 'fonts.css', 'shared.js', 'script.js', 'loja.js', 'manifest.json',
  'icons/icon-192.png', 'icons/icon-512.png', ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => `images/p${n}.jpg`), ...[400, 500, 600, 700, 800].map(w => `fonts/inter-${w}.ttf`)];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

/* Responde do cache e atualiza em segundo plano quando há internet */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => {
    const cached = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => cached);
    return cached || net;
  }));
});
