/* bridge.js - added by sw.js at the end of the decrypted page. The page itself is not changed.
   1. Manual mode (the person loads the data file): a small button "⇅ <age>" to the reader page, where the data is updated.
   2. Automatic mode: new data is applied by itself when nobody is using the page, as in Live build 2: the page went to
      the background (other app, screen off), or 60 s without touch, mouse or keys. The page's own "New data ... Tap to
      reload" still works at once. Sheet, hull and deck the page remembers itself; r26: the other filters stay too (sw.js,
      keepView(): saved before the reload, put back before the page draws). */
(function () {
  'use strict';
  var IT = /^it\b/i.test(navigator.language || '');
  /* r29: the worker cannot read the key here (iOS): this page helps it, and a new opening goes over the reader page */
  if (window.MSCR) MSCR.helper();
  try { sessionStorage.removeItem('mscr-go'); } catch (e) {}                 // the data page is here: no circle (index.html, goOnce)
  function again() { try { if (window.__mscSave) window.__mscSave(); } catch (e) {} if (window.MSCR) location.replace('./?go=1'); else location.reload(); }
  /* r20: did the page know at its start that photos are here (the worker sets the flag before the page's scripts)? */
  var PH_AT_LOAD = !!window.__MSC_PH, phReload = false;

  /* 3. (r16) The data page is the one people see, so they put it on the Home Screen from here. Its own head has another
     name and no icon of ours (seen on an iPhone 27.11: an empty icon, "MSC CRM GE"). So the reader's icon and short name
     replace them here; Safari and Chrome read them at the moment of adding. Off iPhone also the reader's manifest, so
     that "Install app" in Chrome makes the same app as the Install button on the reader page. r26: Safari on a Mac as on
     an iPhone: "Add to Dock" makes a web app with storage of its own, so the address must carry the link. */
  (function () {
    var h = document.head || document.getElementsByTagName('head')[0];
    if (!h) return;
    var ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints > 1 || (/Version\/\d+.*Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua))));
    Array.prototype.slice.call(h.querySelectorAll('link[rel~="icon"],link[rel="apple-touch-icon"],link[rel="apple-touch-icon-precomposed"],' +
      'link[rel="manifest"],meta[name="apple-mobile-web-app-title"],meta[name="application-name"]')).forEach(function (n) { n.parentNode.removeChild(n); });
    function add(tag, attrs) {
      var n = document.createElement(tag);
      for (var k in attrs) n.setAttribute(k, attrs[k]);
      h.appendChild(n);
    }
    add('link', { rel: 'apple-touch-icon', href: 'icon-180.png?v=55266a25' });
    add('link', { rel: 'icon', href: 'icon-192.png?v=55266a25' });
    add('meta', { name: 'apple-mobile-web-app-title', content: 'Explorer' });
    add('meta', { name: 'application-name', content: 'Explorer' });
    /* r42: Android behind the gate no manifest here either (index.html): with data stored the reader opens this page by
       itself, and Chrome's Install from here would make the app package (WebAPK) company phones block */
    if ((!ios || '/gate/explorer') && !('/gate/explorer' && /Android/.test(ua))) add('link', { rel: 'manifest', href: 'reader.webmanifest' });
    /* r17: on an iPhone, in a Safari tab, the address of this page gets the access link (#k=...), so that an icon added
       from here works also as a Home Screen web app (which has storage of its own). Nothing goes to the network: the
       part after # stays in the browser. */
    var standalone = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    if (ios && !standalone && !location.hash) {
      fetch('link.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (o) {
        if (o && o.k && !location.hash) history.replaceState(history.state, '', location.pathname + location.search + '#' + new URLSearchParams(o).toString());
      }).catch(function () {});
    }
  })();
  var shown = '';
  try {
    var t = document.getElementById('crm-snap').firstChild.nodeValue.slice(0, 4000);
    var m = /"batch":"([^"]*)"/.exec(t); shown = m ? m[1] : '';
  } catch (e) { shown = ''; }
  var latest = shown, shownAt = window.__MSC_AT || 0, latestAt = shownAt, lastInput = Date.now();
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, function () { lastInput = Date.now(); }, { capture: true, passive: true });
  });
  /* poll(): what is stored (local, no network). poll(true): automatic mode, ask the worker to look for a newer file first
     (it does so at most once a minute): when the page opens, comes back on screen, or the network comes back, so a
     phone that was offline or closed at the time of a new snapshot gets it at once, without waiting for any schedule. */
  var mode = '';
  /* r43: installed app (Home Screen icon, Edge or Chrome app) or a browser tab; sw.js puts it on the "open" entry */
  var HOW = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui), (display-mode: window-controls-overlay)').matches) ? 'app' : 'tab';
  /* r17: may data download by itself on this network? The same rule as reader-core.js autoAllowed(), told to the worker */
  function netAllowed() {
    var c = navigator.connection, t = c && c.type || '';
    if (c && c.saveData) return false;
    if (t === 'wifi' || t === 'ethernet') return true;
    if (t === 'cellular' || t === 'bluetooth' || t === 'wimax') return false;
    return !/Android/i.test(navigator.userAgent);
  }
  function poll(look) {
    return fetch('state.json?net=' + (netAllowed() ? 1 : 0) + '&m=' + HOW + (look && mode === 'auto' ? '&check=1&first=' + encodeURIComponent(phHullNow()) : ''), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) {
      mode = s.mode; if (s.batch) { latest = s.batch; latestAt = s.at; } return s;
    }).catch(function () { return null; });
  }
  /* new data, or (r20) photos that came after this page built its sheets: the page opens again when nobody uses it */
  /* r24: or another file of the same snapshot (a new app): told by the time the stored file came */
  function otherFile(at) { return !!(shownAt && at && at !== shownAt); }
  function newer() { return phReload || !!(shown && latest && latest !== shown) || otherFile(latestAt); }
  function applyIfIdle() { if (newer() && Date.now() - lastInput > 60000) again(); }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && newer()) again();
    else if (!document.hidden) poll(true).then(applyIfIdle);
  });
  window.addEventListener('online', function () { setTimeout(function () { poll(true).then(applyIfIdle); }, 3000); });
  if (navigator.connection && navigator.connection.addEventListener)        // r17: Wi-Fi again -> look at once
    navigator.connection.addEventListener('change', function () { if (netAllowed()) setTimeout(function () { poll(true).then(applyIfIdle); }, 3000); });
  setInterval(function () {
    poll().then(function () { if (newer() && (document.hidden || Date.now() - lastInput > 60000)) again(); });
  }, 30000);

  function ageText(h) { return h < 0 ? '' : h < 1 ? '<1 h' : h < 48 ? Math.floor(h) + ' h' : Math.floor(h / 24) + (IT ? ' g' : ' d'); }
  function mbs(n) { return (n / 1048576).toFixed(n < 10485760 ? 1 : 0); }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function shortLm(lm) {
    var m = /^(\d\d)\.(\d\d)\.\d{4}\s+(\d\d:\d\d)/.exec(lm || '');
    return m ? m[1] + '.' + m[2] + ' ' + m[3] : String(lm || '?').replace(/\s*LT$/, '');
  }
  function when(ms) {
    if (!ms) return IT ? 'mai' : 'never';
    var d = new Date(ms);
    return two(d.getDate()) + '.' + two(d.getMonth() + 1) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes());
  }

  /* r21 (user 27.11): ONE badge in the header, in place of the page's own data time (#dm-off, "● 26.11 17:40": a thin dot
     the eye loses), an oval with the sync sign, in colours that stand out on the navy header:
       white "⇅ 26.11 17:40"   data here; a tap looks for new data now (on any network: the person decides)
       green "✓ 26.11 17:40"   just checked; "⇣ New data · 15 MB" / "📷 ⇣ 444 MB": waiting for a tap (Android, mobile data)
       amber "⇣ 6.1 / 15 MB", "📷 120 / 565 MB": downloading;  "⚠ 26.11 17:40": the data may be out of date
     Without that element (another page) the same badge sits at the bottom right. Manual mode: a tap opens the reader page. */
  var HB = null, hbText = '', S = null, busy = false, phBusy = false, dataProg = '', dataPct = -1, phPct = -1, phText = '', msgText = '', msgMode = '', msgUntil = 0, checkedUntil = 0;
  var CSS = 'html.mscr #dm-off{display:inline-flex!important;align-items:center;background:#fff!important;color:#000A3C!important;' +
    'font:700 13px/1 system-ui,-apple-system,sans-serif!important;padding:7px 12px!important;border-radius:999px!important;' +
    'box-shadow:0 1px 8px rgba(0,0,0,.4)!important;cursor:pointer!important;text-decoration:none!important;max-width:62vw!important;' +
    'white-space:nowrap!important;overflow:hidden;text-overflow:ellipsis;pointer-events:auto!important}' +
    'html.mscr #dm-off::before{display:none!important}' +
    /* phones upright: the badge is wider than the page's own pill, so the logo gets a little smaller (it keeps its shape);
       on sheets without the Filters button the badge moves to the right edge */
    '@media (orientation:portrait),(min-height:601px){html.mscr .dm-mob #dm-logo{max-width:calc(100vw - 285px - var(--sal) - var(--sar))!important}' +
    /* r40 (user 01.12.2026: "the filters are lost"): PROJECT HEALTH and CAB / CRD Week Status are such sheets too, but with
       the Filters button: there the badge stays at its left (it lay on the button) */
    'html.mscr .dm-hf.dm-mob:not(.dm-ph):not(.dm-cw) #dm-off,html.mscr .dm-hf.dm-mob.dm-cwoff:not(.dm-ph) #dm-off{right:calc(10px + var(--sar))!important;left:auto!important}' +
    'html.mscr .dm-hf.dm-mob:not(.dm-ph):not(.dm-cw) #dm-logo,html.mscr .dm-hf.dm-mob.dm-cwoff:not(.dm-ph) #dm-logo{max-width:calc(100vw - 195px - var(--sal) - var(--sar))!important}}' +
    /* wide screens (tablet sideways, computer). r26 (user 30.11.2026, variant A of the mock-up: the badge at the right covered
       SEARCH and there were two labels with the same time): the page's own box under the logo (#dm-st) is the one label,
       the badge is not shown. A page without that box (before c24) keeps the badge in the header at the right */
    'html.mscr-st .dm-desk #dm-off{display:none!important}' +
    'html.mscr-st .dm-desk #dm-st{top:calc(47px*var(--k))!important;height:calc(22px*var(--k))!important;padding:0 calc(9px*var(--k))!important;gap:calc(7px*var(--k))!important;' +
    'max-width:calc(230px*var(--k));border-color:rgba(255,255,255,.35)!important;color:#fff!important;font:600 calc(12px*var(--k))/1 "Segoe UI",system-ui,-apple-system,sans-serif!important;cursor:pointer!important}' +
    'html.mscr-st .dm-desk #dm-st span{overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}' +
    'html.mscr-st .dm-desk #dm-st i{width:calc(9px*var(--k))!important;height:calc(9px*var(--k))!important;background:#22C55E!important;animation:none!important}' +
    'html.mscr-st .dm-desk #dm-st em{font-style:normal;flex:none;opacity:.9;border-left:1px solid rgba(255,255,255,.3);padding-left:calc(7px*var(--k))}' +
    'html.mscr-st[data-ms="busy"] .dm-desk #dm-st i{background:#EAB308!important;animation:mscrPu 1s infinite!important}' +
    'html.mscr-st[data-ms="err"] .dm-desk #dm-st i{background:#ef4444!important}' +
    'html.mscr-st[data-ms="new"] .dm-desk #dm-st{background:#22C55E!important;border-color:#22C55E!important;color:#052e14!important}' +
    'html.mscr-st[data-ms="stale"] .dm-desk #dm-st{background:#EAB308!important;border-color:#EAB308!important;color:#1f1400!important}' +
    'html.mscr-st[data-ms="new"] .dm-desk #dm-st i{background:#052e14!important}html.mscr-st[data-ms="stale"] .dm-desk #dm-st i{background:#1f1400!important}' +
    'html.mscr-st[data-ms="new"] .dm-desk #dm-st em,html.mscr-st[data-ms="stale"] .dm-desk #dm-st em{border-left-color:rgba(0,0,0,.35)}' +
    '@keyframes mscrPu{50%{opacity:.3}}@media (prefers-reduced-motion:reduce){html.mscr-st .dm-desk #dm-st i{animation:none!important}}' +
    'html.mscr .dm-desk #dm-off{position:fixed!important;top:14px!important;right:16px!important;left:auto!important;bottom:auto!important;' +
    'transform:none!important;font-size:14px!important;padding:8px 14px!important}' +
    'html.mscr[data-ms="ok"] #dm-off,html.mscr[data-ms="new"] #dm-off{background:#22C55E!important;color:#052e14!important}' +
    'html.mscr[data-ms="busy"] #dm-off,html.mscr[data-ms="stale"] #dm-off{background:#EAB308!important;color:#1f1400!important}' +
    'html.mscr[data-ms="err"] #dm-off{background:#ef4444!important;color:#fff!important}' +
    '#mscr-hb{position:fixed;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:2147483000;border:0;' +
    'font:700 13px/1 system-ui,-apple-system,sans-serif;padding:9px 13px;border-radius:999px;background:#fff;color:#000A3C;box-shadow:0 2px 8px rgba(0,0,0,.35)}' +
    'html[data-ms="ok"] #mscr-hb,html[data-ms="new"] #mscr-hb{background:#22C55E;color:#052e14}' +
    'html[data-ms="busy"] #mscr-hb,html[data-ms="stale"] #mscr-hb{background:#EAB308;color:#1f1400}' +
    /* r48 (user 20.12.2026, variant B of the mock-up): no sizes; a bar along the bottom edge of the badge shows how far it is */
    'html.mscr[data-mp][data-ms] #dm-off,html[data-mp][data-ms] #mscr-hb{background-image:linear-gradient(rgba(0,0,0,.5),rgba(0,0,0,.5))!important;background-repeat:no-repeat!important;background-position:left bottom!important;background-size:var(--mscr-p,0%) 4px!important}' +
    'html.mscr-st[data-mp][data-ms] .dm-desk #dm-st{background-image:linear-gradient(#EAB308,#EAB308)!important;background-repeat:no-repeat!important;background-position:left bottom!important;background-size:var(--mscr-p,0%) 3px!important}' +
    'html[data-ms="err"] #mscr-hb{background:#ef4444;color:#fff}' +
    /* r22: a photo of Defects LOG on the whole screen (guest page c56 puts dm-deffs on <html>): the badge and the reminder
       step aside, they would cover the photo and its strip of thumbnails */
    'html.mscr.dm-deffs #dm-off,html.dm-deffs #mscr-hb,html.dm-deffs #mscr-bar{display:none!important}';
  function hbEl() {
    if (HB && HB.isConnected) return HB;
    if (!document.getElementById('mscr-css')) {
      var st = document.createElement('style'); st.id = 'mscr-css'; st.textContent = CSS; (document.head || document.documentElement).appendChild(st);
    }
    var e = document.getElementById('dm-off');
    if (e) {
      document.documentElement.classList.add('mscr');
      e.addEventListener('click', function (ev) { ev.stopPropagation(); ev.preventDefault(); hbTap(); }, true);
      /* the page writes its own text here now and then (its offline badge): ours stays */
      try { new MutationObserver(function () { if (hbText && e.textContent !== hbText) e.textContent = hbText; }).observe(e, { childList: true, characterData: true, subtree: true }); } catch (x) {}
    } else {
      e = document.createElement('button'); e.id = 'mscr-hb'; e.onclick = hbTap; document.body.appendChild(e);
    }
    return (HB = e);
  }
  function hb(mode, text, title, pct) {
    var e = hbEl(), de = document.documentElement;
    de.setAttribute('data-ms', mode || 'idle');
    if (pct >= 0) { de.setAttribute('data-mp', '1'); de.style.setProperty('--mscr-p', Math.max(2, Math.min(100, pct)) + '%'); }
    else if (de.hasAttribute('data-mp')) { de.removeAttribute('data-mp'); de.style.removeProperty('--mscr-p'); }
    hbText = text;
    if (e.textContent !== text) e.textContent = text;
    e.title = title || '';
    e.setAttribute('aria-label', title || text);
    box(text, title);
  }
  /* r26: the same label in the box under the logo on wide screens: dot (colour by state), words, the sign at the end */
  var BOX = null, boxHtml = '', boxTitle = '';
  function box(text, title) {
    var b = document.getElementById('dm-st');
    document.documentElement.classList.toggle('mscr-st', !!b);
    barPos();
    if (!b) return;
    var m = /^(\u21c5|\u21e3|\u2713|\u26a0|\ud83d\udcf7)\s*(.*)$/.exec(text) || ['', '', text], s = m[1], w = m[2];
    if (/^\d\d\.\d\d \d\d:\d\d$/.test(w)) w = (IT ? 'Dati ' : 'Data ') + w;
    else if (s === '\u21e3' && w === '\u2026') w = IT ? 'Cerco nuovi dati\u2026' : 'Looking for new data\u2026';
    else if (s === '\ud83d\udcf7') {
      s = '\u21e3';
      if (w === '\u2713') { s = w; w = IT ? 'Foto scaricate' : 'Photos downloaded'; }
      else if (w === '\u2026') w = IT ? 'Cerco le foto\u2026' : 'Looking for photos\u2026';
      else if (/^\u21e3 /.test(w)) w = (IT ? 'Foto \u00b7 ' : 'Photos \u00b7 ') + w.slice(2);
      else if (/^\d/.test(w)) w = (IT ? 'Foto ' : 'Photos ') + w;
      else if (/error|errore/i.test(w)) s = '\u2715';             // "Photos: error"
      else s = '\u21e3';                                          // r48: "Updating photos · 21%", "New photos · tap"
    }
    if (!s) s = '\u2715';                                          // "No connection"
    if (b !== BOX) {
      BOX = b; boxHtml = '';
      b.addEventListener('click', function (ev) { ev.stopImmediatePropagation(); ev.preventDefault(); hbTap(); }, true);
      b.setAttribute('role', 'button');
      /* the page writes its own words here ("File copy ..."): ours stay */
      try { new MutationObserver(function () { if (boxHtml && b.innerHTML !== boxHtml) { b.innerHTML = boxHtml; b.title = boxTitle; } }).observe(b, { childList: true, characterData: true, subtree: true }); } catch (x) {}
    }
    boxTitle = title || '';
    b.title = boxTitle;
    b.setAttribute('aria-label', title || text);
    var html = '<i></i><span>' + w.replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }) + '</span><em>' + s + '</em>';
    if (b.innerHTML !== html) { b.innerHTML = html; boxHtml = b.innerHTML; }
  }
  /* r33 (the user, 01.12: "the data is up to date, and the photos are not, and nothing says so"): photos that are not all here are
     always shown on the badge, they go on by themselves, and the words in the photo area say what is really going on */
  var phSeen = 0, phTry = 0, phHold = 0;
  function phLeft(s) { var p = s && s.ph; return p && p.have < p.total ? p : null; }
  function online() { return navigator.onLine !== false; }
  function pctOf(a, b) { return b > 0 ? Math.floor(100 * a / b) : 0; }
  function phNum(p) { return (IT ? 'Aggiorno le foto \u00b7 ' : 'Updating photos \u00b7 ') + pctOf(p.haveBytes, p.bytes) + '%'; }   // r48: no sizes
  function phHullNow() { try { return String(window.__DM.ST.hull || ''); } catch (e) { return ''; } }
  function phGo(check) {                                                            // goes on by itself, where downloads are allowed by themselves
    var open = S && S.ph && S.ph.checked === false;
    if (!S || document.hidden || !(open || phLeft(S) && S.auto && netAllowed() && online())) return;
    if (Date.now() - phSeen < 15000 || Date.now() - phTry < 25000 || Date.now() < phHold) return;
    phTry = Date.now();
    fetch('state.json?ph=1&net=1&first=' + encodeURIComponent(phHullNow()), { cache: 'no-store' }).catch(function () {});
  }
  function phWaiting(s) {                          // photos missing and they do not come by themselves here
    var p = s && s.ph;
    return !!(p && p.have < p.total && !(s.auto && netAllowed()));
  }
  function render(s) {
    if (s) S = s;
    s = S;
    if (!s) return;
    var lm = shortLm(s.lm), tip = (IT ? 'Dati del ' : 'Data of ') + (s.lm || '?');
    if (dataProg) return hb('busy', '\u21e3 ' + dataProg, tip, dataPct);
    if (Date.now() < msgUntil) return hb(msgMode, msgText, tip);
    if (phText) return hb('busy', phText, IT ? 'Download delle foto dei difetti' : 'Downloading the photos of the defects', phPct);
    if (s.mode === 'auto' && s.pend && s.pend.size) {
      return hb('stale', '\u21e3 ' + (IT ? 'Nuovi dati \u00b7 tocca' : 'New data \u00b7 tap'),
                (IT ? 'Dati del ' : 'Data of ') + (s.pend.lm || '?') + (IT ? '. Tocca per scaricare' : '. Tap to download'));
    }
    if (s.mode === 'auto' && phWaiting(s)) {
      return hb('stale', '\ud83d\udcf7 ' + (IT ? 'Nuove foto \u00b7 tocca' : 'New photos \u00b7 tap'), IT ? 'Tocca per scaricare le foto dei difetti' : 'Tap to download the photos of the defects');
    }
    var left = s.mode === 'auto' ? phLeft(s) : null;
    if (!left && s.mode === 'auto' && s.ph && s.ph.checked === false) return hb('busy', '\ud83d\udcf7 ' + (IT ? 'controllo\u2026' : 'checking\u2026'), IT ? 'Controllo delle foto su questo dispositivo' : 'The photos on this device are being checked');
    if (left) return hb('busy', '\ud83d\udcf7 ' + phNum(left), online() ? (IT ? 'Foto non ancora tutte su questo dispositivo: si scaricano da sole. Tocca per continuare ora' : 'Not all photos are on this device yet: they download by themselves. Tap to go on now')
      : (IT ? 'Foto non ancora tutte su questo dispositivo: collegati a internet' : 'Not all photos are on this device yet: connect to the internet'), pctOf(left.haveBytes, left.bytes));
    if (Date.now() < checkedUntil) return hb('ok', '\u2713 ' + lm, (IT ? 'Controllato alle ' : 'Checked at ') + when(s.seen).slice(6) + '. ' + tip);
    if (s.mode === 'manual') return hb(s.age >= 24 ? 'stale' : 'idle', (s.age >= 24 ? '\u26a0 ' : '\u21c5 ') + lm, tip + (IT ? '. Aggiorna i dati' : '. Update the data'));
    hb(s.stale ? 'stale' : 'idle', (s.stale ? '\u26a0 ' : '\u21c5 ') + lm, tip + (IT ? '. Tocca per cercare nuovi dati' : '. Tap to look for new data'));
  }
  function say(mode, text, ms) { msgMode = mode; msgText = text; msgUntil = Date.now() + ms; render(); setTimeout(render, ms + 50); }
  function hbTap() {
    var s = S;
    if (!s || busy || phBusy) return;
    if (s.mode === 'manual') { location.href = './?manage=1'; return; }
    if (!(s.pend && s.pend.size) && phWaiting(s)) {
      if (!online()) return say('err', IT ? 'Nessuna connessione' : 'No connection', 3000);
      photosNow(); return;
    }
    dataNow();
  }
  /* data now, on any network; the megabytes come from the worker */
  function dataNow() {
    busy = true; dataProg = '\u2026'; render();
    fetch('state.json?now=1&net=' + (netAllowed() ? 1 : 0), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (n) {
      busy = false; dataProg = '';
      if (n && n.batch && (n.batch !== shown || otherFile(n.at))) { again(); return; }
      var err = n && n.last && n.last.status === 'err';
      S = n || S; staleBar(n);
      if (!err && n && n.ph && n.ph.checked === false) { phTry = 0; phGo(true); return render(); }
      if (!err && phLeft(n)) { phTry = 0; phHold = 0; phGo(); }                // r35: green only when the photos are all here, too
      say(err ? 'err' : phLeft(n) ? 'busy' : 'ok', err ? (IT ? 'Nessuna connessione' : 'No connection') : phLeft(n) ? '\ud83d\udcf7 ' + phNum(phLeft(n)) : '\u2713 ' + (n && n.ph ? (IT ? 'Dati e foto aggiornati' : 'Data and photos up to date') : IT ? 'Nessun dato pi\u00f9 recente' : 'No newer data yet'), 3000);
    }).catch(function () { busy = false; dataProg = ''; say('err', IT ? 'Nessuna connessione' : 'No connection', 3000); });
  }
  function photosNow() {
    phBusy = true; phPct = -1; phText = '\ud83d\udcf7 \u2026'; render();
    phTry = Date.now();
    fetch('state.json?ph=1&now=1&net=' + (netAllowed() ? 1 : 0) + '&first=' + encodeURIComponent(phHullNow()), { cache: 'no-store' }).catch(function () { phBusy = false; phText = ''; render(); });
  }
  var bc = null;
  try { bc = new BroadcastChannel('msc-reader:' + new URL('./', location.href).pathname); } catch (e) { bc = null; }
  if (bc) bc.onmessage = function (e) {
    var m = e.data || {};
    if (m.t === 'prog' && busy && m.total) { dataPct = pctOf(m.got, m.total); dataProg = (IT ? 'Aggiorno i dati \u00b7 ' : 'Updating data \u00b7 ') + dataPct + '%'; render(); }
    if (m.t === 'phprog') phProg(m);
    if (m.t === 'gone') location.replace('./');                       // r27: access closed, the data of this device is gone
    if (m.t === 'hold') location.replace('./?hold=' + m.why);
    if (m.t === 'phstate' && !phBusy) poll();
  };

  /* r20 (user 27.11): the photo progress also inside the photo area of the Defects LOG sheet (a srcdoc frame of the page,
     same origin), under its own note, in megabytes; r21: in the colours of the badge */
  function phInSheet(text) {
    var docs = [document];
    [].forEach.call(document.querySelectorAll('iframe'), function (f) { try { if (f.contentDocument) docs.push(f.contentDocument); } catch (e) {} });
    docs.forEach(function (d) {
      var stage = d.getElementById && d.getElementById('stage'), el = d.getElementById && d.getElementById('mscph');
      if (!stage) return;
      if (!text) { if (el) el.remove(); return; }
      if (!el) {
        el = d.createElement('div'); el.id = 'mscph';
        el.style.cssText = 'position:absolute;left:50%;top:62%;transform:translateX(-50%);z-index:50;padding:8px 14px;border-radius:999px;' +
          'background:#EAB308;color:#1f1400;font:700 14px/1.3 system-ui,-apple-system,sans-serif;white-space:nowrap;pointer-events:none;box-shadow:0 2px 10px rgba(0,0,0,.4)';
        stage.appendChild(el);
      }
      el.textContent = text;
    });
  }
  /* r33: a sheet that was built before the list of the photos was here says "Photos open in the Live app": not true in the reader */
  function phWords() {
    var say = phWaiting(S) ? (IT ? 'Foto: tocca il pulsante in alto per scaricarle.' : 'Photos: tap the badge at the top to download them.')
      : !online() ? (IT ? 'Foto non ancora su questo dispositivo: collegati a internet.' : 'Photo not on this device yet: connect to the internet.')
      : (IT ? 'Le foto si stanno scaricando. Appariranno qui da sole.' : 'The photos are being downloaded. They show here by themselves.');
    var p = phLeft(S);
    if (p && online() && !phWaiting(S)) say += ' ' + phNum(p);
    if (S && S.ver) say += ' (' + S.ver + ')';
    var say0 = say;
    [].forEach.call(document.querySelectorAll('iframe'), function (f) {
      try {
        say = say0;
        [].forEach.call(f.contentDocument.querySelectorAll('#empty span, #strip .hint'), function (n) { if (/Live app/.test(n.textContent) || (n.__msc && n.textContent !== say)) { n.__msc = 1; n.textContent = say; } });
        /* one photo that is not here: the same words; when its pack came, the sheet shows the defect again by itself */
        var w = f.contentWindow, e = f.contentDocument.getElementById('empty');
        if (phNone(w)) say = IT ? 'Questa foto non è ancora sul server.' : 'This photo is not on the server yet.';
        if (e && /not on this computer yet/.test(e.textContent)) { e.__at = Date.now(); e.__no = (/Photo (\d+) of No (\S+?):/.exec(e.textContent) || [])[0] || ''; e.textContent = e.__no + ' ' + say; e.__own = e.textContent; }
        else if (e && e.__own && e.textContent === e.__own && e.style.display !== 'none') {
          var own = e.__no + ' ' + say; if (own !== e.__own) e.textContent = e.__own = own;
          if (online() && Date.now() - e.__at > 6000 && w.cur && typeof w.select === 'function') { e.__at = Date.now(); e.__own = ''; phAgain(f, w); }
        }
      } catch (e) {}
    });
  }
  /* is the photo here now (its pack is fetched first, if the network allows it)? then the defect is shown again */
  var noTry = {};
  function phNone(w) { var d = w && w.cur; return !!d && online() && !phLeft(S) && noTry[location.origin + '/ph/' + d.h + '/' + ('000' + d.n).slice(-4) + '_01.jpg'] >= 3; }
  function phAgain(f, w) {
    var d = w.cur, u = location.origin + '/ph/' + d.h + '/' + ('000' + d.n).slice(-4) + '_01.jpg';
    fetch(u, { cache: 'no-store' }).then(function (r) {
      if (r.ok && w.cur === d) { noTry[u] = 0; w.select(d); poll(); return; }
      noTry[u] = (noTry[u] || 0) + 1; poll();
      var e = f.contentDocument.getElementById('empty'); if (e && w.cur === d) e.__own = e.textContent;
    }).catch(function () {});
  }
  setInterval(phWords, 500);
  setInterval(phGo, 5000);
  window.addEventListener('online', function () { phTry = 0; setTimeout(phGo, 1500); });
  function phProg(m) {
    if (m.check) {                                                             // r35: the photos on this device are being looked through
      phSeen = Date.now(); phBusy = false; phPct = Math.round(100 * m.n / Math.max(1, m.of)); phText = '\ud83d\udcf7 ' + (IT ? 'controllo ' : 'checking ') + phPct + '%'; render(); return;
    }
    phSeen = Date.now();
    if (m.part) { phBusy = false; phText = ''; phInSheet(null); poll(); return; }   // r33: one pack for the photo on the screen, not all
    if (m.err && /could not be stored/.test(m.err)) phHold = Date.now() + 600000;     // r34: not again and again
    if (m.done) {
      phBusy = false; phText = '';
      if (m.none) { phInSheet(null); poll(); return; }           // r26: a tap, but there are no photos on the server (any more)
      phInSheet(m.err ? null : '\ud83d\udcf7 ' + (IT ? 'Foto scaricate' : 'Photos downloaded') + (phReload ? (IT ? ': si vedono alla prossima apertura' : ': they show at the next opening') : ''));
      setTimeout(function () { phInSheet(null); }, 8000);
      say(m.err ? 'err' : 'ok', m.err ? '\ud83d\udcf7 ' + (IT ? 'Foto: errore' : 'Photos: error') : '\ud83d\udcf7 \u2713', 3000);
      setTimeout(function () { poll(); }, 3100);
      return;
    }
    phBusy = true;
    phPct = pctOf(m.got || 0, m.bytes || 0);
    phText = '\ud83d\udcf7 ' + (IT ? 'Aggiorno le foto \u00b7 ' : 'Updating photos \u00b7 ') + phPct + '%';
    render();
    phInSheet('\ud83d\udcf7 ' + (IT ? 'Download foto: ' : 'Downloading photos: ') + phPct + '%');
  }
  function photoFlag(s) {
    /* the page decides where photos come from when it builds the Defects LOG sheet; the worker sets this flag at the start
       of the page once the reader knows there are photos, here it is set for a sheet built later in this visit */
    if (s && s.ph) { window.__MSC_PH = 1; if (!PH_AT_LOAD) phReload = true; }
  }
  /* r20: after a look the badge says for a few seconds that the data was checked */
  function checked(s) {
    if (busy || !s.seen || !s.last || (s.last.status !== 'same' && s.last.status !== 'new')) return;
    if (Date.now() - s.seen > 120000) return;
    checkedUntil = Date.now() + 6000;
    setTimeout(render, 6100);
  }

  /* r18: a reminder under the header when the data may be out of date: the source could not be reached since new data may
     have come (no network, phone off), or (manual mode) the data is older than a day. Closes with x; comes back while so. */
  var bar = null, barOff = false;
  function staleBar(s) {
    var on = !!(s && s.stale) && !barOff;
    if (!on) { if (bar) { bar.remove(); bar = null; } return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'mscr-bar';
      bar.style.cssText = 'position:fixed;left:8px;right:8px;top:calc(60px + env(safe-area-inset-top));z-index:2147483001;' +
        'background:#EAB308;color:#1f1400;border-radius:10px;padding:9px 34px 9px 12px;box-shadow:0 3px 12px rgba(0,0,0,.35);' +
        'font:600 13px/1.35 system-ui,-apple-system,sans-serif';
      var x = document.createElement('button');
      x.textContent = '\u00d7';
      x.setAttribute('aria-label', IT ? 'Chiudi' : 'Close');
      x.style.cssText = 'position:absolute;right:4px;top:4px;width:28px;height:28px;border:0;background:none;color:#1f1400;font:700 18px/28px system-ui';
      x.onclick = function () { barOff = true; staleBar(null); };
      bar.appendChild(document.createElement('span'));
      bar.appendChild(x);
      document.body.appendChild(bar);
    }
    var lm = (s.lm || '?').replace(/\s*LT$/, '');
    bar.firstChild.textContent = s.mode === 'auto'
      ? (IT ? 'I dati potrebbero non essere aggiornati: dati del ' + lm + ', ultimo controllo ' + when(s.seen) + '. Collegati a internet o tocca \u26a0 in alto.'
            : 'The data may be out of date: data of ' + lm + ', last checked ' + when(s.seen) + '. Connect to the internet or tap \u26a0 at the top.')
      : (IT ? 'Dati del ' + lm + ': più di un giorno fa. Tocca \u26a0 in alto per aggiornare.'
            : 'Data of ' + lm + ': more than a day old. Tap \u26a0 at the top to update.');
    barPos();
  }

  /* r26: on wide screens the reminder goes under the strip with the sheet name, it would cover the box (the page's --k is
     known only inside its stage, so the place is measured) */
  function barPos() {
    if (!bar) return;
    var s = document.querySelector('.dm-desk #dm-strip'), b = document.getElementById('dm-st'), st = bar.style;
    var desk = !!(s && b && s.offsetHeight && b.offsetWidth);
    st.top = desk ? Math.round(s.getBoundingClientRect().bottom + 5) + 'px' : 'calc(60px + env(safe-area-inset-top))';
    st.left = desk ? Math.round(b.getBoundingClientRect().left) + 'px' : '8px';
    st.right = desk ? 'auto' : '8px';
    st.maxWidth = desk ? '780px' : '';
  }
  window.addEventListener('resize', function () { setTimeout(barPos, 300); });

  var poll0 = poll;
  poll = function (look) {
    return poll0(look).then(function (s) {
      if (s && (s.mode === 'auto' || s.mode === 'manual')) {
        photoFlag(s);
        if (look) { staleBar(s); checked(s); }
        render(s);
      }
      return s;
    });
  };

  poll().then(function (s) {
    if (s && s.mode === 'auto') { setTimeout(function () { poll(true); }, 2000); return; }   // opened: look now
    if (s && s.mode === 'manual') staleBar(s);
  });
})();
