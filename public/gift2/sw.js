const CACHE = 'hikayatna-g2-v2';
const DATA_KEY = new URL('./content.json', self.location.href).href;
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './content.json', './assets/app.css', './assets/app-v8.js', './assets/crypto.js',
  './assets/song-from12.mp3', './assets/cover-burgundy.jpg', './assets/cover-forest.jpg',
  './assets/fonts/fonts.css',
  './photos/p1-burgundy.jpg',
  './photos/p1-forest.jpg',
  './photos/p2-burgundy.jpg',
  './photos/p2-forest.jpg',
  './photos/p3-burgundy.jpg',
  './photos/p3-forest.jpg',
  './photos/p4-burgundy.jpg',
  './photos/p4-forest.jpg',
  './photos/p5-burgundy.jpg',
  './photos/p5-forest.jpg',
  './photos/p6-burgundy.jpg',
  './photos/p6-forest.jpg',
  './assets/icons/icon-192.png', './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png', './assets/icons/apple-touch-icon-180.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const sameOrigin = new URL(req.url).origin === location.origin;
  const isData = new URL(req.url).pathname.endsWith('content.json');

  // المحتوى بيتجاب من النت الأول (عشان تغيير الباسورد يبان فوراً)،
  // ولو مفيش نت بيرجع لآخر نسخة محفوظة.
  if (isData) {
    e.respondWith(
      fetch(req)
        .then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(DATA_KEY, c)); return r; })
        .catch(() => caches.match(DATA_KEY))
    );
    return;
  }

  // كود الصفحة نفسه: من النت الأول كمان، عشان أي تعديل في التصميم يوصل
  // من غير ما نغيّر رقم النسخة.
  const isCode = /\/assets\/(app|admin|crypto)\.(js|css)$/.test(new URL(req.url).pathname);

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put('./index.html', c)); return r; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  if (isCode) {
    e.respondWith(
      fetch(req)
        .then(r => { if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; })
        .catch(() => caches.match(req))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r && r.ok && sameOrigin) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); }
      return r;
    }))
  );
});
