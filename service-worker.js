/**
 * NoteScan AI – Service Worker v1.0.1
 * GitHub Pages-kompatibel: bruger relative stier og self.location.pathname
 *
 * NORDIC OPERATIONS STANDARD:
 * Alle PWA-projekter på GitHub Pages bruger denne strategi:
 * - Ingen absolutte stier (ingen leading slash undtagen fra BASE_PATH)
 * - BASE_PATH udledes automatisk af SW-filens placering
 * - Cache-navn inkluderer BASE_PATH-hash så flere projekter ikke kolliderer
 */

'use strict';

const APP_VERSION   = '1.0.1';

// Udled basestien automatisk fra SW-filens URL
// På GitHub Pages: /notescan/service-worker.js → BASE_PATH = /notescan/
// På localhost:    /service-worker.js           → BASE_PATH = /
const BASE_PATH = self.location.pathname.replace(/service-worker\.js$/, '');

// Cache-navn inkluderer basestien så /notescan/ og /safetyscan/ ikke kolliderer
const CACHE_NAME = `notescan-ai-${BASE_PATH.replace(/\//g, '-')}-v${APP_VERSION}`;

// Assets bruger relative stier fra BASE_PATH
const ASSETS = [
  BASE_PATH,               // index.html via directory request
  BASE_PATH + 'index.html',
  BASE_PATH + 'style.css',
  BASE_PATH + 'app.js',
  BASE_PATH + 'manifest.json',
  BASE_PATH + 'icon-192.png',
  BASE_PATH + 'icon-512.png',
];

console.log(`[SW] NoteScan AI v${APP_VERSION} | base: ${BASE_PATH} | cache: ${CACHE_NAME}`);

// ── INSTALL ──────────────────────────────────────────────────
self.addEventListener('install', event => {
  console.log('[SW] Installerer...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS))
      .then(() => {
        console.log('[SW] Alle filer cachet.');
        return self.skipWaiting(); // Tag kontrol øjeblikkeligt
      })
      .catch(err => console.error('[SW] Cache-fejl:', err))
  );
});

// ── ACTIVATE ─────────────────────────────────────────────────
self.addEventListener('activate', event => {
  console.log('[SW] Aktiverer, rydder gamle caches...');
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => {
            console.log('[SW] Sletter gammel cache:', key);
            return caches.delete(key);
          })
      ))
      .then(() => {
        console.log('[SW] Aktiv og klar.');
        return self.clients.claim(); // Tag kontrol over alle åbne faner
      })
  );
});

// ── FETCH ────────────────────────────────────────────────────
self.addEventListener('fetch', event => {
  const { request } = event;

  // Kun GET requests
  if (request.method !== 'GET') return;

  // Kun requests inden for vores scope
  const url = new URL(request.url);
  if (!url.pathname.startsWith(BASE_PATH)) return;

  event.respondWith(
    caches.match(request)
      .then(cached => {
        // Cache hit: returner med det samme, opdater i baggrunden
        if (cached) {
          // Stale-while-revalidate
          const fetchPromise = fetch(request)
            .then(networkResponse => {
              if (networkResponse && networkResponse.status === 200) {
                caches.open(CACHE_NAME).then(cache => {
                  cache.put(request, networkResponse.clone());
                });
              }
              return networkResponse;
            })
            .catch(() => {}); // Ignorer netværksfejl i baggrunden

          return cached;
        }

        // Ikke i cache: hent fra netværket og cache resultatet
        return fetch(request)
          .then(networkResponse => {
            if (!networkResponse || networkResponse.status !== 200) {
              return networkResponse;
            }
            caches.open(CACHE_NAME).then(cache => {
              cache.put(request, networkResponse.clone());
            });
            return networkResponse;
          })
          .catch(() => {
            // Offline fallback: returner index.html for navigation-requests
            if (request.destination === 'document') {
              return caches.match(BASE_PATH + 'index.html');
            }
          });
      })
  );
});

// ── BESKED FRA APP ───────────────────────────────────────────
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') {
    console.log('[SW] SKIP_WAITING modtaget – opdaterer...');
    self.skipWaiting();
  }

  if (event.data?.type === 'GET_VERSION') {
    event.source?.postMessage({ type: 'VERSION', version: APP_VERSION, cacheName: CACHE_NAME });
  }
});
