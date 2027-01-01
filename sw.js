// AVROK service worker: makes the site installable as an app (PWA).
// Network-first, so a new deploy always shows up; the cached copy is only a
// fallback when the phone is offline. Cross-origin requests (Firebase, CDNs)
// are never touched.
const CACHE = 'avrok-shell-v22';
const SHELL = [
  '/', '/pdf-viewer.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png',
  '/css/style.css',
  '/js/register-sw.js',
  '/js/firebase.js',
  '/js/splash-check.js',
  '/js/role-gate.js',
  '/js/price-list.js',
  '/js/bill.js',
  '/js/qr-amount.js',
  '/js/bill-delete-sync.js',
  '/js/quotation.js',
  '/js/splash.js',
  '/js/update.js',
  '/js/ai-fill.js',
  '/js/dashboard.js',
  '/js/login-bg.js',
  '/js/data/pdf-fonts.js',
  '/assets/img/login-art.jpg',
  '/assets/img/menu-logo.jpg',
  '/assets/img/quotation-logo.jpg',
  '/assets/img/quotation-round-stamp.png',
  '/assets/img/quotation-sign.png',
  '/assets/img/quality-badge.jpg',
  '/assets/img/thank-you.jpg',
  '/assets/img/auth-sign.png',
  '/avrok-logo.jpg',
  '/assets/services-strip.png',
  '/assets/stamp.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); }
      return res;
    }).catch(() => caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('/') : undefined)))
  );
});
