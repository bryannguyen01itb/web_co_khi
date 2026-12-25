const IMAGE_CACHE = 'na-metal-cloudinary-images-v1';
const MAX_CACHED_IMAGES = 300;

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key.startsWith('na-metal-cloudinary-images-') && key !== IMAGE_CACHE).map(key => caches.delete(key)));
  await self.clients.claim();
})()));

self.addEventListener('message', event => {
  if (event.data?.type === 'CLEAR_CLOUDINARY_IMAGE_CACHE') event.waitUntil(caches.delete(IMAGE_CACHE));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.destination !== 'image') return;
  const url = new URL(request.url);
  if (url.hostname !== 'res.cloudinary.com') return;

  event.respondWith((async () => {
    let cache;
    try {
      cache = await caches.open(IMAGE_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
    } catch { return fetch(request); }

    const response = await fetch(request);
    if (response.ok || response.type === 'opaque') {
      try {
        await cache.put(request, response.clone());
        const keys = await cache.keys();
        for (const oldRequest of keys.slice(0, Math.max(0, keys.length - MAX_CACHED_IMAGES))) await cache.delete(oldRequest);
      } catch {}
    }
    return response;
  })());
});
