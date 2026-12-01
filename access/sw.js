/* access/sw.js - the owner's app (01.12.2026): only notifications. The text comes encrypted for this app (functions/gate/[[path]].js,
   push); without it a plain sentence is shown, because a notification must always appear. Nothing is stored or cached here. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('push', function (e) {
  var m = {};
  try { m = e.data ? e.data.json() : {}; } catch (x) { m = {}; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(m.title || 'MSC Access', { body: m.body || 'There is something new: open the panel.', tag: m.tag || 'msc-access', icon: 'icon-192.png', badge: 'icon-192.png', renotify: true }),
    self.navigator.setAppBadge && m.kind === 'ask' ? self.navigator.setAppBadge().catch(function () {}) : null,
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) { cs.forEach(function (c) { c.postMessage({ t: 'push' }); }); })
  ]));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    var c = cs.filter(function (x) { return new URL(x.url).pathname.indexOf('/access/') === 0; })[0];
    if (c) { c.postMessage({ t: 'open' }); return c.focus(); }
    return self.clients.openWindow('/access/');
  }));
});
