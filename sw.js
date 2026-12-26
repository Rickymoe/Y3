// Lagrer alle filene lokalt, slik at sidene virker uten nett.
// Nye filer må inn i FILER, og VERSJON må økes når innholdet endres.
const VERSJON = 'y3-v8';
const FILER = [
  './',
  'index.html',
  'epleys-manover.html',
  'css/style.css',
  'js/main.js',
  'js/stillinger.js',
  'js/figur.js',
  'js/logg.js',
  'js/lyd.js',
  'js/epley.js',
  'partials/header.html',
  'partials/footer.html',
  'images/ikon.svg',
  'manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSJON)
      .then((c) => c.addAll(FILER.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((navn) => Promise.all(navn.filter((n) => n.startsWith('y3-') && n !== VERSJON).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Nett først, så innholdet er ferskt. Lageret brukes når nettet mangler.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((svar) => {
        if (svar.ok) {
          const kopi = svar.clone();
          e.waitUntil(caches.open(VERSJON).then((c) => c.put(e.request, kopi)));
        }
        return svar;
      })
      .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error())
  );
});
