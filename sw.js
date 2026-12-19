/* =========================================================
   Brain Storm service worker
   Caches the app shell and games so the site opens offline
   and the games work offline.
   Never caches account, auth or results API responses:
   requests to Supabase (another origin) are passed straight
   to the network and are not stored.
   ========================================================= */
'use strict';

const CACHE_NAME = 'brainstorm-shell-v9';
const SHELL = [
  'index.html',
  'iq.html',
  'recover.html',
  'recover.js',
  'classroom.html',
  'classroom.css',
  'privacy.html',
  'terms.html',
  'contact.html',
  'contact.js',
  'styles.css',
  'kids.css',
  'iq.css',
  'account.css',
  'plan.css',
  'legal.css',
  'theme.css',
  'theme.js',
  'manifest.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'app.js',
  'games.js',
  'kids.js',
  'points.js',
  'plan.js',
  'plan-ui.js',
  'account.js',
  'iq-core.js',
  'iq-bank.js',
  'adult-bank.js',
  'iq-scale.js',
  'iq.js',
  'pwa.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(SHELL.map(function (path) {
        return cache.add(new Request(path, { cache: 'reload' })).catch(function () { /* skip one missing file */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isApiPath(path) {
  return /^\/(rest|auth|realtime|storage|functions)\//.test(path);
}

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  /* Another origin (for example Supabase): do not touch or cache it. */
  if (url.origin !== self.location.origin) return;
  /* Account, auth and results API paths: network only, never cached. */
  if (isApiPath(url.pathname)) return;
  /* The admin page and teacher class page are not cached in the shared app shell. */
  if (url.pathname.endsWith('/admin.html') || url.pathname.endsWith('/admin.js') || url.pathname.endsWith('/admin.css') ||
      url.pathname.endsWith('/class.html') || url.pathname.endsWith('/class.js') || url.pathname.endsWith('/class.css')) return;

  /* Pages: try the network first so updates show; use the cache offline. */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () {
        const file = url.pathname.split('/').pop() || 'index.html';
        return caches.match(req).then(function (hit) {
          return hit || caches.match(file) || caches.match('index.html');
        });
      })
    );
    return;
  }

  /* Static files: cache first, then fill the cache from the network. */
  event.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      });
    })
  );
});
