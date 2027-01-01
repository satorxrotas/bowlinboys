// Receives notifications while the site is closed. It does nothing else: pages load from the web as usual.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// The number on the Home Screen icon, kept where both this file and the pages can reach it (see badge.js)
async function bump(by) {
  const keep = await caches.open('bowlinboys');
  const n = (Number(await (await keep.match('badge'))?.text()) || 0) + by;
  await keep.put('badge', new Response(String(n)));
  await self.navigator.setAppBadge?.(n);
}

self.addEventListener('push', (e) => {
  let news = {};
  try { news = e.data.json(); } catch {}
  // Apple requires something to appear every time, so this always shows one
  const show = self.registration.showNotification(news.title || "Bowlin' Boys", {
    body: news.body || 'New on the message board', icon: 'icon-192.png', badge: 'icon-192.png', data: { board: !!news.count },
  });
  e.waitUntil(Promise.all([show, news.count ? bump(news.count).catch(() => {}) : null]));
});

// Tapping one opens the message board
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const board = e.notification.data?.board;
  e.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const home = pages.find((p) => p.frameType === 'top-level' && new URL(p.url).pathname === new URL('./', self.registration.scope).pathname);
    if (!home) return self.clients.openWindow(board ? './?open=board' : './');
    if (board) home.postMessage('open-board');
    return home.focus();
  })());
});
