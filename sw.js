// sw.js — NitroIDE PWA service worker (network-first for pages + script.js, cache-first for vendor assets)
const CACHE = 'nitroide-v517';
// The ?v= number every page uses for styles.css and script.js. Change all of them together.
const ASSET_VERSION = '314';
// Vendor runtime cache: stable across app deploys. Monaco (~15.2MB on disk,
// lazy chunks included) and other
// /vendor/* files are fetched once and kept here. The app-shell CACHE above is
// wiped on every deploy — Pulse bumps it ~4x/day — which used to force a full
// Monaco re-download on the next codebox visit, and every re-download is
// another chance for a transient failure to kill the editor (Sentry
// JAVASCRIPT-5/-7/-8, Nov 2026). Bump VENDOR_CACHE only when a file under
// /vendor/ actually changes.
// v4 (2026-12-28): refreshed once.
const VENDOR_CACHE = 'nitroide-vendor-v4';

const APP_SHELL = [
  '/',
  '/index.html',
  '/tools/codebox.html',
  '/styles.css',
  '/script.js',
  '/search-index.json',
  '/manifest.json',
  '/favicon.ico',
  '/logo/logo_white.png',
  '/logo/logo_black.png',
  // Self-hosted LZString (share-link compression, MIT)
  '/vendor/lz-string/lz-string.min.js',
  // Self-hosted JSZip (ZIP export/import, MIT) — was jsdelivr CDN, self-hosted 2026-11-01 so export works without a third-party host
  '/vendor/jszip/jszip.min.js',
  // Self-hosted Emmet for Monaco (emmet-monaco-es 5.7.0, MIT)
  '/vendor/emmet/emmet-monaco.min.js',
  // NOTE (2026-10-13): Monaco is NOT precached — a homepage
  // visitor who never opens the IDE used to download all of it during SW install.
  // Monaco is runtime-cached on first IDE use instead (see the cache-first
  // branch in the fetch handler below: first use fetches from network, then
  // stores the response in VENDOR_CACHE).
  // Self-hosted fonts (vendor/fonts)
  '/vendor/fonts/Inter-400.woff2',
  '/vendor/fonts/Inter-500.woff2',
  '/vendor/fonts/Inter-600.woff2',
  '/vendor/fonts/Inter-700.woff2',
  '/vendor/fonts/Inter-800.woff2',
  '/vendor/fonts/JetBrainsMono-400.woff2',
  '/vendor/fonts/JetBrainsMono-500.woff2',
  '/vendor/fonts/JetBrainsMono-700.woff2',
  // Self-hosted Phosphor icons (vendor/icons) — only weights actually used (bold/fill/duotone)
  '/vendor/icons/phosphor/bold/style.css',
  '/vendor/icons/phosphor/fill/style.css',
  '/vendor/icons/phosphor/duotone/style.css'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => {
        // Pages request these two with ?v=, so a new page can never meet an old
        // copy in a CDN. Precache that same version, stored under the bare path.
        const own = ['/styles.css', '/script.js'];
        const fresh = APP_SHELL.filter((u) => own.indexOf(u) < 0).map((u) => u.indexOf('/vendor/') === 0 ? u : new Request(u, { cache: 'reload' }));
        return cache.addAll(fresh).then(() => Promise.all(own.map((u) => fetch(u + '?v=' + ASSET_VERSION, { cache: 'reload' }).then((r) => {
          if (!r.ok) throw new Error(u + ' ' + r.status);
          return cache.put(u, r);
        }))));
      })
      .then(() => self.skipWaiting())
      .catch((err) => {
        // Audit 2026-10-31 (#15): a failed precache must FAIL the install, not
        // skipWaiting into a half-populated cache. The old worker keeps serving
        // and the browser retries install on the next navigation.
        console.error('NitroIDE SW: precache failed, install aborted:', err);
        throw err;
      })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf('nitroide-') === 0 && k !== CACHE && k !== VENDOR_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});


