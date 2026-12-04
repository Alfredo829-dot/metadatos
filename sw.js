const V = 'metadatos-v2';
const CORE = ['./', 'index.html', 'css/app.css', 'js/util.js', 'js/parsers.js', 'js/strip.js', 'js/email.js', 'js/devices.js', 'js/face.js', 'js/app.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
const VENDOR = ['vendor/exifr.full.umd.js', 'vendor/jszip.min.js', 'vendor/spark-md5.min.js', 'vendor/music-metadata.min.js', 'vendor/mediainfo.min.js', 'vendor/MediaInfoModule.wasm', 'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'vendor/leaflet/images/marker-icon.png', 'vendor/leaflet/images/marker-icon-2x.png', 'vendor/leaflet/images/marker-shadow.png', 'vendor/leaflet/images/layers.png', 'vendor/pdfjs/pdf.min.mjs', 'vendor/pdfjs/pdf.worker.min.mjs', 'vendor/disposable.json'];
self.addEventListener('install', e => { e.waitUntil((async () => { const c = await caches.open(V); await c.addAll(CORE); await Promise.allSettled(VENDOR.map(u => c.add(u))); self.skipWaiting(); })()); });
self.addEventListener('activate', e => { e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== V) await caches.delete(k); await self.clients.claim(); })()); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url); if (u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(V); const hit = await c.match(r, { ignoreSearch: true });
    const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => null);
    if (hit) { if (!/\/vendor\//.test(u.pathname)) net.catch(() => 0); return hit; }
    return (await net) || (r.mode === 'navigate' ? c.match('index.html') : Response.error());
  })());
});
