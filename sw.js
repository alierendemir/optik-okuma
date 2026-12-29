// Aynı adreste (alierendemir.github.io) başka uygulamalar da çalıştığı için yalnızca "optik-" ile başlayan eski önbellekler silinir.
const C = 'optik-v5', FILES = ['./', 'index.html', 'omr.js?v=3', 'form.js?v=3', 'aed-uygulamalar.js?v=1', 'manifest.json', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'optik-cevap-formu.pdf', 'optik-cevap-formu-50.pdf'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('optik-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // önce ağ, yoksa önbellek: güncellemeler hemen görünür, internet yokken de açılır
  e.respondWith(fetch(e.request).then(r => { if (r.ok && new URL(e.request.url).origin === location.origin) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
});
