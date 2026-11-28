// RandevumTakip - uygulama yardımcısı (service worker)
//
// Bilerek basit tutuldu:
// - Randevu, müşteri gibi verileri ASLA önbelleğe almaz (hep güncel olsun).
// - Yalnızca internet yokken gösterilecek "bağlantı yok" sayfasını saklar.
// - Anlık bildirimleri (yeni randevu vb.) ekranda gösterir.
// Sürüm değişince eski önbellek silinir.

const CACHE = 'rt-shell-v4';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL, '/icon-192.png?v=2']))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Yalnızca sayfa açılışlarına karış; API ve dosya isteklerine dokunma
  if (request.mode !== 'navigate') {
    return;
  }

  event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)));
});

// --- Anlık bildirimler ---

self.addEventListener('push', (event) => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'RandevumTakip', body: event.data ? event.data.text() : '' };
  }

  const title = data.title || 'RandevumTakip';

  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: '/icon-192.png?v=2',
      badge: '/icon-192.png?v=2',
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      data: { url: data.url || '/admin' },
    })
  );
});

// Bildirime dokununca paneli aç (açıksa öne getir)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const target = new URL(event.notification.data?.url || '/admin', self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const existing = windows.find((client) => client.url.startsWith(target));

      if (existing) {
        let focused = null;

        try {
          // Açık paneli öne getir
          focused = await existing.focus();
        } catch {
          focused = null;
        }

        if (focused) {
          try {
            // Yeni randevu görünsün diye sayfayı yenile
            await focused.navigate(target);
          } catch {
            // Yenilenemezse önemli değil; panel zaten açık
          }
          return;
        }
      }

      await self.clients.openWindow(target);
    })()
  );
});