// Retry a vendor fetch once after ~400 ms: a single transient network blip
// (Sentry JAVASCRIPT-5/-8, Nov 2026) should not kill the editor. Retries
// both fetch() rejections (network-level) and HTTP error responses
// (status >= 500 or 404) for /vendor/ files — fetch() resolves for HTTP
// errors, so the old .catch-only retry never fired for them. Only helps
// SW-controlled loads (returning visitors); a first-visit load is not
// intercepted by the SW at all, so it cannot benefit from this retry.
function fetchWithVendorRetry(request, isVendor) {
  function delay(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function once() { return fetch(request); }
  return once().then(function (response) {
    if (isVendor && !response.ok && (response.status >= 500 || response.status === 404)) return delay(400).then(once);
    return response;
  }, function (err) {
    if (!isVendor) throw err;
    return delay(400).then(once);
  });
}

// Scoped cache lookup: vendor files check VENDOR_CACHE first, then the app
// cache (precached lz-string/jszip/fonts/icons live there). Everything else
// only checks the app cache, so a stale vendor entry can never answer a
// non-vendor request (or vice versa).
function matchScopedCache(cacheKey, isVendor) {
  if (!isVendor) return caches.open(CACHE).then((cache) => cache.match(cacheKey));
  return caches.open(VENDOR_CACHE)
    .then((cache) => cache.match(cacheKey))
    .then((hit) => hit || caches.open(CACHE).then((cache) => cache.match(cacheKey)));
}

// Store a response copy without floating the promise: waitUntil keeps the
// worker alive for large vendor files (ts.worker is ~7MB), and the catch
// keeps quota/206 failures from surfacing as unhandled rejections.
function putInCache(event, cacheName, cacheKey, response) {
  try {
    const copy = response.clone();
    const done = caches.open(cacheName)
      .then((cache) => cache.put(cacheKey, copy))
      .catch(() => {});
    try { event.waitUntil(done); } catch (e) {}
  } catch (e) {}
}

function offlineResponse() {
  return new Response('You are offline and this page is not cached yet.', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Only intercept same-origin GET requests (all core assets are self-hosted now)
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.headers && request.headers.has('range')) return;
  // ads.txt must always be served fresh (AdSense crawler + account verification).
  // devto-latest.json too: it is the same-origin fallback for the dev.to API
  // fetch, refreshed by the publishing pipeline on every Pulse update.
  // /api/* (forms backend + admin) must never be cached: submissions and
  // stats have to be live on every request.
  try { var ffp = new URL(request.url).pathname; if (ffp === '/ads.txt' || ffp === '/llms.txt' || ffp === '/llms-full.txt' || ffp === '/pricing.md' || ffp === '/rss.xml' || ffp === '/rss-changelog.xml' || ffp === '/assets/devto-latest.json' || ffp.indexOf('/api/') === 0) return; } catch (e) {}
  // Share links (?code=, ?gist=, ...) all serve the same HTML shell — cache document
  // navigations under the bare path so unique URLs can't bloat the cache.
  var cacheKey = request;
  var isDocument = false;
  try {
    var u = new URL(request.url);
    isDocument = (request.mode === 'navigate' || request.destination === 'document');
    if (u.search && (isDocument || u.pathname === '/script.js' || u.pathname === '/styles.css')) cacheKey = u.origin + u.pathname;
  } catch (e) {}
  // Network-first for pages and the main logic bundle: deploys show up on the
  // next refresh instead of hiding behind the cache. Cache is offline fallback.
  // Heavy vendor assets (fonts, icons) stay cache-first for fast loads. Monaco is
  // also cache-first here on first IDE use — it is just no longer precached.
  var networkFirst = isDocument;
  try { var pth = new URL(request.url).pathname; if (pth === '/script.js' || pth === '/styles.css') networkFirst = true; } catch (e) {}
  if (networkFirst) {
    event.respondWith(
      fetch(request).then(function (response) {
        // Audit 2026-10-31 (#15): never cache a failed response — a cached
        // 404/500 would keep serving the failure after the network recovers.
        if (response.ok) putInCache(event, CACHE, cacheKey, response);
        return response;
      }).catch(function () {
        return matchScopedCache(cacheKey, false).then(function (hit) { return hit || offlineResponse(); });
      })
    );
    return;
  }
  // Vendor files go to the stable VENDOR_CACHE (see above) so app deploys
  // don't wipe them; everything else runtime-cached goes to CACHE.
  var isVendor = false;
  try { isVendor = new URL(request.url).pathname.indexOf('/vendor/') === 0; } catch (e) {}
  event.respondWith(
    matchScopedCache(cacheKey, isVendor).then((cached) =>
      cached || fetchWithVendorRetry(request, isVendor).then((response) => {
        // Audit 2026-10-31 (#15): same rule as the network-first branch —
        // only cache successful responses.
        if (response.ok) putInCache(event, isVendor ? VENDOR_CACHE : CACHE, cacheKey, response);
        return response;
      }).catch(() => matchScopedCache(cacheKey, isVendor).then((hit) => hit || offlineResponse()))
    )
  );
});
