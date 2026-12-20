const C = 'optik-v2', FILES = ['./', 'index.html', 'omr.js?v=2', 'form.js?v=2', 'manifest.json', 'icon.svg', 'optik-cevap-formu.pdf', 'optik-cevap-formu-50.pdf'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // önce ağ, yoksa önbellek: güncellemeler hemen görünür, internet yokken de açılır
  e.respondWith(fetch(e.request).then(r => { if (r.ok && new URL(e.request.url).origin === location.origin) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
});
