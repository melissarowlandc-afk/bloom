const CACHE_NAME = 'bloom-0.8.0';
const PRECACHE = [
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './sw.js',
  './icons/bloom.svg',
  './icons/bloom-180.png',
  './icons/bloom-192.png',
  './icons/bloom-512.png',
  './icons/bloom-maskable-512.png',
  './src/app.js',
  './src/appointments.js',
  './src/art.js',
  './src/backup-dialogs.js',
  './src/backup.js',
  './src/bump-dialogs.js',
  './src/bump-screen.js',
  './src/bump.js',
  './src/charts.js',
  './src/checkins.js',
  './src/checklist-data.js',
  './src/checklist-dialogs.js',
  './src/checklist-screen.js',
  './src/checklists.js',
  './src/compare.js',
  './src/contraction-dialogs.js',
  './src/contraction-screen.js',
  './src/contractions.js',
  './src/dates.js',
  './src/dose-dialogs.js',
  './src/entry-dialogs.js',
  './src/history-screen.js',
  './src/history.js',
  './src/kick-dialogs.js',
  './src/kick-screen.js',
  './src/kicks.js',
  './src/medicine-dialogs.js',
  './src/medicine-screen.js',
  './src/medicines.js',
  './src/offline.js',
  './src/photos.js',
  './src/records.js',
  './src/result-dialogs.js',
  './src/result-screen.js',
  './src/results.js',
  './src/safe-data.js',
  './src/safe-screen.js',
  './src/safe.js',
  './src/screens.js',
  './src/size.js',
  './src/sprout-screen.js',
  './src/status.js',
  './src/store.js',
  './src/symptom-dialogs.js',
  './src/symptom-screen.js',
  './src/track-actions.js',
  './src/track-ui.js',
  './src/track.js',
  './src/ui.js',
  './src/weeks.js',
];

self.addEventListener('install', event => {
  const requests = PRECACHE.map(path => new Request(new URL(path, self.location.href), { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(requests)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('bloom-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'activate-update') event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  const scope = new URL(self.registration.scope);
  const index = new URL('./index.html', scope);
  const isAppPage = request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === index.pathname);
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const saved = await cache.match(isAppPage ? index.href : request);
    return saved ?? fetch(request);
  })());
});
