/**
 * BursarIQ Service Worker v6
 * Offline-first PWA caching for Desktop, Tablet, iOS, and Android
 */
const CACHE_NAME = 'bursariq-v6';
const OFFLINE_URL = './index.html';

const PRE_CACHE = [
  './index.html',
  './login.html',
  './admin/index.html',
  './dashboard.html',
  './school.config.js',
  './css/custom.css',
  './js/data.js',
  './js/app.js',
  './js/auth.js',
  './js/reports.js',
  './js/dps-students.js',
  './manifest.json',
  './assets/images/bursariq-logo.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRE_CACHE.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;
  if (!url.origin.startsWith(self.location.origin.substring(0, 5)) && !url.origin.includes('localhost')) return;

  if (url.origin === self.location.origin || url.hostname === 'localhost') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request).then(r => r || caches.match(OFFLINE_URL)))
    );
  }
});
