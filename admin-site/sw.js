/* ממשק הניהול של קמפוס חממ"ה – Service Worker להתראות בלבד (בלי מטמון: הממשק תמיד נטען מהרשת). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// ===== התראות דחיפה (Web Push) =====
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { t: e.data ? e.data.text() : '' }; }
  const scope = self.registration.scope;
  e.waitUntil((async () => {
    const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    cl.forEach(c => { try { c.postMessage({ hm: 'push', d }); } catch (x) {} });
    try { if (self.navigator.setAppBadge && d.n) await self.navigator.setAppBadge(d.n); } catch (x) {}
    await self.registration.showNotification(d.t || 'קמפוס חממ"ה', {
      body: d.b || '', icon: scope + 'icon-192.png', dir: 'rtl', lang: 'he',
      tag: d.k === 'test' ? 'hm-test' : 'hm-' + (d.id || Date.now()), renotify: d.k === 'test',
      data: { u: d.u || scope, id: d.id || null }
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const scope = self.registration.scope, nd = e.notification.data || {};
  let u = nd.u || scope;
  try { if (new URL(u).origin !== new URL(scope).origin) u = scope; } catch (x) { u = scope; }
  e.waitUntil((async () => {
    const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = cl.find(c => c.url.startsWith(scope));
    if (same) { try { await same.focus(); } catch (x) {} same.postMessage({ hm: 'open', u, id: nd.id }); return; }
    const url = new URL(u);
    if (nd.id) url.searchParams.set('hn', nd.id);
    await self.clients.openWindow(url.href);
  })());
});
