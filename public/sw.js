/**
 * Service Worker — Majlis Persaraan Pn. Haliza Digital Photobooth (v3.0.0)
 * Precaches application shell, school crest, and all 9 ArtCraft VectorCraft WebP frames.
 * Never caches user photographs, POST uploads, or external API calls.
 */

const CACHE_VERSION = 'haliza-photobooth-v1';

const CORE_SHELL = [
  /* bundled assets */
  './',
  './index.html',
  './config.js',
  './manifest.webmanifest',
  './assets/textures/songket.webp',
  './assets/ornaments/rose-tl.webp',
  './assets/ornaments/rose-br.webp',
  './assets/ornaments/bunga-raya.webp',
  './assets/ornaments/scroll-flourish.webp',
  './assets/textures/paper-ivory-texture.webp',
  './assets/icons/sksj-logo.png',
  './assets/icons/favicon-32.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/frames/hitam-songket-portrait.webp',
  './assets/frames/hitam-songket-group.webp',
  './assets/frames/hitam-songket-strip.webp',
  './assets/frames/gading-bunga-raya-portrait.webp',
  './assets/frames/gading-bunga-raya-group.webp',
  './assets/frames/gading-bunga-raya-strip.webp',
  './assets/frames/marun-floral-portrait.webp',
  './assets/frames/marun-floral-group.webp',
  './assets/frames/marun-floral-strip.webp',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.all(
          CORE_SHELL.map((url) => cache.add(new Request(url, { cache: 'reload' })))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('haliza-photobooth-') && key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put('./index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('./index.html', { cacheName: CACHE_VERSION }))
    );
    return;
  }

  if (url.pathname.endsWith('/config.js')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req, { cacheName: CACHE_VERSION }))
    );
    return;
  }

  event.respondWith(
    caches.match(req, { cacheName: CACHE_VERSION }).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
