// Cafe 7 Admin PWA Service Worker — enables Android Home-Screen install & closed-app Web Push alerts
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Network-first fetch so orders & sheet updates stay fresh
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});

// Handle real Web Push events (fires even when Chrome / installed Admin app is completely closed)
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { data: { title: 'Cafe 7 New Order', body: event.data.text() } };
  }

  const data = payload.data || {};
  const notif = payload.notification || {};
  const title = data.title || notif.title || '🔔 Cafe 7 — New Order!';
  const body = data.body || notif.body || 'Tap to view incoming order in Cafe 7 Admin.';
  const orderId = data.orderId || Date.now();

  const options = {
    body,
    icon: data.icon || './icons/admin-192.png',
    badge: './icons/admin-192.png',
    tag: `cafe7-order-${orderId}`,
    renotify: true,
    requireInteraction: true,
    vibrate: [500, 150, 500, 150, 500, 150, 500],
    data: { url: data.url || './?admin=1', orderId },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Clicking any incoming order notification opens or focuses the installed Cafe 7 Admin app
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './?admin=1';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
