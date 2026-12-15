/* access/sw.js - the owner's app (01.12.2026): notifications and, since r45 (14.12.2026), the page itself without network. The text comes encrypted for this app (functions/gate/[[path]].js,
   push); without it a plain sentence is shown, because a notification must always appear. 
   r45: only the page, stats.js and the icons are cached (no data, no keys). The page is always given from the cache, so a Wi-Fi
   without a way out cannot keep the screen white; a new version has another VER (build_site.py), is taken whole in the
   background and shows at the next opening. */
var VER = '424f5f5bf9', PREFIX = 'msc-access:', SHELL = PREFIX + VER;
var FILES = ['./', 'stats.js?v=bb8f20e7', 'icon-180.png?v=918b8af9', 'icon-192.png?v=918b8af9'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== SHELL; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url), base = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || u.origin !== base.origin || u.pathname.indexOf(base.pathname) !== 0) return;
  var name = u.pathname.slice(base.pathname.length), key = name === '' || name === 'index.html' ? './' : name + u.search;
  if (FILES.indexOf(key) < 0) return;
  e.respondWith(caches.open(SHELL).then(function (c) {
    return c.match(key).then(function (hit) {
      return hit || fetch(e.request).then(function (r) { if (r.ok && !r.redirected && r.type === 'basic') c.put(key, r.clone()); return r; });
    });
  }));
});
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
