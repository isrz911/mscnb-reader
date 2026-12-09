/* reader-core.js - MSC data reader (prototype, 27.11.2026): shared by the reader page (index.html) and the service
   worker (sw.js). It opens the same encrypted data file as the Live programs, in the browser, with no installation:

     MSCD1 | iv(16) | AES-256-CBC(gzip(page html)) | HMAC-SHA256(everything before)       (OfflineApp.cs, class Crypto)
     m = 32-byte edition key; key of AES = SHA256(m + "enc"), key of HMAC = SHA256(m + "mac")

   The file holds the whole guest page (app + snapshot, file mode of crm_ge/web/app.js). The reader keeps the file as it
   came (still encrypted) in IndexedDB, with the key it was given in the access link; the service worker decrypts it
   for every opening of app.html, so the page runs at the top level, as in the programs, also without network.
   Where the file comes from is configuration ("src"): a URL the reader may fetch by itself (automatic updates), or
   nothing (the reader loads a file the person downloaded, for instance from the MSC OneDrive folder).
   WebCrypto and DecompressionStream: Chrome / Edge 80+, Safari and iOS 16.4+, Firefox 113+. */
(function (G) {
  'use strict';
  var MAGIC = [0x4d, 0x53, 0x43, 0x44, 0x31];      // "MSCD1"
  var HEAD = MAGIC.length + 16;
  var TE = new TextEncoder();

  function b64uDecode(s) {
    s = String(s || '').trim().replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function concat(a, b) { var u = new Uint8Array(a.length + b.length); u.set(a, 0); u.set(b, a.length); return u; }
  function derive(m, label) {
    return crypto.subtle.digest('SHA-256', concat(m, TE.encode(label))).then(function (d) { return new Uint8Array(d); });
  }
  function keyBytes(k) {
    var m = b64uDecode(k);
    if (m.length !== 32) throw new Error('the access key must be 32 bytes, this one has ' + m.length);
    return m;
  }

  /* verify and decrypt: returns the gzip bytes of the page. Throws on a wrong key, a damaged or half-downloaded file. */
  function unpackGz(buf, k) {
    var u = new Uint8Array(buf), m = null;
    /* r27: k is the access key as text, or (gate) {ak, hk}: two keys the browser does not give out */
    if (!(k && k.ak)) try { m = keyBytes(k); } catch (e) { return Promise.reject(e); }
    if (u.length < HEAD + 16 + 32) return Promise.reject(new Error('data file too short'));
    for (var i = 0; i < MAGIC.length; i++) if (u[i] !== MAGIC[i]) return Promise.reject(new Error('not a data file of this app'));
    var bodyLen = u.length - 32;
    return (m ? Promise.all([derive(m, 'enc'), derive(m, 'mac')]).then(function (ks) { return twoKeys(ks[0], ks[1]); }) : Promise.resolve(k)).then(function (kk) {
      return crypto.subtle.verify('HMAC', kk.hk, u.subarray(bodyLen), u.subarray(0, bodyLen)).then(function (ok) {
        if (!ok) throw new Error('data file damaged, incomplete, or made for another key');
        return crypto.subtle.decrypt({ name: 'AES-CBC', iv: u.slice(MAGIC.length, HEAD) }, kk.ak, u.subarray(HEAD, bodyLen));
      });
    });
  }
  function twoKeys(enc, mac) {
    return Promise.all([crypto.subtle.importKey('raw', enc, { name: 'AES-CBC' }, false, ['decrypt']),
                        crypto.subtle.importKey('raw', mac, { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])]).then(function (a) { return { ak: a[0], hk: a[1] }; });
  }
  function gunzip(gz) { return new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip')); }

  /* the snapshot stamp {batch, lm} sits near the top of the page (#crm-snap), as OfflineApp.cs reads it */
  var STAMP_RE = /"batch":"([^"]*)","lm":"([^"]*)"/;
  function stampOf(text) { var m = STAMP_RE.exec(text); return m ? { batch: m[1], lm: m[2] } : { batch: '', lm: '' }; }
  /* decrypt, read only the first 400 000 characters for the stamp */
  function inspect(buf, k) {
    return unpackGz(buf, k).then(function (gz) {
      var rd = gunzip(gz).pipeThrough(new TextDecoderStream()).getReader(), text = '';
      function more() {
        return rd.read().then(function (r) {
          if (!r.done) text += r.value;
          if (r.done || text.length >= 400000) { if (!r.done) rd.cancel().catch(function () {}); return stampOf(text.slice(0, 400000)); }
          return more();
        });
      }
      return more();
    });
  }
  /* <name>.stamp.js as the guest builder writes it: window.__CRM_STAMP&&window.__CRM_STAMP("batch","lm"); */
  function parseStampJs(t) {
    var m = /__CRM_STAMP\(\s*("(?:[^"\\]|\\.)*")\s*,\s*("(?:[^"\\]|\\.)*")\s*\)/.exec(t || '');
    if (!m) return null;
    try { return { batch: JSON.parse(m[1]), lm: JSON.parse(m[2]) }; } catch (e) { return null; }
  }

  /* ---------------------------------------------------------------- IndexedDB: kv store "cfg", "cur", "last"
     One reader per folder of the site (deckmap/, crmge/): storage and caches are per origin, so their names carry the
     folder. In the page and in the service worker './' is the same folder. */
  var SCOPE = new URL('./', self.location.href).pathname;
  /* r18: download progress for the open pages (the worker downloads, the page shows "6.1 / 15.2 MB") */
  var BC = null;
  try { BC = new BroadcastChannel('msc-reader:' + SCOPE); } catch (e) { BC = null; }
  function readBody(r, total) {
    if (!r.body || !r.body.getReader) return r.arrayBuffer();
    var rd = r.body.getReader(), parts = [], got = 0, last = 0;
    function more() {
      return rd.read().then(function (x) {
        if (x.done) {
          var u = new Uint8Array(got), o = 0;
          parts.forEach(function (p) { u.set(p, o); o += p.length; });
          if (BC) BC.postMessage({ t: 'prog', got: got, total: total || got, done: true });
          return u.buffer;
        }
        parts.push(x.value); got += x.value.length;
        var now = Date.now();
        if (BC && now - last > 200) { last = now; BC.postMessage({ t: 'prog', got: got, total: total }); }
        return more();
      });
    }
    if (BC) BC.postMessage({ t: 'prog', got: 0, total: total });
    return more();
  }
  var dbp = null;
  function db() {
    if (!dbp) dbp = new Promise(function (res, rej) {
      var r = indexedDB.open('msc-reader:' + SCOPE, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { dbp = null; rej(r.error); };
    });
    return dbp;
  }
  function kv(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var tx = d.transaction('kv', mode), st = tx.objectStore('kv'), out;
        var q = fn(st); if (q) q.onsuccess = function () { out = q.result; };
        tx.oncomplete = function () { res(out); };
        tx.onerror = tx.onabort = function () { rej(tx.error || new Error('storage error')); };
      });
    });
  }
  function get0(k) { return kv('readonly', function (st) { return st.get(k); }); }
  /* r29 (01.12.2026, seen on an iPhone with iOS 27.2): a service worker of Safari on iOS cannot read keys that are stored
     as keys (CryptoKey): "cfg" and "dev" come back as null there (in pages, and in Safari on the Mac, they do not). So the
     worker knows from "cfgp" (no key in it) that this device has access, and whatever needs a key is done by an open page
     of the reader (helper() there, ask() here). Nothing changes where the worker can read the keys. */
  var WORKER = typeof G.clients !== 'undefined' && typeof G.importScripts === 'function';
  function get(k) {
    return WORKER && k === 'cfg' ? get0(k).then(function (v) { return v || get0('cfgp'); }) : get0(k);
  }
  /* only: 'index' = only the reader page itself (it stays while the data page is being opened, an old data page may not) */
  function ask(op, arg, only) {
    return G.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
      cs = cs.filter(function (c) { var p = new URL(c.url).pathname; return only ? p === SCOPE : p.indexOf(SCOPE) === 0; });
      if (!cs.length) { var e = new Error('no page'); e.nopage = true; throw e; }
      return new Promise(function (res, rej) {
        var left = cs.length, t = setTimeout(function () { rej(new Error('the page did not answer')); }, 60000);
        cs.forEach(function (c) {
          var ch = new MessageChannel();
          ch.port1.onmessage = function (e) {
            var m = e.data || {};
            if (m.ok) { clearTimeout(t); res(m.v); } else if (--left === 0) { clearTimeout(t); rej(new Error(m.err || 'failed')); }
          };
          c.postMessage({ t: 'msc-ask', op: op, arg: arg }, [ch.port2]);
        });
      });
    });
  }
  function helper() {
    var sw = G.navigator && navigator.serviceWorker;
    if (!sw) return;
    var ops = {
      unpack: function () { return Promise.all([get('cfg'), get('cur')]).then(function (a) { if (!a[0] || !a[0].k || !a[1] || !a[1].dat) throw new Error('nothing stored'); return unpackGz(a[1].dat, a[0].k); }); },
      photo: function (name) { return get('cfg').then(function (c) { return phPhoto(name, c.k); }).then(function (r) { return r ? r.arrayBuffer() : null; }); },
      look: function () { return get('cfg').then(function (c) { return gateState(c.gate, c.n); }).then(function (r) { return { st: r.st }; }); },
      check: function (o) { return checkAndRecord(new URL('./', location.href).href, o); }
    };
    sw.addEventListener('message', function (e) {
      var m = e.data || {}, port = e.ports && e.ports[0];
      if (m.t !== 'msc-ask' || !port || !ops[m.op]) return;
      Promise.resolve().then(function () { return ops[m.op](m.arg); }).then(function (v) { port.postMessage({ ok: 1, v: v }); },
        function (x) { port.postMessage({ ok: 0, err: String(x && x.message || x) }); });
    });
    if (sw.startMessages) sw.startMessages();
  }
  /* what the worker may know without the key */
  function openPart(cfg, dev) { return put('cfgp', { gate: cfg.gate, src: cfg.src, n: cfg.n, id: dev.id, page: 1 }); }
  function put(k, v) { return kv('readwrite', function (st) { st.put(v, k); }); }
  function del(k) { return kv('readwrite', function (st) { st.delete(k); }); }

  /* ---------------------------------------------------------------- the access link
     #k=<key, base64url>&f=<link that downloads the .dat from MSC OneDrive>&dir=<link to its folder>&n=<name>
     (manual mode: the person downloads the file with their own sign-in and loads it here), or
     #k=...&src=/data/<edition>&f=... (automatic mode, r17: the encrypted file on the reader's own host, Cloudflare; the
     OneDrive link stays as the other way), or #k=...&src=<any URL>&st=<stamp URL> (older test form).
     Everything after # stays in the browser: it is never sent to any server. */
  function parseLink(s) {
    s = String(s || '').trim();
    var i = s.indexOf('#'); if (i >= 0) s = s.slice(i + 1);
    var p = new URLSearchParams(s), c = {};
    ['k', 'src', 'st', 'f', 'dir', 'n'].forEach(function (x) { if (p.get(x)) c[x] = p.get(x); });
    if (!c.k) return null;
    keyBytes(c.k);                                    // throws on a bad key
    return c;
  }

  /* r24: the name of a data file by its content, as upload_data.py makes the ETag (first 20 hex digits of SHA-256) */
  function datTag(buf) {
    return crypto.subtle.digest('SHA-256', buf).then(function (d) {
      var u = new Uint8Array(d), s = '';
      for (var i = 0; i < 10; i++) s += (u[i] < 16 ? '0' : '') + u[i].toString(16);
      return s;
    });
  }

  /* data from a file the person picked (manual mode, or an extra file in automatic mode) */
  function importFile(buf, cfg, meta) {
    return inspect(buf, cfg.k).then(function (s) {
      var rec = { dat: buf, batch: s.batch, lm: s.lm, size: buf.byteLength, at: Date.now(), from: 'file',
                  etag: '', lastmod: '' };
      if (meta) for (var x in meta) rec[x] = meta[x];
      return put('cur', rec).then(function () { return rec; });
    });
  }

  /* r17: the data file on the reader's own host (/data/<edition>, Cloudflare) is given only to a reader that has the key:
     X-Reader-Token = base64url(HMAC-SHA256(key, "mscnb-data-v1")). The key itself never leaves the device. */
  var tokens = {};
  function tokenOf(k) {
    if (tokens[k]) return Promise.resolve(tokens[k]);
    var m;
    try { m = keyBytes(k); } catch (e) { return Promise.reject(e); }
    return crypto.subtle.importKey('raw', m, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']).then(function (hk) {
      return crypto.subtle.sign('HMAC', hk, TE.encode('mscnb-data-v1'));
    }).then(function (sig) {
      var u = new Uint8Array(sig), s = '';
      for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
      return (tokens[k] = btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
    });
  }

  function authOf(cfg, base, look) {
    if (cfg.gate) return gateAuth(cfg, base, look);
    return tokenOf(cfg.k).then(function (tok) { return { 'X-Reader-Token': tok }; });
  }

  /* ---------------------------------------------------------------- the gate (r27, 01.12.2026, functions/gate/[[path]].js)
     A person gets access on a device. Store: "dev" {id, sg, dh, pubs, pube} the device's own keys (the private halves are
     not extractable), "gate" {st, n, t, tx, okAt, lease, maxT, mail, num}, "glog" openings that wait to be reported. After
     the owner allowed the device, "cfg" = {gate, src, n, k: {ak, hk}} and the rest of the reader works as before. */
  function b64u(buf) {
    var u = new Uint8Array(buf), s = '';
    for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function hexOf(buf) { var u = new Uint8Array(buf), s = ''; for (var i = 0; i < u.length; i++) s += (u[i] < 16 ? '0' : '') + u[i].toString(16); return s; }
  function shaHex(t) { return crypto.subtle.digest('SHA-256', TE.encode(t)).then(hexOf); }
  /* one at a time over all pages and the worker: the number that changes at every look must not be used twice */
  function locked(fn) {
    var l = self.navigator && self.navigator.locks;
    return l ? l.request('msc-gate:' + SCOPE, fn) : fn();
  }
  function post(url, o) {
    return fetch(url, { method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) })
      .then(function (r) { return r.json().catch(function () { throw new Error('gate HTTP ' + r.status); }); });
  }
  function sign(dev, text) {
    return crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, dev.sg, TE.encode(text)).then(b64u);
  }
  function gateDev() {
    return get('dev').then(function (d) {
      if (d) return d;
      return Promise.all([crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']),
                          crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'])]).then(function (k) {
        return Promise.all([crypto.subtle.exportKey('raw', k[0].publicKey), crypto.subtle.exportKey('raw', k[1].publicKey)]).then(function (p) {
          var d2 = { sg: k[0].privateKey, dh: k[1].privateKey, pubs: b64u(p[0]), pube: b64u(p[1]) };
          return shaHex(d2.pubs + '|' + d2.pube).then(function (h) { d2.id = h.slice(0, 24); return put('dev', d2); }).then(function () { return d2; });
        });
      });
    });
  }
  function gatePut(x) {
    return get('gate').then(function (g) { g = g || {}; for (var k in x) g[k] = x[k]; return put('gate', g).then(function () { return g; }); });
  }
  function gateStart(gate, mail, name, lang, ua, more) {
    return locked(function () {
      return gateDev().then(function (d) {
        return post(gate + '/start', { mail: mail, name: name, phone: more && more.phone || '', job: more && more.job || '', pubs: d.pubs, pube: d.pube, lang: lang, ua: ua });
      }).then(function (r) { return r.did ? gatePut({ st: r.st, n: r.n, num: r.num, mail: mail, name: name }).then(function () { return r; }) : r; });
    });
  }
  function gateSay(gate, what, code) {
    return locked(function () {
      return gateDev().then(function (d) {
        return sign(d, what + '|' + d.id + '|' + (code || '')).then(function (sig) { return post(gate + '/' + what, { did: d.id, code: code || undefined, sig: sig }); });
      }).then(function (r) { return r.st === 'wait' ? gatePut({ st: 'wait' }).then(function () { return r; }) : r; });
    });
  }
  /* the keys of the data come wrapped for this device: only its own private half opens them */
  function unwrap(d, w) {
    return crypto.subtle.importKey('raw', b64uDecode(w.eph), { name: 'ECDH', namedCurve: 'P-256' }, false, []).then(function (pub) {
      return crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, d.dh, 256);
    }).then(function (bits) { return crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']); }).then(function (hk) {
      return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: TE.encode('mscnb-wrap-v1|' + d.id) }, hk, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    }).then(function (kek) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64uDecode(w.iv) }, kek, b64uDecode(w.wrap)); }).then(function (buf) {
      var u = new Uint8Array(buf);
      if (u.length !== 64) throw new Error('wrapped key damaged');
      return twoKeys(u.slice(0, 32), u.slice(32));
    });
  }
  /* a look at the gate: what the server says about this device now. Throws without network. */
  function gateState(gate, name) {
    var here = function () { return locked(function () { return gateState0(gate, name, 0); }); };
    return WORKER ? get0('dev').then(function (d) { return d === null ? ask('look') : here(); }) : here();
  }
  function gateState0(gate, name, again) {
    return Promise.all([get('dev'), get('gate'), get('cfg'), get('glog')]).then(function (a) {
      var d = a[0], g = a[1], cfg = a[2], ev = (a[3] || []).slice(0, 140);
      if (!d || !g) return { st: 'none' };
      var need = !(cfg && cfg.k && cfg.k.ak), lg = ev.length ? JSON.stringify(ev) : '';
      return shaHex(lg).then(function (h) { return sign(d, 'state|' + d.id + '|' + g.n + '|' + h); }).then(function (sig) {
        return post(gate + '/state', { did: d.id, n: g.n, log: lg, need: need, sig: sig });
      }).then(function (r) {
        if (r.st === 'again' && again < 3) return gateState0(gate, name, again + 1);
        if (r.st === 'dup' && BC) BC.postMessage({ t: 'hold', why: 'dup' });
        if (r.st === 'off') return gateWipe('off').then(function () { return r; });
        if (r.st !== 'ok') return gatePut(r.st === 'dup' ? { st: 'dup', t: '', tx: 0 } : r.st === 'code' || r.st === 'wait' ? { st: r.st, n: r.n } : {}).then(function () { return r; });
        var now = Date.now(), step = put('gate', Object.assign(g, { st: 'ok', n: r.n, t: r.t, tx: now + (r.exp || 0) - 60000, okAt: now, lease: r.lease || 30 })).then(function () { return put('maxt', now); });
        if (ev.length) step = step.then(function () { return get('glog'); }).then(function (cur) { return put('glog', (cur || []).slice(ev.length)); });
        if (!need) return step.then(function () { return r; });
        if (!r.wrap || !r.wrap.wrap) return step.then(function () { return { st: 'wait' }; });
        return step.then(function () { return unwrap(d, r.wrap); }).then(function (k) { var c = { gate: gate, src: gate + '/data', n: name || '', k: k }; return put('cfg', c).then(function () { return openPart(c, d); }); }).then(function () { return r; });
      });
    });
  }
  function gateAuth(cfg, base, look) {
    var head = function () { return Promise.all([get('dev'), get('gate')]).then(function (a) { return { 'X-Dev': a[0] ? a[0].id : cfg.id, 'X-Ticket': a[1].t }; }); };
    return get('gate').then(function (g) {
      if (!look && g && g.t && Date.now() < g.tx) return head();
      return gateState(cfg.gate, cfg.n).then(function (r) {
        if (r.st === 'ok') return head();
        throw new Error(r.st === 'off' ? 'access closed' : r.st === 'dup' ? 'access stopped: this device key was used in two places' : 'access: ' + r.st);
      });
    });
  }
  /* what keeps this device from showing the data it has: '' (nothing), 'dup', 'lease' (too long without a look) */
  function gateHold(cfg) {
    if (!cfg || !cfg.gate) return Promise.resolve('');
    return Promise.all([get('gate'), get('maxt')]).then(function (a) {
      var g = a[0], max = a[1] || 0, now = Date.now(), DAY = 86400000;
      if (!g || !g.okAt) return 'lease';
      if (g.st === 'dup') return 'dup';
      if (now - g.okAt > (g.lease || 30) * DAY || now < max - 2 * DAY) return 'lease';      // also a clock set back
      return now > max + 60000 ? put('maxt', now).then(function () { return ''; }) : '';      // apart from "gate": that one is written only under the lock
    });
  }
  function gateNote(ev, info) {
    var x = { t: Date.now(), ev: ev, i: info || '', on: !(self.navigator && self.navigator.onLine === false) };
    return locked(function () { return get('glog').then(function (a) { a = (a || []).slice(-400); a.push(x); return put('glog', a); }); }).catch(function () {});
  }
  /* r43 (09.12.2026, the owner's wish): was the page opened as an installed app (icon) or in a browser tab? The worker
     writes "open" when it serves the data page but cannot see that; the page tells it at its first look (bridge.js,
     state.json?m=app|tab). The mark goes on the last "open" not yet sent, at the end of its text: "<data version> app".
     Same lock as gateState0, so it is there before the entries go to the server; an open already sent stays unmarked. */
  function gateMark(m) {
    if (m !== 'app' && m !== 'tab') return Promise.resolve();
    return locked(function () {
      return get('glog').then(function (a) {
        a = a || [];
        for (var i = a.length - 1; i >= 0; i--) {
          var x = a[i];
          if (x.ev !== 'open') continue;
          if (x.m || Date.now() - x.t > 180000) return;
          x.m = m; x.i = (x.i ? x.i + ' ' : '') + m;
          return put('glog', a);
        }
      });
    }).catch(function () {});
  }
  /* access closed: the data, the photos and the keys of this device go */
  var GATEKEYS = ['cur', 'cfg', 'cfgp', 'phdeep', 'last', 'seen', 'phlist', 'phpacks', 'dev', 'gate', 'glog', 'maxt'];
  function gateWipe(why) {
    return Promise.all(GATEKEYS.map(del)).then(function () {
      return self.caches ? Promise.all([caches.delete(PHC), caches.delete(PARTC)]) : null;
    }).then(function () { return put('gone', { at: Date.now(), why: why }); }).then(function () { if (BC) BC.postMessage({ t: 'gone', why: why }); });
  }

  /* r17, the user's rule (27.11.2026): service phones (Android) have little mobile data, so on a mobile network nothing
     is downloaded by itself, only on a tap; on Wi-Fi all by itself. iPhones are private phones without such limits:
     automatic always. Browsers that do not tell the network (iPhone, most computers) count as "allowed", except Android. */
  function netType() {
    var c = self.navigator && self.navigator.connection;
    return c ? { type: c.type || '', save: !!c.saveData } : { type: '', save: false };
  }
  function autoAllowed() {
    var n = netType(), t = n.type, android = /Android/i.test((self.navigator && self.navigator.userAgent) || '');
    if (n.save) return false;                                       // the person asked the phone to save data
    if (t === 'wifi' || t === 'ethernet') return true;
    if (t === 'cellular' || t === 'bluetooth' || t === 'wimax') return false;
    return !android;
  }

  /* automatic mode: look for a newer data file. Result {status: 'manual'|'same'|'new'|'pending', batch, lm, size};
     throws on network errors and on files that do not decrypt (then the stored copy stays). base = URL the links are
     relative to. opt.manual: the person asked (download on any network); otherwise on a network where automatic
     downloads are not allowed only a HEAD request (a few hundred bytes) says whether there is something new: 'pending'. */
  function checkSource(base, cfg, cur, opt) {
    if (!cfg || !cfg.src) return Promise.resolve({ status: 'manual' });
    var src = new URL(cfg.src, base), same = src.origin === new URL(base).origin;
    /* opt.allowed: the page's own view of the network (a worker may not see it); either "no" means only a look */
    var probe = !(opt && opt.manual) && (!autoAllowed() || (opt && opt.allowed === false));
    /* r24 (29.11.2026): "the same" is decided by the FILE, not by its snapshot: a new app with the data of before has
       the same X-Batch, and until r23 a reader never took it (c57 of 27.11 20:30) but kept its ETag as if it had. The
       stored file is named by its own bytes, so such readers repair themselves. cur.tag = ETag the stored bytes came
       with: if a host ever names files in another way, a file is still downloaded once, not at every check. */
    if (same && !cfg.st) return Promise.all([authOf(cfg, base, true), cur && cur.dat ? datTag(cur.dat) : '']).then(function (a) {
      var h = a[0], mine = a[1] ? '"' + a[1] + '"' : '';
      if (mine) h['If-None-Match'] = cur.tag || mine;
      var go = function (hh) { return fetch(src, { method: probe ? 'HEAD' : 'GET', cache: 'no-store', headers: hh, credentials: 'same-origin' }); };
      return go(h).then(function (r) {
        return r.status === 401 && cfg.gate ? authOf(cfg, base, true).then(function (h2) { if (mine) h2['If-None-Match'] = h['If-None-Match']; return go(h2); }) : r;
      }).then(function (r) {
        if (r.status === 304) return { status: 'same', batch: cur.batch, lm: cur.lm };
        if (!r.ok) throw new Error('data HTTP ' + r.status);
        var etag = r.headers.get('ETag') || '', lastmod = r.headers.get('Last-Modified') || '';
        var hb = r.headers.get('X-Batch') || '', hl = r.headers.get('X-LM') || '', hs = +(r.headers.get('X-Size') || 0);
        var et = etag.replace(/^W\//, '');
        if (mine && et && (et === mine || et === String(cur.tag || '').replace(/^W\//, ''))) {   // this very file is here
          if (!probe) r.body && r.body.cancel && r.body.cancel().catch(function () {});
          return { status: 'same', batch: cur.batch, lm: cur.lm };
        }
        if (probe) return { status: 'pending', batch: hb, lm: hl, size: hs };
        return readBody(r, +(r.headers.get('Content-Length') || 0) || hs).then(function (buf) {
          return inspect(buf, cfg.k).then(function (st) {
            var rec = { dat: buf, batch: st.batch, lm: st.lm, size: buf.byteLength, at: Date.now(), from: 'net',
                        etag: etag, lastmod: lastmod, src: src.href, tag: etag };
            return put('cur', rec).then(function () { return { status: 'new', batch: st.batch, lm: st.lm }; });
          });
        });
      });
    });
    /* older form (any host, with a separate stamp file): kept for tests */
    var step = Promise.resolve(null);
    if (cfg.st) step = fetch(new URL(cfg.st, base), { cache: 'no-store', credentials: same ? 'same-origin' : 'omit' })
      .then(function (r) { if (!r.ok) throw new Error('stamp HTTP ' + r.status); return r.text(); })
      .then(parseStampJs);
    return step.then(function (s) {
      if (s && cur && s.batch && s.batch === cur.batch) return { status: 'same', batch: cur.batch, lm: cur.lm };
      var h = {}, cond = same && cur && cur.src === src.href;
      /* conditional request only to the own host (on another host these headers would need a CORS preflight) and only
         for the file the stored copy came from */
      if (cond && cur.etag) h['If-None-Match'] = cur.etag;
      if (cond && cur.lastmod) h['If-Modified-Since'] = cur.lastmod;
      return fetch(src, { cache: 'no-store', headers: h, credentials: same ? 'same-origin' : 'omit' }).then(function (r) {
        if (r.status === 304) return { status: 'same', batch: cur.batch, lm: cur.lm };
        if (!r.ok) throw new Error('data HTTP ' + r.status);
        var etag = r.headers.get('ETag') || '', lastmod = r.headers.get('Last-Modified') || '';
        return r.arrayBuffer().then(function (buf) {
          return inspect(buf, cfg.k).then(function (st) {
            if (cur && st.batch && st.batch === cur.batch) {
              cur.etag = etag; cur.lastmod = lastmod; cur.src = src.href;
              return put('cur', cur).then(function () { return { status: 'same', batch: cur.batch, lm: cur.lm }; });
            }
            var rec = { dat: buf, batch: st.batch, lm: st.lm, size: buf.byteLength, at: Date.now(), from: 'net',
                        etag: etag, lastmod: lastmod, src: src.href };
            return put('cur', rec).then(function () { return { status: 'new', batch: st.batch, lm: st.lm }; });
          });
        });
      });
    });
  }

  /* one check with its result kept in "last" (shown on the reader page); never throws. "pending" (new data waits for a
     tap on a mobile network) keeps its size and stamp, so that the pages can offer it. */
  function checkAndRecord(base, opt) {
    return Promise.all([get('cfg'), get('cur')]).then(function (a) { return checkSource(base, a[0], a[1], opt); }).then(function (r) {
      var l = { at: Date.now(), status: r.status, err: '' };
      if (r.status === 'pending') l.pend = { batch: r.batch || '', lm: r.lm || '', size: r.size || 0 };
      return put('last', l).then(function () { return r.status === 'manual' ? null : put('seen', l.at); }).then(function () { return r; });
    }, function (e) {
      return put('last', { at: Date.now(), status: 'err', err: String(e && e.message || e) }).then(function () { return null; });
    });
  }
  /* what waits for a tap: another snapshot, or (r24) another file of the same snapshot seen after the stored one came */
  function pendOf(last, cur) {
    return last && last.status === 'pending' && last.pend && (!cur || last.pend.batch !== cur.batch || last.at > (cur.at || 0)) ? last.pend : null;
  }
  /* what is stored, without the data itself */
  function stateOf(ver) {
    return Promise.all([get('cfg'), get('cur'), get('last'), get('seen'), phState()]).then(function (a) {
      var cfg = a[0] || {}, cur = a[1] || {}, last = a[2] || {}, seen = a[3] || 0, ph = a[4];
      var pend = pendOf(last, cur);
      var age = cur.batch ? ageHours(cur) : -1;
      /* r18: not up to date? automatic mode: the source was not reached since new data may have come (the chain runs on
         working days at 08..20 every 2 hours; with the upload a new file is there about 90 minutes later); manual mode:
         older than a day */
      var stale = !cur.batch ? false : cfg.src ? seen < lastSlot(Date.now()) : age >= 24;
      return { ver: ver || '', mode: cfg.src ? 'auto' : (cfg.k ? 'manual' : 'none'), name: cfg.n || '', dir: cfg.dir || '',
               batch: cur.batch || '', lm: cur.lm || '', size: cur.size || 0, at: cur.at || 0, from: cur.from || '', last: last,
               age: age, pend: pend, auto: autoAllowed(), seen: seen, stale: stale, ph: ph };
    });
  }
  /* the newest moment new data may be waiting: a working day, 08:00, 10:00 ... 20:00, plus 90 minutes, not after now */
  function lastSlot(now) {
    var d = new Date(now);
    for (var i = 0; i < 9 * 24; i++) {
      var t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() - i, 0, 0), h = t.getHours(), wd = t.getDay();
      if (wd >= 1 && wd <= 5 && h >= 8 && h <= 20 && h % 2 === 0 && t.getTime() + 90 * 60000 <= now) return t.getTime() + 90 * 60000;
    }
    return 0;
  }

  /* ---------------------------------------------------------------- r19: photos (CRM only, user 27.11.2026)
     The same packs as the Live program (tools/defects_ws/photo_sync.py, <hull>_<nn>.pak, 50 defect numbers each):
     MSCP1 | int32 index length | index lines "name offset length" | blobs, each blob one photo as MSCD1 (gzip + AES +
     HMAC with the edition key). The reader downloads the list /data/<ed>/ph and the packs that changed, cuts them into
     single photos and keeps them ENCRYPTED in its own cache (one entry per photo, "ph/<hull>/<nnnn>_<ii>"); a photo is
     decrypted only when the page shows it. On a network without automatic downloads only the list is read. */
  var PHC = 'msc-reader-ph:' + SCOPE;
  function phKey(name) { return new Request(SCOPE + 'ph/' + name); }
  function phPackOf(name) {                                         // 6322/0748_01 -> 6322_14.pak
    var m = /^(\d{4})\/(\d{4})_\d+$/.exec(name);
    if (!m) return '';
    var n = Math.floor(parseInt(m[2], 10) / 50);
    return m[1] + '_' + (n < 10 ? '0' : '') + n + '.pak';
  }
  function phSplit(buf) {                                           // pack -> [{name, blob bytes}]
    var u = new Uint8Array(buf), out = [];
    if (u.length < 9 || String.fromCharCode(u[0], u[1], u[2], u[3], u[4]) !== 'MSCP1') throw new Error('not a photo pack');
    var n = new DataView(buf).getInt32(5, true);
    if (n <= 0 || 9 + n > u.length) throw new Error('photo pack damaged');
    var base = 9 + n;
    new TextDecoder().decode(u.subarray(9, base)).split('\n').forEach(function (l) {
      var f = l.split(' ');
      if (f.length !== 3) return;
      var off = base + parseInt(f[1], 10), len = parseInt(f[2], 10);
      /* r36 (01.12.2026, the real iPhone: 5085 of 6268 photos, "all packs here"): a pack that was cut off is not a pack */
      if (off + len > u.length) throw new Error('photo pack incomplete');
      out.push({ name: f[0], bytes: u.slice(off, off + len) });
    });
    return out;
  }
  function phFetch(base, cfg, path, opt) {
    var src = new URL(cfg.src + '/ph' + (path ? '/' + path : ''), base);
    function ask1(look) {
      return authOf(cfg, base, look).then(function (h) {
        if (opt && opt.etag) h['If-None-Match'] = opt.etag;
        return fetch(src, { method: opt && opt.head ? 'HEAD' : 'GET', cache: 'no-store', headers: h, credentials: 'same-origin' });
      });
    }
    /* r33: the server does not know this ticket (its answer with a newer one got lost on the way): a look, then once more */
    return ask1(false).then(function (r) { return r.status === 401 && cfg.gate ? ask1(true) : r; });
  }
  var phRunning = null, phManual = false;
  /* r35: only the list of the photos, as it is on the server now (a few hundred bytes when it is the same) */
  function phLook(base) {
    return Promise.all([get('cfg'), get('phlist')]).then(function (a) {
      var cfg = a[0], list = a[1];
      if (!cfg || !cfg.src || cfg.st) return;
      return phFetch(base, cfg, '', { etag: list && list.etag }).then(function (r) {
        if (r.status === 404) return put('phlist', null);
        if (r.status !== 200) return;
        var etag = r.headers.get('ETag') || '';
        return r.json().then(function (j) { return put('phlist', { packs: j.packs || {}, etag: etag, at: Date.now() }); });
      });
    });
  }
  /* r33: a pack is taken once, whoever asks for it: the photos of one defect ask for the same pack at the same moment (seven
     times 26 MB were too much for an iPhone), and the background may be at it already */
  var packRun = {}, onlyRun = {};
  /* r37: a pack comes in pieces and goes on where the connection broke off, also at another opening of the page: every 2 MB are
     put aside (cache PARTC, still encrypted). The size must be the one of the list, to the byte: a connection that broke off looks
     like an ordinary end. As long as something comes it goes on; three times in a row nothing = later. */
  var PARTC = 'msc-reader-part:' + SCOPE, SEG = 2 * 1024 * 1024;
  function partKey(n, etag, i) { return new Request(SCOPE + 'part/' + n + '/' + String(etag).replace(/[^\w]/g, '') + '/' + i); }
  function partDrop(n, keep) {
    return caches.open(PARTC).then(function (c) {
      return c.keys().then(function (ks) {
        return Promise.all(ks.filter(function (k) { var p = new URL(k.url).pathname, a = SCOPE + 'part/' + n + '/'; return p.indexOf(a) === 0 && !(keep && p.indexOf(a + String(keep).replace(/[^\w]/g, '') + '/') === 0); }).map(function (k) { return c.delete(k); }));
      });
    }).catch(function () {});
  }
  function partLoad(n, etag, size) {
    var acc = { parts: [], got: 0, seg: 0, buf: [], len: 0 };
    return partDrop(n, etag).then(function () { return caches.open(PARTC); }).then(function (c) {
      function next() {
        return c.match(partKey(n, etag, acc.seg)).then(function (r) { return r ? r.arrayBuffer() : null; }).then(function (b) {
          if (!b || !b.byteLength) return acc;
          acc.parts.push(new Uint8Array(b)); acc.got += b.byteLength; acc.seg++;
          return next();
        });
      }
      return next();
    }).then(function () { return acc.got < size ? acc : partDrop(n).then(function () { return { parts: [], got: 0, seg: 0, buf: [], len: 0 }; }); }, function () { return { parts: [], got: 0, seg: 0, buf: [], len: 0 }; });
  }
  function partSave(n, etag, acc) {
    if (!acc.len) return Promise.resolve();
    var u = new Uint8Array(acc.len), o = 0, i = acc.seg++;
    acc.buf.forEach(function (p) { u.set(p, o); o += p.length; });
    acc.buf = []; acc.len = 0;
    return caches.open(PARTC).then(function (c) { return c.put(partKey(n, etag, i), new Response(u)); }).catch(function () {});
  }
  function takeBytes(base, cfg, n, etag, before, all, size) {
    return partLoad(n, etag, size).then(function (acc) {
      var none = 0, said = 0, last = 0;
      function read(r) {
        if (acc.got && r.headers.get('X-From') !== String(acc.got)) { acc = { parts: [], got: 0, seg: 0, buf: [], len: 0 }; return partDrop(n).then(function () { return read2(r); }); }
        return read2(r);
      }
      function take(v) { acc.parts.push(v); acc.got += v.length; acc.buf.push(v); acc.len += v.length; return acc.len >= SEG ? partSave(n, etag, acc) : null; }
      function read2(r) {
        if (!r.body || !r.body.getReader) return r.arrayBuffer().then(function (b) { return take(new Uint8Array(b)); });
        var rd = r.body.getReader();
        function more() {
          var t, quiet = new Promise(function (_, no) { t = setTimeout(function () { try { rd.cancel(); } catch (e) {} no(new Error('nothing comes')); }, 30000); });
          return Promise.race([rd.read(), quiet]).then(function (x) {
            clearTimeout(t);
            if (x.done) return;
            return Promise.resolve(take(x.value)).then(function () {
              var now = Date.now();
              if (BC && now - last > 300) { last = now; BC.postMessage({ t: 'phprog', got: before + acc.got, bytes: all }); }
              return more();
            });
          }, function (e) { clearTimeout(t); throw e; });
        }
        return more();
      }
      function attempt() {
        var at = acc.got;
        return phFetch(base, cfg, n + (at ? '?from=' + at : '')).then(function (r) {
          if (!r.ok) { var e = new Error('photo pack HTTP ' + r.status); e.http = 1; throw e; }
          return read(r);
        }).catch(function (e) { if (e && e.http) throw e; }).then(function () {           // a connection that broke off, however it looks
          if (acc.got === size) {
            var u = new Uint8Array(size), o = 0;
            acc.parts.forEach(function (p) { u.set(p, o); o += p.length; });
            return u.buffer;
          }
          if (acc.got > size) return partDrop(n).then(function () { throw new Error('photo pack incomplete'); });
          return partSave(n, etag, acc).then(function () {
            none = acc.got - at > 16384 ? 0 : none + 1;
            if (!said++) gateNote('photo', 'short ' + n + ' ' + acc.got + '/' + size);
            if (none >= 3) throw new Error('photo pack incomplete');
            return new Promise(function (res) { setTimeout(res, none ? 1500 * none : 400); }).then(attempt);
          });
        });
      }
      return attempt();
    });
  }
  function takePack(base, cfg, n, etag, before, all, size) {
    if (!packRun[n]) {
      packRun[n] = takeBytes(base, cfg, n, etag, before, all, size).then(function (buf) {
        return Promise.all([caches.open(PHC), get('phpacks')]).then(function (a) {
          var c = a[0], items, old = a[1] && a[1][n] && a[1][n].names || [];
          try { items = phSplit(buf); } catch (e) { return partDrop(n).then(function () { throw e; }); }       // put together badly: from the beginning
          var lost = 0, at = 0, some = function () {                                       // a few at a time
            if (at >= items.length) return Promise.resolve();
            var part = items.slice(at, at + 24); at += 24;
            return Promise.all(part.map(function (it) { return c.put(phKey(it.name), new Response(it.bytes, { headers: { 'Content-Type': 'application/octet-stream' } })).then(function () {
                return c.match(phKey(it.name)).then(whole).then(function (w) { if (w !== it.bytes.length) lost++; });         // r35: read back, a name alone is not a photo
              }); })).then(some);
          };
          return some().then(function () {
            if (lost) throw new Error('photos could not be stored (' + lost + ' of ' + n + ')');
            var now = items.map(function (it) { return it.name; });
            return Promise.all(old.filter(function (x) { return now.indexOf(x) < 0; }).map(function (x) { return c.delete(phKey(x)); })).then(function () {
              /* read again just before: another pack may have come meanwhile */
              return kv('readwrite', function (st) { var q = st.get('phpacks'); q.onsuccess = function () { var v = q.result || {}; v[n] = { etag: etag, names: now, size: size }; st.put(v, 'phpacks'); }; return null; });
            }).then(function () { return partDrop(n); });
          });
        });
      });
      packRun[n].then(function () { delete packRun[n]; }, function () { delete packRun[n]; });
    }
    return packRun[n];
  }
  /* r34 (01.12.2026, the user's iPhone: "all green", but photos missing): the list says which packs came, the store says which
     photos are really here. A pack of which a photo is missing is not here: it is taken again and counted as missing.
     r35 (the user: every update and every tap must check it, green only when both are right): looked at with every look for
     data, with every tap, before and after every download and when a photo on the screen is not found; "gap" = not again
     within so many milliseconds. Returns how many packs. */
  var verAt = 0;
  /* the size of a stored photo, 0 when it is empty or not one of ours */
  function whole(r) {
    return r ? r.arrayBuffer().then(function (b) {
      var u = new Uint8Array(b);
      if (u.length < HEAD + 48) return 0;
      for (var i = 0; i < MAGIC.length; i++) if (u[i] !== MAGIC[i]) return 0;
      return u.length;
    }).catch(function () { return 0; }) : 0;
  }
  /* r35/r36: once on every device: what is inside each stored photo, and is each pack whole? The size of a pack is 9 bytes, its
     index and its photos: from what is stored here the size must come out again. A pack that is not whole is not here: phVerify
     counts, and it comes again. */
  var deepRun = null, DEEP = 2;
  function phDeep() {
    if (!deepRun) { deepRun = phDeep0(); deepRun.then(function () { deepRun = null; }, function () { deepRun = null; }); }
    return deepRun;
  }
  function phDeep0() {
    return Promise.all([get('phdeep'), get('phpacks'), get('phlist')]).then(function (a) {
      var v = a[0] || {}, list = a[2] && a[2].packs || {}, done = function (n, bad, cut) { return put('phdeep', { done: DEEP, at: Date.now(), n: n, bad: bad, cut: cut }); };
      if (v.done === DEEP) return 0;
      if (!a[1] || !Object.keys(a[1]).length) return done(0, 0, 0).then(function () { return 0; });
      return caches.open(PHC).then(function (c) {
        return c.keys().then(function (ks) {
          var pos = 0, bad = 0, len = {}, cutAt = (SCOPE + 'ph/').length;
          function more() {
            if (pos >= ks.length) return finish();
            var part = ks.slice(pos, pos + 24);
            return Promise.all(part.map(function (k) { return c.match(k).then(whole).then(function (w) { if (w) { len[new URL(k.url).pathname.slice(cutAt)] = w; return; } bad++; return c.delete(k); }); })).then(function () {
              pos += part.length;
              if (pos % 480 < 24 && BC) BC.postMessage({ t: 'phprog', check: 1, n: pos, of: ks.length });
            }).then(more);
          }
          function finish() {
            var cut = 0;
            /* first the list is put right, then "checked": never green in between */
            return kv('readwrite', function (st) {
              var q = st.get('phpacks');
              q.onsuccess = function () {
                var l = q.result || {};
                Object.keys(l).forEach(function (n) {
                  var ns = l[n].names || [], off = 0, sum = 9, ok = ns.length > 0 && !!list[n];
                  ns.forEach(function (x) { var w = len[x]; if (!w) { ok = false; return; } sum += x.length + String(off).length + String(w).length + 3 + w; off += w; });
                  if (ok && Math.abs(sum - list[n].size) > 2) ok = false;            // the last line break of the index may be there or not
                  if (ok) l[n].size = list[n].size; else { delete l[n]; cut++; }
                });
                st.put(l, 'phpacks');
              };
              return null;
            }).then(function () { return done(ks.length, bad, cut); }).then(function () {
              gateNote('photo', 'checked ' + ks.length + ', empty ' + bad + ', packs not whole ' + cut);
              if (BC) { BC.postMessage({ t: 'phprog', part: true }); BC.postMessage({ t: 'phstate', status: 'checked' }); }
              return bad + cut;
            });
          }
          if (BC) BC.postMessage({ t: 'phprog', check: 1, n: 0, of: ks.length });
          return more();
        });
      });
    });
  }
  var verRun = null;
  function phVerify(gap) {
    if (verRun) return verRun;
    if (Date.now() - verAt < (gap || 0)) return Promise.resolve(0);
    verAt = Date.now();
    verRun = phVerify0();
    verRun.then(function () { verRun = null; }, function () { verRun = null; });
    return verRun;
  }
  function phVerifyNow() { return (verRun || Promise.resolve()).catch(function () {}).then(function () { verAt = Date.now(); return phVerify0(); }); }
  function phVerify0() {
    return Promise.all([get('phpacks'), get('phdeep')]).then(function (a) {
      var p = a[0];
      if (!p || !Object.keys(p).length || !a[1] || a[1].done !== DEEP) return 0;      // first phDeep: it knows which packs are whole
      return caches.open(PHC).then(function (c) { return c.keys(); }).then(function (ks) {
        var here = {}, cut = (SCOPE + 'ph/').length, bad = 0;
        ks.forEach(function (k) { here[new URL(k.url).pathname.slice(cut)] = 1; });
        return kv('readwrite', function (st) {
          var q = st.get('phpacks');
          q.onsuccess = function () {
            var l = q.result || {};
            Object.keys(l).forEach(function (n) { var ns = l[n].names || []; if (!ns.length || !l[n].size || ns.some(function (x) { return !here[x]; })) { delete l[n]; bad++; } });
            if (bad) st.put(l, 'phpacks');
          };
          return null;
        }).then(function () { if (bad && BC) BC.postMessage({ t: 'phstate', status: 'lost' }); return bad; });
      });
    });
  }
  /* one photo update: list, then the missing or changed packs (or, with opt.only, just that pack). Result
     {status: 'none'|'same'|'new'|'pending'|'err', have, total, haveBytes, bytes, err}; never throws. */
  function phSync(base, opt) {
    /* r26: a tap during a look in the background waits for it and then runs itself (until r25 it got the result of that
       look: on mobile data "pending", nothing was downloaded and the badge stayed at its "..."; found by the reader session) */
    if (phRunning && !(opt && opt.only)) return opt && opt.manual && !phManual ? phRunning.then(function () { return phSync(base, opt); }) : phRunning;
    /* r26: a look in the background that did not reach the list (no network) is not a photo error: nothing is said. An
       error is shown when the person asked (a tap, a photo being looked at) or a download that had begun broke off. */
    var told = !!(opt && (opt.manual || opt.only));
    if (opt && opt.only && onlyRun[opt.only]) return onlyRun[opt.only];
    var run = (opt && (opt.only || opt.allowed === false) ? Promise.resolve() : phDeep().catch(function () {}).then(function () { return phVerify(10000).catch(function () {}); })).then(function () { return Promise.all([get('cfg'), get('phlist'), get('phpacks')]); }).then(function (a) {
      var cfg = a[0], list = a[1], local = a[2] || {};
      if (!cfg || !cfg.src || cfg.st) return { status: 'none' };
      return phFetch(base, cfg, '', { etag: list && list.etag }).then(function (r) {
        if (r.status === 404) return put('phlist', null).then(function () { return null; });
        if (r.status === 304) return list;
        if (!r.ok) throw new Error('photo list HTTP ' + r.status);
        var etag = r.headers.get('ETag') || '';
        return r.json().then(function (j) { var l = { packs: j.packs || {}, etag: etag, at: Date.now() }; return put('phlist', l).then(function () { return l; }); });
      }).then(function (l) {
        if (!l) return { status: 'none' };
        var names = Object.keys(l.packs).sort(), todo = names.filter(function (n) { return !local[n] || local[n].etag !== l.packs[n].etag; });
        var lack = todo, only = !!(opt && opt.only);                           // lack = all that are not here, also for one pack: the numbers stay true
        if (only) todo = todo.filter(function (n) { return n === opt.only; });
        /* r33: the ship on the screen first */
        if (opt && opt.first) todo = todo.filter(function (n) { return n.indexOf(opt.first + '_') === 0; }).concat(todo.filter(function (n) { return n.indexOf(opt.first + '_') !== 0; }));
        var bytes = 0, haveB = 0;
        names.forEach(function (n) { bytes += l.packs[n].size; if (lack.indexOf(n) < 0) haveB += l.packs[n].size; });
        var stats = function (st) { return { status: st, have: names.length - lack.length, total: names.length, haveBytes: haveB, bytes: bytes }; };
        var gone = Object.keys(local).filter(function (n) { return !l.packs[n]; });
        if (!todo.length && !gone.length) return stats('same');
        if (todo.length && !(opt && opt.manual) && (!autoAllowed() || (opt && opt.allowed === false))) return stats('pending');
        return caches.open(PHC).then(function (c) {
          var step = Promise.all(gone.map(function (n) {                 // packs no longer listed: their photos go
            return Promise.all((local[n].names || []).map(function (x) { return c.delete(phKey(x)); })).then(function () { delete local[n]; return kv('readwrite', function (st) { var q = st.get('phpacks'); q.onsuccess = function () { var v = q.result || {}; delete v[n]; st.put(v, 'phpacks'); }; return null; }); });
          }));
          todo.forEach(function (n, i) {
            step = step.then(function () {
              told = true;
              if (BC) BC.postMessage({ t: 'phprog', pack: i + 1, packs: todo.length, got: haveB, bytes: bytes });
              return takePack(base, cfg, n, l.packs[n].etag, haveB, bytes, l.packs[n].size).then(function () { local[n] = { etag: l.packs[n].etag }; haveB += l.packs[n].size; });
            });
          });
          return step.then(function () { return only ? 0 : phVerifyNow().catch(function () { return 0; }); }).then(function (lost) {
            if (lost) throw new Error('photos could not be stored (' + lost + ' packs)');
            if (BC) BC.postMessage(only && lack.length > todo.length ? { t: 'phprog', part: true } : { t: 'phprog', done: true, got: haveB, bytes: bytes });
            var r = stats('new'); r.have = names.filter(function (n) { return local[n] && local[n].etag === l.packs[n].etag; }).length; r.haveBytes = haveB;
            return r;
          });
        });
      });
    }).then(function (r) {
      if (BC && opt && opt.manual && r.status !== 'new') BC.postMessage({ t: 'phprog', done: true, none: r.status === 'none', got: r.haveBytes || 0, bytes: r.bytes || 0 });
      if (BC) BC.postMessage({ t: 'phstate', status: r.status });          // the pages show the photo state at once
      return r;
    }, function (e) {
      if (BC && told) BC.postMessage({ t: 'phprog', done: true, err: String(e && e.message || e) });
      return { status: 'err', err: String(e && e.message || e) };
    });
    if (opt && opt.only) { onlyRun[opt.only] = run; run.then(function () { delete onlyRun[opt.only]; }); }
    if (!(opt && opt.only)) { phRunning = run; phManual = !!(opt && opt.manual); run.then(function () { phRunning = null; }); }
    return run;
  }
  /* one photo for the page: decrypted from its cached blob; null when it is not on this device */
  function phPhoto(name, k) {
    return caches.open(PHC).then(function (c) {
      return c.match(phKey(name)).then(function (hit) {
        if (!hit) return null;
        return hit.arrayBuffer().then(function (buf) { return unpackGz(buf, k); }).then(function (gz) {
          return new Response(gunzip(gz), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' } });
        }, function (e) { gateNote('photo', 'bad ' + name + ' ' + String(e && e.message || e).slice(0, 24)); return c.delete(phKey(name)).then(function () { return null; }); });      // r34: stored badly: as if it were not here
      });
    });
  }
  function phState() {
    return Promise.all([get('phlist'), get('phpacks'), get('phdeep')]).then(function (a) {
      var l = a[0], local = a[1] || {}, deep = !!(a[2] && a[2].done === DEEP) || !Object.keys(local).length;
      if (!l || !l.packs) return null;
      var names = Object.keys(l.packs), have = 0, haveB = 0, bytes = 0;
      names.forEach(function (n) { bytes += l.packs[n].size; if (local[n] && local[n].etag === l.packs[n].etag) { have++; haveB += l.packs[n].size; } });
      return { have: have, total: names.length, haveBytes: haveB, bytes: bytes, checked: deep };
    });
  }

  /* age of the data: "lm" is the time of the data in Italy, "27.11.2026 08:00 LT" (the devices are in Italy too) */
  function lmTime(lm) {
    var m = /(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}):(\d{2})/.exec(lm || '');
    return m ? new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]).getTime() : 0;
  }
  function ageHours(cur) {
    var t = cur ? (lmTime(cur.lm) || cur.at || 0) : 0;
    return t ? Math.max(0, (Date.now() - t) / 3600000) : -1;
  }

  G.MSCR = { SCOPE: SCOPE, lmTime: lmTime, ageHours: ageHours, unpackGz: unpackGz, gunzip: gunzip, inspect: inspect, parseStampJs: parseStampJs, parseLink: parseLink,
             importFile: importFile, datTag: datTag, pendOf: pendOf, checkSource: checkSource, checkAndRecord: checkAndRecord, stateOf: stateOf,
             tokenOf: tokenOf, autoAllowed: autoAllowed, netType: netType, lastSlot: lastSlot,
             PHC: PHC, phSync: phSync, phPhoto: phPhoto, phVerify: phVerify, phDeep: phDeep, phLook: phLook, phPackOf: phPackOf, phState: phState,
             gateStart: gateStart, gateSay: gateSay, gateState: gateState, gateHold: gateHold, gateNote: gateNote, gateMark: gateMark, gateWipe: gateWipe, GATEKEYS: GATEKEYS, BC: BC, ask: ask, helper: helper, openPart: openPart,
             get: get, put: put, del: del };
})(self);
