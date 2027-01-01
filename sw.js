// sw.js — Service Worker: cache toàn bộ tài nguyên tĩnh, chiến lược Cache-First.
// Khi sửa bất kỳ file nào, hãy tăng VERSION để người dùng nhận bản mới.
const VERSION = 'v2.7.0';
const CACHE = `so-gym-${VERSION}`;

// Đường dẫn tương đối → chạy đúng cả ở gốc domain lẫn thư mục con GitHub Pages (/ten-repo/).
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './db.js',
  './logic.js',
  './seed.js',
  './data_hfi.js',
  './data_extended.js',
  './movements_data.js',
  './duyanh_import.js',
  './workoutTemplates.js',
  './workout_calendar_ui.js',
  './micronutrientMapper.js',
  './exercise_ui.js',
  './tools_ui.js',
  './nutrition_tools.js',
  './meal_photos_ui.js',
  './charts.js',
  './offlineCoachPlaybook.js',
  './ai_coach.js',
  './ai_ui.js',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      // cache: 'reload' để bỏ qua HTTP cache, đảm bảo lấy bản mới nhất khi cài.
      cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))),
    ),
  );
  // Lần cài đầu tiên: kích hoạt ngay. Các lần cập nhật: chờ người dùng bấm "Cập nhật".
  if (!self.registration.active) self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('so-gym-') && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // không can thiệp request ngoài

  // Điều hướng trang (mở app, reload, deep link #tab): luôn trả index.html từ cache.
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const cached = (await cache.match('./index.html')) || (await cache.match('./'));
        if (cached) return cached;
        try {
          return await fetch(req);
        } catch {
          return new Response('<h1>Đang offline</h1><p>Hãy mở app một lần khi có mạng.</p>', {
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          });
        }
      })(),
    );
    return;
  }

  // Tài nguyên tĩnh: Cache-First, nếu chưa có thì tải mạng rồi lưu vào cache.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res.ok && res.type === 'basic') cache.put(req, res.clone());
        return res;
      } catch (err) {
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })(),
  );
});
