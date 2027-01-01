/* /gate/<edition>/... and /gate/admin/... (Cloudflare Pages Function, 01.12.2026): the gate of the web reader. Instead of one
   link with the data key for everybody (functions/data), a PERSON gets access on a DEVICE:

     the device makes its own keys (the browser never gives the private halves out) and sends the public halves with a work
     mail address -> a code goes to that mailbox -> the code proves the mailbox -> the owner allows the device on the page
     /access/ -> from then on every look for data is signed by the device and checked against the list.

   The data key is still never on Cloudflare: the owner's page wraps it for that one device (ECDH + HKDF + AES-GCM), here only
   the wrapped copy is kept. Storage: D1 "DB" (people, devices, log, policy), the encrypted data and photos stay in KV "DATA".

     POST /gate/<ed>/start  {mail, name, pubs, pube, ua, lang}     -> {st: code|domain|no|slow|mail|wait, did, n}
     POST /gate/<ed>/code   {did, code, sig}                        -> {st: wait|code|late}
     POST /gate/<ed>/again  {did, sig}                              -> {st: code|slow|mail}
     POST /gate/<ed>/nomail {did, sig}                              -> {st: wait}        (no mail came: the owner decides)
     POST /gate/<ed>/state  {did, n, log, need, sig}                -> {st: code|wait|ok|off|dup|unknown, n, t, exp, lease, wrap}
     GET  /gate/<ed>/data[/ph[/<pack>]]   X-Dev, X-Ticket           -> as functions/data
     POST /gate/admin/<op>  X-Adm, X-Time, X-Sig                    -> reg, list, allow, deny, off, block, unblock, expect, policy, log,
                                                                       invite, invited, add, uninvite, join, joined, drop, push, pushtest, pin, free

   "n" changes at every look: a copy of the whole browser profile on another computer soon presents an old "n" and both are
   stopped (dup) until the owner allows the device again. One lost answer is no reason (the n before is accepted once).

   One more browser for the owner (01.12.2026): a working panel makes a secret and shows it as a QR code (in the part of the
   address after "#", which never comes here); here is only the number made of it (id). The new browser sends its public keys
   with a seal made with the secret (mac), the panel checks the seal and the owner presses Add; the data keys go over wrapped
   for that browser, with the secret mixed in, and are deleted here as soon as they were taken. 10 minutes, one browser.
   "Make it an app on this phone" (r31): the same, agreed to beforehand: the panel leaves the data keys here, encrypted with a
   key made of the secret, and the first one who comes with the secret (the new icon on the same phone) is an owner at once.

   r31 (01.12.2026, the owner's decision): without e-mails. With no mail set up a request goes straight to the owner, who asks
   the person for the number on the screen. The owner's app gets a notification (Web Push, encrypted for that app; the key of
   the sender is made here and kept in D1, "vapid"). */
const HDR = { 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };
const TICKET = 15 * 60 * 1000, CODE_LIFE = 15 * 60 * 1000, HOUR = 3600000, INVITE = 10 * 60 * 1000;
/* The mail domains that may ask: first from the setting GATE_DOMAINS ("a.com b.com"), then as saved on the owner's page. Per person at
   most two devices, one mobile (iPhone, iPad, Android) and one computer (Windows, Mac): a new one that is allowed closes the one
   before of the same kind. r41 (02.12.2026, the owner: "I am the administrator, I decide how many I have"): not for the owner's own
   address (ADMIN_MAIL) and not for people the owner marks "any number of devices" (people.free). */
const domainsOf = (s) => [...new Set(String(s || '').toLowerCase().split(/[\s,;]+/).map((x) => x.replace(/^@/, '')).filter((x) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(x)))].slice(0, 30);
let DEF = { domains: [], lease: 30, one: true, eddom: {} };
/* 15.12.2026 (the owner: "those of the domain or those I add by hand"): domains that may ask for ONE edition only (eddom, for
   instance the contractor's domain for hifog), beside the domains of every edition; an address added by hand works as before */
const eddomOf = (o) => { const r = {}; for (const e of Object.keys(TITLE)) { const d = domainsOf((o && Array.isArray(o[e]) ? o[e] : []).join(' ')); if (d.length) r[e] = d; } return r; };
const TE = new TextEncoder();

function headers(extra) {
  const h = new Headers(HDR);
  for (const k in extra || {}) if (extra[k] !== undefined && extra[k] !== '') h.set(k, extra[k]);
  return h;
}
const J = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: headers({ 'Content-Type': 'application/json' }) });
const nothing = () => new Response('Not found', { status: 404, headers: headers({ 'Content-Type': 'text/plain' }) });
const hex = (u) => [...u].map((b) => b.toString(16).padStart(2, '0')).join('');
async function sha(s) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', TE.encode(s)))); }
const rand = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
function unb(s) {
  s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
async function signed(pubs, text, sig) {
  try {
    const k = await crypto.subtle.importKey('raw', unb(pubs), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, unb(sig), TE.encode(text));
  } catch (e) { return false; }
}
async function point(s, alg) {                                                 // a real P-256 public key, 65 bytes
  try {
    const u = unb(s);
    if (u.length !== 65 || u[0] !== 4) return false;
    await crypto.subtle.importKey('raw', u, { name: alg, namedCurve: 'P-256' }, true, alg === 'ECDSA' ? ['verify'] : []);
    return true;
  } catch (e) { return false; }
}
/* names and texts that other people typed: no control characters, one line, a limit */
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const mailOf = (s) => { const m = String(s || '').trim().toLowerCase(); return m.length <= 100 && /^[a-z0-9._%+'-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(m) ? m : ''; };
const ownMail = (c) => String(c.env.ADMIN_MAIL || '').trim().toLowerCase();
/* r44 (10.12.2026): the owner's own addresses, left out of Usage, Stats and Person and shown under "Mine" in the log:
   ADMIN_MAIL, an address asked for under the same full name as on his own devices, and a mistyped copy of his address
   (the same letters with one doubled). The panel shows the list, so a wrong one is seen at once. */
async function ownSet(c) {
  const own = ownMail(c);
  if (!own) return [];
  const r = (await c.db.prepare('SELECT DISTINCT lower(trim(mail)) AS mail, lower(trim(name)) AS name FROM devices').all()).results;
  const names = new Set(r.filter((x) => x.mail === own && /\s/.test(x.name || '')).map((x) => x.name));
  const flat = (m) => String(m).split('@')[0].replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
  const out = new Set([own]);
  for (const x of r) if (x.mail && (names.has(x.name) || flat(x.mail) === flat(own))) out.add(x.mail);
  return [...out].slice(0, 40);
}
const freeOf = (c, p, mail) => (!!mail && mail === ownMail(c)) || !!(p && +p.free);
const kindOf = (ua) => (/iPhone|iPad|Android/.test(ua) ? 'm' : 'c');
/* the short number a person can read out: from the device's own keys, so another device never has it by choice */
const numOf = (did) => String(parseInt(did.slice(0, 8), 16) % 10000).padStart(4, '0');

let ready = null;
function schema(db) {
  if (!ready) ready = db.batch([
    'CREATE TABLE IF NOT EXISTS people (mail TEXT PRIMARY KEY, name TEXT, st TEXT, since INTEGER, note TEXT)',
    'CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, ed TEXT, mail TEXT, name TEXT, ua TEXT, kind TEXT, lang TEXT, st TEXT, pubs TEXT, pube TEXT, proof INTEGER DEFAULT 0, eph TEXT, iv TEXT, wrap TEXT, ' +
      'made INTEGER, allowed INTEGER, seen INTEGER, looks INTEGER DEFAULT 0, n0 TEXT, n1 TEXT, reset INTEGER DEFAULT 0, tk TEXT, tkx INTEGER, code TEXT, codeat INTEGER, tries INTEGER DEFAULT 0, land TEXT)',
    'CREATE INDEX IF NOT EXISTS devices_mail ON devices (mail)',
    'CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, ed TEXT, did TEXT, mail TEXT, ev TEXT, info TEXT, ip TEXT)',
    'CREATE INDEX IF NOT EXISTS log_at ON log (at)', 'CREATE INDEX IF NOT EXISTS log_ev ON log (ev, at)',
    'CREATE TABLE IF NOT EXISTS admins (id TEXT PRIMARY KEY, name TEXT, pubs TEXT, since INTEGER)',
    'CREATE TABLE IF NOT EXISTS policy (k TEXT PRIMARY KEY, v TEXT)',
    'CREATE TABLE IF NOT EXISTS invites (id TEXT PRIMARY KEY, adm TEXT, made INTEGER, st TEXT, name TEXT, ua TEXT, land TEXT, pubs TEXT, pube TEXT, mac TEXT, eph TEXT, iv TEXT, wrap TEXT)',
    'CREATE TABLE IF NOT EXISTS push (adm TEXT PRIMARY KEY, url TEXT, p256 TEXT, auth TEXT, since INTEGER, ok INTEGER, bad INTEGER)',
  ].map((s) => db.prepare(s))).then(async () => {                              // r38: phone and position, also in a database of before
    const have = (await db.prepare('PRAGMA table_info(devices)').all()).results.map((x) => x.name);
    for (const col of ['phone', 'job']) if (have.indexOf(col) < 0) await db.prepare('ALTER TABLE devices ADD COLUMN ' + col + ' TEXT').run().catch(() => {});
    const hp = (await db.prepare('PRAGMA table_info(people)').all()).results.map((x) => x.name);   // r41: any number of devices
    if (hp.indexOf('free') < 0) await db.prepare('ALTER TABLE people ADD COLUMN free INTEGER DEFAULT 0').run().catch(() => {});
  }).catch((e) => { ready = null; throw e; });
  return ready;
}
async function policy(db) {
  const r = await db.prepare("SELECT v FROM policy WHERE k = 'main'").first();
  try { return Object.assign({}, DEF, r ? JSON.parse(r.v) : {}); } catch (e) { return Object.assign({}, DEF); }
}
const log = (c, ev, o) => c.db.prepare('INSERT INTO log (at, ed, did, mail, ev, info, ip) VALUES (?, ?, ?, ?, ?, ?, ?)')
  .bind((o && o.at) || c.now, (o && o.ed) || c.ed || '', (o && o.did) || '', (o && o.mail) || '', ev, clean((o && o.info) || '', 200), c.ip);

/* Sent means: the flow says so itself (200 {"sent": true} from its Response step, after Outlook took the mail). A bare 202
   ("accepted") is what a flow answers also when its Outlook connection is dead, for instance after a change of the MSC password. */
async function send(c, msg) {
  let ok = false;
  try {
    if (c.env.MAIL) ok = !!(await c.env.MAIL(msg));                            // tests
    else if (c.env.MAIL_URL) {
      const r = await fetch(c.env.MAIL_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(msg), signal: AbortSignal.timeout(25000) });
      ok = r.status === 200 && (await r.json()).sent === true;
    }
  } catch (e) { ok = false; }
  await log(c, ok ? 'mailok' : 'mailerr', { mail: msg.kind === 'admin' ? '' : msg.to, info: msg.kind }).run();
  return ok;
}
/* ---------------------------------------------------------------- notifications for the owner's app (Web Push, RFC 8291 / 8292) */
const b64u = (u) => { let s = ''; for (const x of new Uint8Array(u)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const join = (...a) => { const u = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of a) { u.set(x, o); o += x.length; } return u; };
const PUSHHOST = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
async function vapid(c) {
  const get = async () => { const r = await c.db.prepare("SELECT v FROM policy WHERE k = 'vapid'").first(); return r ? JSON.parse(r.v) : null; };
  let v = await get();
  if (!v) {
    const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    await c.db.prepare("INSERT OR IGNORE INTO policy (k, v) VALUES ('vapid', ?)").bind(JSON.stringify({ pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), key: await crypto.subtle.exportKey('jwk', k.privateKey) })).run();
    v = await get();
  }
  return v;
}
async function hkdf(salt, ikm, info, n) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, n * 8));
}
async function pushOne(c, v, s, msg) {
  const ua = unb(s.p256), eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), as = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, eph.privateKey, 256));
  const ikm = await hkdf(unb(s.auth), ecdh, join(TE.encode('WebPush: info\0'), ua, as), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, TE.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: await hkdf(salt, ikm, TE.encode('Content-Encoding: nonce\0'), 12) }, cek, join(TE.encode(JSON.stringify(msg)), new Uint8Array([2]))));
  const part = (o) => b64u(TE.encode(JSON.stringify(o))), head = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(s.url).origin, exp: Math.floor(c.now / 1000) + 12 * 3600, sub: c.origin + '/access/' });
  const sk = await crypto.subtle.importKey('jwk', v.key, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), jwt = head + '.' + b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, sk, TE.encode(head)));
  const req = { method: 'POST', body: join(salt, new Uint8Array([0, 0, 16, 0, 65]), as, ct), headers: { Authorization: `vapid t=${jwt}, k=${v.pub}`, TTL: '86400', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream' }, signal: AbortSignal.timeout(15000), redirect: 'manual' };
  const r = await (c.env.PUSH || fetch)(s.url, req);                           // c.env.PUSH: tests
  return r.status;
}
/* to every owner's app that asked for it; not more than 40 an hour. Returns {sent, failed}. only: one app (a test) */
async function push(c, msg, only) {
  const out = { sent: 0, failed: 0 };
  try {
    const l = await c.db.prepare('SELECT push.* FROM push JOIN admins ON admins.id = push.adm' + (only ? ' WHERE adm = ?' : '')).bind(...(only ? [only] : [])).all();
    if (!l.results.length) return out;
    if (!only && (await c.db.prepare("SELECT COUNT(*) AS n FROM log WHERE ev = 'push' AND at > ?").bind(c.now - HOUR).first()).n >= 40) return out;
    const v = await vapid(c);
    for (const s of l.results.slice(0, 6)) {
      let st = 0;
      try { st = await pushOne(c, v, s, msg); } catch (e) { st = 0; }
      if (st >= 200 && st < 300) out.sent++; else out.failed++;
      await (st === 404 || st === 410 ? c.db.prepare('DELETE FROM push WHERE adm = ?').bind(s.adm)                     // the app is gone or the person said no
        : st >= 200 && st < 300 ? c.db.prepare('UPDATE push SET ok = ?, bad = 0 WHERE adm = ?').bind(c.now, s.adm) : c.db.prepare('UPDATE push SET bad = ? WHERE adm = ?').bind(c.now, s.adm)).run();
    }
    await log(c, 'push', { info: msg.kind + ' ' + out.sent + '/' + out.failed }).run();
  } catch (e) { out.failed++; }
  return out;
}
/* 15.12.2026: hifog = the HiFog sheet alone (reader /hifog/), for the contractor that installs the system */
/* 24.12.2026: gfr = GFR | Warranty (reader /gfr/), sensitive. Since 28.12.2026 (user) others may ask, but only from the
   domains of GFRDOM, neither the domain lists nor known people count; the owner allows every device for gfr by itself: access to another edition gives nothing here, and the other way round */
const GFRDOM = ['mscsite-it.co.uk'];
/* 29.12.2026 (user: "access only for my e-mail for now"): win95 = draft of the next project; only the owner's address may ask, nobody else */
/* 01.01.2027 (user: a separate test ground): explorer = test page of corrections before they go to the guests, the owner only */
const OWNONLY = ['win95', 'explorer'];
const TITLE = { crmge: 'CRM MSC GE', deckmap: 'MSC Deck Map', hifog: 'MSC HiFog', gfr: 'MSC GFR', win95: 'CRM GE Win95', explorer: 'CRM GE Explorer' };
function codeMail(ed, lang, code, to) {
  const t = TITLE[ed] || 'MSC', it = lang === 'it';
  return { kind: 'code', to, subject: it ? `${t}: codice ${code}` : `${t}: code ${code}`,
    text: it ? `Il suo codice per ${t} è ${code}.\nVale 15 minuti, per un solo dispositivo. Non lo comunichi ad altri: chi lo usa riceve i dati a suo nome.\nSe non l’ha richiesto, ignori questo messaggio.`
      : `Your code for ${t} is ${code}.\nIt is valid for 15 minutes and for one device. Do not give it to anyone: whoever uses it gets the data in your name.\nIf you did not ask for it, ignore this message.` };
}
async function newCode(c, d) {
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
  await c.db.batch([c.db.prepare("UPDATE devices SET st = 'code', code = ?, codeat = ?, tries = 0 WHERE id = ?").bind(await sha(d.id + '|' + code), c.now, d.id),
    log(c, 'code', { did: d.id, mail: d.mail })]);
  return send(c, codeMail(c.ed, d.lang, code, d.mail));
}
/* not more than 5 codes an hour to one address, 15 from one network, 200 a day in all */
/* 29.12.2026 (user: a person with a computer could not add the phone): somebody the owner has allowed or added by hand may ask 20 times
   an hour and is not held up by the requests of others in the same network; the limit of the day for everybody stays */
async function slow(c, mail, known) {
  const q = (w, v, ms) => c.db.prepare(`SELECT COUNT(*) AS n FROM log WHERE ev IN ('code', 'refused', 'nomail') AND at > ?${w}`).bind(...[c.now - ms].concat(v)).first();
  const [a, b, d] = await Promise.all([q(' AND mail = ?', [mail], HOUR), q(' AND ip = ?', [c.ip], HOUR), q('', [], 24 * HOUR)]);
  return a.n >= (known ? 20 : 5) || (!known && b.n >= 15) || d.n >= 200;
}
async function waiting(c, d, proof) {
  await c.db.batch([c.db.prepare("UPDATE devices SET st = 'wait', proof = ?, code = NULL WHERE id = ?").bind(proof, d.id), log(c, proof ? 'proved' : 'nomail', { did: d.id, mail: d.mail, info: d.name })]);
  c.waitUntil(push(c, { kind: 'ask', title: (TITLE[c.ed] || 'MSC') + ': access request, ' + d.name, body: ['Asks for ' + (TITLE[c.ed] || c.ed), d.job, d.mail, d.ua, 'Number ' + numOf(d.id)].filter(Boolean).join('\n'), tag: 'ask-' + d.id }));
  if (c.env.ADMIN_MAIL && mailSet(c)) await send(c, { kind: 'admin', to: c.env.ADMIN_MAIL, subject: `${TITLE[c.ed]}: access request, ${d.name}`,
    text: `${d.name} <${d.mail}>\n${d.ua}\nNumber ${numOf(d.id)}\nMailbox ${proof ? 'proved by the code' : 'NOT proved (no mail came): call and compare the number'}\n\nAllow or refuse: ${c.origin}/access/` });
}

const mailSet = (c) => !!(c.env.MAIL || c.env.MAIL_URL);
async function start(c, b) {
  const mail = mailOf(b.mail), name = clean(b.name, 60), phone = clean(b.phone, 30).replace(/[^0-9+ ()./-]/g, ''), job = clean(b.job, 60);
  if (!mail || name.length < 2 || !(await point(b.pubs, 'ECDSA')) || !(await point(b.pube, 'ECDH'))) return J({ st: 'bad' }, 400);
  const id = (await sha(b.pubs + '|' + b.pube)).slice(0, 24), pol = await policy(c.db);
  const [old, who] = await Promise.all([c.db.prepare('SELECT * FROM devices WHERE id = ?').bind(id).first(), c.db.prepare('SELECT * FROM people WHERE mail = ?').bind(mail).first()]);
  if (old && old.st !== 'code') return J({ st: old.st === 'ok' ? 'wait' : old.st, did: id, n: old.n1, num: numOf(id) });
  if (await slow(c, mail, !!(who && (who.st === 'ok' || who.st === 'expect')))) return J({ st: 'slow' });
  if (who && who.st === 'blocked') { await log(c, 'refused', { mail, info: 'blocked person, ' + name }).run(); return J({ st: 'no' }); }
  const dom = mail.split('@')[1];
  /* r46: a person known for MSC HiFog only (expected "only for MSC HiFog", note 'hifog', or allowed so far only on hifog) may not ask
     for the other editions through that; the domain lists still count */
  /* 28.12.2026 (user): GFR = claims of the Owner against the yard: only people of these domains may ask */
  if (c.ed === 'gfr' && GFRDOM.indexOf(dom) < 0 && mail !== ownMail(c)) { await log(c, 'refused', { mail, info: 'domain, ' + name }).run(); return J({ st: 'domain' }); }
  if (OWNONLY.indexOf(c.ed) >= 0 && (!ownMail(c) || mail !== ownMail(c))) { await log(c, 'refused', { mail, info: 'owner only, ' + name }).run(); return J({ st: 'domain' }); }
  let known = !!(who && (who.st === 'ok' || who.st === 'expect'));
  if (known && c.ed !== 'hifog') known = who.note !== 'hifog';
  if (c.ed === 'gfr' || OWNONLY.indexOf(c.ed) >= 0) known = true;                                          // only people of GFRDOM and the owner come this far
  if (!known && pol.domains.indexOf(dom) < 0 && ((pol.eddom || {})[c.ed] || []).indexOf(dom) < 0) {
    await log(c, 'refused', { mail, info: 'domain, ' + name }).run(); return J({ st: 'domain' });
  }
  const d = { id, mail, name, lang: b.lang === 'it' ? 'it' : 'en', ua: clean(b.ua, 120), n1: rand(12) };
  await c.db.prepare('INSERT INTO devices (id, ed, mail, name, ua, kind, lang, st, pubs, pube, made, n1, land, phone, job) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ' +
    'ON CONFLICT (id) DO UPDATE SET mail = excluded.mail, name = excluded.name, lang = excluded.lang, n1 = excluded.n1, phone = excluded.phone, job = excluded.job')
    .bind(id, c.ed, mail, name, d.ua, kindOf(d.ua), d.lang, 'code', b.pubs, b.pube, c.now, d.n1, c.land, phone, job).run();
  Object.assign(d, { phone, job });
  if (!mailSet(c)) { await waiting(c, d, 0); return J({ st: 'wait', did: id, n: d.n1, num: numOf(id) }); }
  return J({ st: (await newCode(c, d)) ? 'code' : 'mail', did: id, n: d.n1, num: numOf(id) });
}

async function state(c, b, d) {
  const back = (st, x) => J(Object.assign({ st, num: numOf(d.id), now: c.now }, x));
  if (d.st === 'code' || d.st === 'wait') return back(d.st, { n: d.n1, mail: d.mail });
  if (d.st === 'no' || d.st === 'off') return back('off');
  if (d.st === 'dup') return back('dup');
  const who = await c.db.prepare('SELECT st FROM people WHERE mail = ?').bind(d.mail).first();
  if (d.st !== 'ok' || !who || who.st !== 'ok') return back('off');
  const isNew = b.n === d.n1, isPrev = !!d.n0 && b.n === d.n0;
  if (!isNew && !isPrev && !d.reset) {
    await c.db.batch([c.db.prepare("UPDATE devices SET st = 'dup', tk = NULL WHERE id = ?").bind(d.id), log(c, 'dup', { did: d.id, mail: d.mail, info: c.land })]);
    c.waitUntil(push(c, { kind: 'dup', title: 'One device key in two places', body: d.name + ', ' + d.mail + '\nBoth are stopped. Number ' + numOf(d.id), tag: 'dup-' + d.id }));
    if (c.env.ADMIN_MAIL && mailSet(c)) await send(c, { kind: 'admin', to: c.env.ADMIN_MAIL, subject: `${TITLE[c.ed]}: one device key in two places, ${d.name}`, text: `${d.name} <${d.mail}>, number ${numOf(d.id)}. Both are stopped. ${c.origin}/access/` });
    return back('dup');
  }
  const pol = await policy(c.db), n = rand(12), t = rand(24);
  const r = await c.db.prepare('UPDATE devices SET n0 = ?, n1 = ?, tk = ?, tkx = ?, seen = ?, looks = looks + 1, reset = 0, land = ? WHERE id = ? AND n1 = ?' + (isNew || d.reset ? '' : ' AND n0 = ?'))
    .bind(...[b.n, n, t, c.now + TICKET, c.now, c.land, d.id, d.n1].concat(isNew || d.reset ? [] : [b.n])).run();
  if (!r.meta || !r.meta.changes) return back('again');                         // another look of the same device came in between
  let ev = [];
  try { ev = JSON.parse(b.log || '[]'); } catch (e) { ev = []; }
  ev = (Array.isArray(ev) ? ev : []).slice(0, 140).filter((x) => x && ['open', 'photo', 'close'].indexOf(x.ev) >= 0);
  /* what happened without network carries the device's clock: never in the future, not older than the lease */
  const rows = ev.map((x) => [Math.max(c.now - 40 * 24 * HOUR, Math.min(c.now, +x.t || c.now)), c.ed, d.id, d.mail, x.on ? x.ev : x.ev + '-off', clean(x.i, 60), c.ip]);
  const ins = [];                                                              // D1: 100 values a statement, 50 statements a request
  for (let i = 0; i < rows.length; i += 14) {
    const part = rows.slice(i, i + 14);
    ins.push(c.db.prepare('INSERT INTO log (at, ed, did, mail, ev, info, ip) VALUES ' + part.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(', ')).bind(...part.flat()));
  }
  if (ins.length) await c.db.batch(ins);
  return back('ok', { n, t, exp: TICKET, lease: pol.lease, took: ev.length, wrap: b.need ? { eph: d.eph, iv: d.iv, wrap: d.wrap } : undefined });
}

/* r37 (01.12.2026, weak connections): ?from=<byte> gives the rest of a pack, so that a device goes on where its connection broke
   off. PART: the parts as upload_data.py cuts them. Only the bytes to skip are touched here, the rest is passed on as it comes. */
const PART = 24 * 1024 * 1024;
function fromOf(request, size) {
  const v = Math.floor(+(new URL(request.url).searchParams.get('from') || 0));
  return v > 0 && v < size ? v : 0;
}
async function passOn(stream, skip, writable) {
  if (skip) {
    const rd = stream.getReader();
    let left = skip, tail = null;
    while (left > 0) {
      const x = await rd.read();
      if (x.done) throw new Error('part too short');
      if (x.value.length > left) { tail = x.value.subarray(left); left = 0; } else left -= x.value.length;
    }
    rd.releaseLock();
    if (tail) { const w = writable.getWriter(); await w.write(tail); w.releaseLock(); }
  }
  await stream.pipeTo(writable, { preventClose: true });
}
/* the encrypted data and the photos: the same bytes as functions/data, for a device with a fresh ticket */
async function data(c, rest) {
  const { request, env } = c;
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: headers({ Allow: 'GET, HEAD' }) });
  const did = request.headers.get('X-Dev') || '', tk = request.headers.get('X-Ticket') || '';
  if (!/^[0-9a-f]{24}$/.test(did) || tk.length !== 48) return nothing();
  const d = await c.db.prepare('SELECT id, ed, mail, st, tk, tkx FROM devices WHERE id = ?').bind(did).first();
  if (!d || d.ed !== c.ed || d.st !== 'ok' || !same(d.tk, tk) || d.tkx < c.now) return J({ st: 'ticket' }, 401);
  const inm = (request.headers.get('If-None-Match') || '').replace(/^W\//, '');
  if (!rest.length) {
    const meta = await env.DATA.get(c.ed + ':meta', { type: 'json' });
    if (!meta || !meta.etag) return nothing();
    const etag = '"' + meta.etag + '"';
    const h = headers({ ETag: etag, 'X-Batch': meta.batch || '', 'X-LM': meta.lm || '', 'X-Size': String(meta.size || 0), 'Last-Modified': meta.at ? new Date(meta.at).toUTCString() : '' });
    if (inm && inm === etag) return new Response(null, { status: 304, headers: h });
    if (request.method === 'HEAD') return new Response(null, { status: 200, headers: h });
    /* 05.12.2026: a .dat above 16 MiB is kept in parts <ed>:<etag>:<i> (meta.parts), as in functions/data: joined here into
       one file. Until this fix the readers behind the gate found no file from 09:58 on and said "No connection". */
    const n = Math.max(1, Math.floor(+meta.parts || 1));
    const body = await env.DATA.get(c.ed + ':' + meta.etag + (n > 1 ? ':0' : ''), { type: 'stream' });
    if (!body) return nothing();
    await log(c, 'data', { did, mail: d.mail, info: meta.lm }).run();
    h.set('Content-Type', 'application/octet-stream');
    if (meta.size) h.set('Content-Length', String(meta.size));
    if (n === 1) return new Response(body, { status: 200, headers: h });
    const { readable, writable } = new TransformStream();
    c.waitUntil((async () => {
      try {
        await body.pipeTo(writable, { preventClose: true });
        for (let i = 1; i < n; i++) {
          const s = await env.DATA.get(c.ed + ':' + meta.etag + ':' + i, { type: 'stream' });
          if (!s) throw new Error('part missing');
          await s.pipeTo(writable, { preventClose: true });
        }
        await writable.close();
      } catch (e) { await writable.abort(e); }
    })());
    return new Response(readable, { status: 200, headers: h });
  }
  if (rest[0] !== 'ph' || rest.length > 2) return nothing();
  const idx = await env.DATA.get(c.ed + ':phidx', { type: 'json' });
  if (!idx || !idx.packs) return nothing();
  if (rest.length === 1) {
    const list = {};
    for (const n in idx.packs) list[n] = { etag: idx.packs[n].etag, size: idx.packs[n].size };
    const body = JSON.stringify({ packs: list, at: idx.at || 0 }), etag = '"' + (await sha(body)).slice(0, 20) + '"', h = headers({ 'Content-Type': 'application/json', ETag: etag });
    if (inm && inm === etag) return new Response(null, { status: 304, headers: h });
    return new Response(request.method === 'HEAD' ? null : body, { status: 200, headers: h });
  }
  const p = /^[0-9]{4}_[0-9]{2,3}\.pak$/.test(rest[1]) && Object.prototype.hasOwnProperty.call(idx.packs, rest[1]) ? idx.packs[rest[1]] : null;
  if (!p) return nothing();
  const etag = '"' + p.etag + '"', h = headers({ ETag: etag, 'Content-Type': 'application/octet-stream', 'X-Size': String(p.size) });
  if (inm && inm === etag) return new Response(null, { status: 304, headers: h });
  const from = fromOf(request, p.size);
  h.set('Content-Length', String(p.size - from));
  if (from) h.set('X-From', String(from));
  if (request.method === 'HEAD') return new Response(null, { status: 200, headers: h });
  if (p.r2) {                                                         // 20.12.2026: the pack is one object in R2 (bucket bound as PH)
    if (!env.PH) return nothing();
    const o = await env.PH.get(p.r2, from ? { range: { offset: from } } : undefined);
    if (!o || !o.body) return nothing();
    return new Response(o.body, { status: 200, headers: h });
  }
  const key = (i) => c.ed + ':ph:' + rest[1] + ':' + p.etag + ':' + i, n = p.parts || 1;
  const i0 = n > 1 ? Math.min(n - 1, Math.floor(from / PART)) : 0, skip = from - i0 * PART;
  const first = await env.DATA.get(key(i0), { type: 'stream' });
  if (!first) return nothing();
  if (i0 === n - 1 && !skip) return new Response(first, { status: 200, headers: h });
  const { readable, writable } = new TransformStream();
  c.waitUntil((async () => {
    try {
      await passOn(first, skip, writable);
      for (let i = i0 + 1; i < n; i++) {
        const s = await env.DATA.get(key(i), { type: 'stream' });
        if (!s) throw new Error('part missing');
        await s.pipeTo(writable, { preventClose: true });
      }
      await writable.close();
    } catch (e) { await writable.abort(e); }
  })());
  return new Response(readable, { status: 200, headers: h });
}

/* ---------------------------------------------------------------- the owner's page */
async function admin(c, op, raw) {
  let b;
  try { b = JSON.parse(raw || '{}'); } catch (e) { return J({ st: 'bad' }, 400); }
  if (!b || typeof b !== 'object') return J({ st: 'bad' }, 400);
  const time = +(c.request.headers.get('X-Time') || 0), sig = c.request.headers.get('X-Sig') || '', aid = c.request.headers.get('X-Adm') || '';
  const text = 'admin|' + op + '|' + time + '|' + (await sha(raw || '{}'));
  if (Math.abs(c.now - time) > 5 * 60000) return J({ st: 'time' }, 403);
  if (op === 'reg') {                                                          // once per start secret: the owner's own browser
    const used = await c.db.prepare("SELECT v FROM policy WHERE k = 'boot'").first();
    const boot = c.env.ADMIN_BOOT || '';
    if (!(await point(b.pubs, 'ECDSA')) || !(await signed(b.pubs, text, sig))) return J({ st: 'bad' }, 403);
    if (boot.length !== 64 || (used && used.v === boot) || !same(await sha(String(b.boot || '')), boot)) { await log(c, 'admin-refused', { info: 'start secret' }).run(); return J({ st: 'no' }, 403); }
    const id = (await sha(b.pubs)).slice(0, 24);
    await c.db.batch([c.db.prepare('INSERT OR REPLACE INTO admins (id, name, pubs, since) VALUES (?, ?, ?, ?)').bind(id, clean(b.name, 40), b.pubs, c.now),
      c.db.prepare("INSERT OR REPLACE INTO policy (k, v) VALUES ('boot', ?)").bind(boot), log(c, 'admin-new', { info: clean(b.name, 40) })]);
    return J({ st: 'ok', id });
  }
  const inv = /^[0-9a-f]{32}$/.test(b.id || '') ? await c.db.prepare('SELECT * FROM invites WHERE id = ?').bind(b.id).first() : null;
  const live = !!inv && c.now - inv.made < (inv.st === 'ok' ? 2 : 1) * INVITE;
  if (op === 'join') {                                                         // a new browser of the owner, with the code of a working panel
    if (!(await point(b.pubs, 'ECDSA')) || !(await point(b.pube, 'ECDH')) || !(await signed(b.pubs, text, sig))) return J({ st: 'bad' }, 403);
    const mine = live && inv.st === 'ask' && inv.pubs === b.pubs && inv.pube === b.pube;
    if (live && inv.st === 'new' && inv.wrap) {                                // agreed to beforehand: only once
      const u = await c.db.prepare("UPDATE invites SET st = 'ok', name = ?, ua = ?, land = ?, pubs = ?, pube = ? WHERE id = ? AND st = 'new'").bind(clean(b.name, 40) || 'Owner', clean(b.ua, 120), c.land, b.pubs, b.pube, b.id).run();
      if (u.meta && u.meta.changes) {
        await c.db.batch([c.db.prepare('INSERT OR REPLACE INTO admins (id, name, pubs, since) VALUES (?, ?, ?, ?)').bind((await sha(b.pubs)).slice(0, 24), clean(b.name, 40) || 'Owner', b.pubs, c.now), log(c, 'admin-new', { info: clean(b.name, 40) + ' (' + clean(b.ua, 120) + '), an app made on the same device' })]);
        c.waitUntil(push(c, { kind: 'admin', title: 'A browser was added to the owner panel', body: clean(b.name, 40) + '. Not you? Remove it in Settings.', tag: 'admin' }));
        return J({ st: 'ok', auto: 1, iv: inv.iv, wrap: inv.wrap });
      }
    }
    const r = live && inv.st === 'new' && !inv.wrap ? await c.db.prepare("UPDATE invites SET st = 'ask', name = ?, ua = ?, land = ?, pubs = ?, pube = ?, mac = ? WHERE id = ? AND st = 'new'")
      .bind(clean(b.name, 40) || 'Owner', clean(b.ua, 120), c.land, b.pubs, b.pube, clean(b.mac, 60), b.id).run() : null;
    if (!mine && !(r && r.meta && r.meta.changes)) { await log(c, 'admin-refused', { info: 'code of a panel: used, too old or unknown' }).run(); return J({ st: 'late' }, 403); }
    return J({ st: 'ok' });
  }
  if (op === 'joined') {
    if (!live || !inv.pubs) return J({ st: 'ok', state: 'gone' });
    if (!(await signed(inv.pubs, text, sig))) return J({ st: 'no' }, 403);
    if (b.done && inv.st === 'ok') { await c.db.prepare('DELETE FROM invites WHERE id = ?').bind(inv.id).run(); return J({ st: 'ok', state: 'done' }); }
    return J(Object.assign({ st: 'ok', state: inv.st }, inv.st === 'ok' ? { eph: inv.eph, iv: inv.iv, wrap: inv.wrap } : {}));
  }
  const a = await c.db.prepare('SELECT * FROM admins WHERE id = ?').bind(aid).first();
  if (!a || !(await signed(a.pubs, text, sig))) return J({ st: 'no' }, 403);
  /* r32 (the owner's wish): closing a device or a person, removing an owner's browser and changing the rules need the PIN, when one
     is set (Settings). Only its keyed fingerprint is kept; 5 wrong ones in 15 minutes lock it for that time, on every panel. */
  const pinRow = await c.db.prepare("SELECT v FROM policy WHERE k = 'pin'").first(), pinHash = (salt, p) => sha(salt + '|' + (c.env.ADMIN_BOOT || 'x') + '|pin|' + p);
  const pinBad = async () => {
    if (!pinRow) return '';
    if ((await c.db.prepare("SELECT COUNT(*) AS n FROM log WHERE ev = 'badpin' AND at > ?").bind(c.now - 15 * 60000).first()).n >= 5) return 'pinlock';
    const v = JSON.parse(pinRow.v);
    if (same(await pinHash(v.salt, String(b.pin || '')), v.hash)) return '';
    await log(c, 'badpin', { info: op + ', on ' + a.name }).run();
    return 'pin';
  };
  if (op === 'off' || op === 'block' || op === 'drop' || op === 'policy' || op === 'pin' || op === 'free') { const e = await pinBad(); if (e) return J({ st: e }, 403); }
  if (op === 'pin') {
    if (!/^[0-9]{4,8}$/.test(String(b.next || ''))) return J({ st: 'bad' }, 400);
    const salt = rand(12);
    await c.db.batch([c.db.prepare("INSERT OR REPLACE INTO policy (k, v) VALUES ('pin', ?)").bind(JSON.stringify({ salt, hash: await pinHash(salt, String(b.next)) })), log(c, 'pin', { info: 'on ' + a.name })]);
    return J({ st: 'ok' });
  }
  const dev = async (id) => c.db.prepare('SELECT * FROM devices WHERE id = ?').bind(String(id || '')).first();
  const done = async (list) => { await c.db.batch(list); return J({ st: 'ok' }); };
  if (op === 'list') {
    const [p, d, l, pol, mo, me, adm] = await Promise.all([c.db.prepare('SELECT * FROM people ORDER BY name').all(),
      c.db.prepare('SELECT id, ed, mail, name, ua, kind, st, proof, pube, made, allowed, seen, looks, land, phone, job FROM devices ORDER BY made DESC LIMIT 500').all(),
      c.db.prepare("SELECT * FROM log WHERE ev NOT IN ('mailok', 'push') ORDER BY id DESC LIMIT ?").bind(Math.min(1000, +b.log || 200)).all(), policy(c.db),
      c.db.prepare("SELECT MAX(at) AS t FROM log WHERE ev = 'mailok'").first(), c.db.prepare("SELECT MAX(at) AS t, MIN(at) AS f FROM log WHERE ev = 'mailerr' AND at > COALESCE((SELECT MAX(at) FROM log WHERE ev = 'mailok'), 0)").first(), c.db.prepare('SELECT id, name, since FROM admins ORDER BY since').all()]);
    return J({ st: 'ok', now: c.now, own: ownMail(c), people: p.results.map((x) => Object.assign(x, { free: freeOf(c, x, x.mail) ? 1 : 0 })), devices: d.results.map((x) => Object.assign(x, { num: numOf(x.id) })), log: l.results.map((x) => { delete x.ip; return x; }), policy: pol, admin: a.name, me: a.id, pin: !!pinRow, admins: adm.results, push: { key: (await vapid(c)).pub, mine: (await c.db.prepare('SELECT since, ok, bad, url FROM push WHERE adm = ?').bind(a.id).first()) || null }, mail: { set: !!(c.env.MAIL || c.env.MAIL_URL), ok: mo.t || 0, bad: me.t || 0, since: me.f || 0 } });
  }
  if (op === 'allow') {
    const d = await dev(b.did);
    if (!d || ['wait', 'code', 'dup', 'no', 'off'].indexOf(d.st) < 0) return J({ st: 'bad' }, 400);
    const again = d.st === 'dup' && d.wrap;
    if (!again && !(b.eph && b.iv && b.wrap && String(b.wrap).length < 400 && (await point(b.eph, 'ECDH')))) return J({ st: 'bad' }, 400);
    /* r46: note 'hifog' = known for MSC HiFog only: a new person allowed on hifog gets it, an allow on another edition clears it */
    const list = [c.db.prepare("INSERT INTO people (mail, name, st, since, note) VALUES (?, ?, 'ok', ?, ?) ON CONFLICT (mail) DO UPDATE SET st = 'ok', name = CASE WHEN people.name = '' THEN excluded.name ELSE people.name END" +
      (d.ed === 'hifog' ? '' : ", note = CASE WHEN people.note = 'hifog' THEN '' ELSE people.note END")).bind(d.mail, d.name, c.now, d.ed === 'hifog' ? 'hifog' : ''),
      log(c, again ? 'allow-again' : 'allow', { ed: d.ed, did: d.id, mail: d.mail, info: d.name + ' / ' + numOf(d.id) })];
    const pol = await policy(c.db);
    const who = await c.db.prepare('SELECT free FROM people WHERE mail = ?').bind(d.mail).first();
    if (pol.one && !freeOf(c, who, d.mail)) {
      const other = await c.db.prepare("SELECT id, ua FROM devices WHERE mail = ? AND ed = ? AND kind = ? AND id <> ? AND st IN ('ok', 'dup')").bind(d.mail, d.ed, d.kind, d.id).all();
      for (const o of other.results.slice(0, 10)) list.push(c.db.prepare("UPDATE devices SET st = 'off', tk = NULL, wrap = NULL WHERE id = ?").bind(o.id), log(c, 'off', { ed: d.ed, did: o.id, mail: d.mail, info: 'a new device was allowed, before: ' + o.ua }));
    }
    list.push(again ? c.db.prepare("UPDATE devices SET st = 'ok', reset = 1 WHERE id = ?").bind(d.id)
      : c.db.prepare("UPDATE devices SET st = 'ok', reset = 1, code = NULL, allowed = ?, eph = ?, iv = ?, wrap = ? WHERE id = ?").bind(c.now, b.eph, b.iv, b.wrap, d.id));
    return done(list);
  }
  if (op === 'deny' || op === 'off') {
    const d = await dev(b.did);
    if (!d) return J({ st: 'bad' }, 400);
    return done([c.db.prepare("UPDATE devices SET st = ?, tk = NULL, wrap = NULL WHERE id = ?").bind(op === 'deny' ? 'no' : 'off', d.id), log(c, op, { ed: d.ed, did: d.id, mail: d.mail, info: d.name })]);
  }
  if (op === 'free') {
    const m = mailOf(b.mail);
    if (!m || m === ownMail(c)) return J({ st: 'bad' }, 400);
    return done([c.db.prepare('UPDATE people SET free = ? WHERE mail = ?').bind(b.on ? 1 : 0, m), log(c, 'free', { mail: m, info: b.on ? 'any number of devices' : 'one mobile and one computer' })]);
  }
  if (op === 'block' || op === 'unblock' || op === 'expect') {
    const m = mailOf(b.mail);
    if (!m) return J({ st: 'bad' }, 400);
    const st = op === 'block' ? 'blocked' : op === 'unblock' ? 'ok' : 'expect';
    const hf = op === 'expect' && b.ed === 'hifog' ? 'hifog' : '';             // r46: expected only for MSC HiFog
    const list = [c.db.prepare('INSERT INTO people (mail, name, st, since, note) VALUES (?, ?, ?, ?, ?) ON CONFLICT (mail) DO UPDATE SET st = ' + (op === 'expect' ? "CASE WHEN people.st = 'ok' THEN 'ok' ELSE excluded.st END, note = CASE WHEN people.st = 'ok' THEN people.note ELSE excluded.note END" : 'excluded.st'))
      .bind(m, clean(b.name, 60), st, c.now, hf), log(c, op, { mail: m, info: clean(b.name, 60) + (hf ? ' (MSC HiFog only)' : '') })];
    if (op === 'block') list.push(c.db.prepare("UPDATE devices SET st = 'off', tk = NULL, wrap = NULL WHERE mail = ? AND st <> 'no'").bind(m));
    return done(list);
  }
  if (op === 'push') {
    if (!b.url) return done([c.db.prepare('DELETE FROM push WHERE adm = ?').bind(a.id)]);
    let h = '';
    try { const x = new URL(String(b.url)); h = x.protocol === 'https:' || c.env.PUSH ? x.hostname : ''; } catch (e) { h = ''; }
    if (!(PUSHHOST.test(h) || (c.env.PUSH && h === '127.0.0.1')) || String(b.url).length > 1000 || !(await point(b.p256, 'ECDH')) || !/^[A-Za-z0-9_-]{22}$/.test(b.auth || '')) return J({ st: 'bad' }, 400);
    return done([c.db.prepare('INSERT OR REPLACE INTO push (adm, url, p256, auth, since, ok, bad) VALUES (?, ?, ?, ?, ?, 0, 0)').bind(a.id, String(b.url), b.p256, b.auth, c.now)]);
  }
  if (op === 'pushtest') return J(Object.assign({ st: 'ok' }, await push(c, { kind: 'test', title: 'MSC Access', body: 'Notifications work on this device.', tag: 'test' }, a.id)));
  if (op === 'mailtest') return J({ st: 'ok', sent: c.env.ADMIN_MAIL ? await send(c, { kind: 'admin', to: c.env.ADMIN_MAIL, subject: 'Access: test of the e-mails', text: 'The e-mails of the access page work.\n' + c.origin + '/access/' }) : false });
  if (op === 'invite') {
    if (!/^[0-9a-f]{32}$/.test(b.id || '')) return J({ st: 'bad' }, 400);
    if (b.wrap && !(String(b.iv || '').length < 40 && b.iv && String(b.wrap).length < 1200)) return J({ st: 'bad' }, 400);
    await c.db.batch([c.db.prepare('DELETE FROM invites'), c.db.prepare("INSERT INTO invites (id, adm, made, st, iv, wrap) VALUES (?, ?, ?, 'new', ?, ?)").bind(b.id, a.id, c.now, b.wrap ? String(b.iv) : null, b.wrap ? String(b.wrap) : null), log(c, 'admin-invite', { info: 'made on ' + a.name })]);
    return J({ st: 'ok', till: c.now + INVITE, now: c.now });
  }
  if (op === 'invited') return J(live && inv.adm === a.id ? { st: 'ok', state: inv.st, name: inv.name, ua: inv.ua, land: inv.land, pubs: inv.pubs, pube: inv.pube, mac: inv.mac } : { st: 'ok', state: 'gone' });
  if (op === 'uninvite') {
    if (!inv || inv.adm !== a.id) return J({ st: 'ok' });
    return done([c.db.prepare('DELETE FROM invites WHERE id = ?').bind(inv.id)].concat(inv.st === 'ask' ? [log(c, 'admin-refused', { info: 'on ' + a.name + ': ' + inv.name + ', ' + inv.ua })] : []));
  }
  if (op === 'add') {                                                          // the key that the panel has checked, not just any that is here now
    if (!live || inv.st !== 'ask' || inv.wrap || inv.adm !== a.id || !same(b.pubs, inv.pubs) || !same(b.pube, inv.pube)) return J({ st: 'bad' }, 400);
    if (!(b.eph && b.iv && b.wrap && String(b.iv).length < 40 && String(b.wrap).length < 1200 && (await point(b.eph, 'ECDH')))) return J({ st: 'bad' }, 400);
    await c.db.batch([c.db.prepare('INSERT OR REPLACE INTO admins (id, name, pubs, since) VALUES (?, ?, ?, ?)').bind((await sha(inv.pubs)).slice(0, 24), inv.name, inv.pubs, c.now),
      c.db.prepare("UPDATE invites SET st = 'ok', eph = ?, iv = ?, wrap = ? WHERE id = ?").bind(b.eph, b.iv, b.wrap, inv.id), log(c, 'admin-new', { info: inv.name + ' (' + inv.ua + '), added on ' + a.name })]);
    c.waitUntil(push(c, { kind: 'admin', title: 'A browser was added to the owner panel', body: inv.name + ', added on ' + a.name + '. Not you? Remove it in Settings.', tag: 'admin' }));
    if (c.env.ADMIN_MAIL && mailSet(c)) await send(c, { kind: 'admin', to: c.env.ADMIN_MAIL, subject: 'Access: a browser was added to the owner panel', text: `${inv.name} (${inv.ua}, ${inv.land}), added on ${a.name}.\nIf it was not you: remove it in Settings, ${c.origin}/access/` });
    return J({ st: 'ok' });
  }
  if (op === 'drop') {
    const x = await c.db.prepare('SELECT * FROM admins WHERE id = ?').bind(String(b.aid || '')).first();
    if (!x || x.id === a.id) return J({ st: 'bad' }, 400);
    return done([c.db.prepare('DELETE FROM admins WHERE id = ?').bind(x.id), c.db.prepare('DELETE FROM invites WHERE adm = ?').bind(x.id), c.db.prepare('DELETE FROM push WHERE adm = ?').bind(x.id), log(c, 'admin-off', { info: x.name + ', removed on ' + a.name })]);
  }
  if (op === 'policy') {
    const old = await policy(c.db);
    const p = { domains: domainsOf((Array.isArray(b.domains) ? b.domains : []).join(' ')), lease: Math.max(1, Math.min(365, Math.round(+b.lease || 30))), one: b.one !== false,
      eddom: b.eddom && typeof b.eddom === 'object' ? eddomOf(b.eddom) : eddomOf(old.eddom) };   // a panel of before r46 sends no eddom: kept
    const ex = Object.keys(p.eddom).map((e) => '; only ' + TITLE[e] + ': ' + p.eddom[e].join(' ')).join('');
    return done([c.db.prepare("INSERT OR REPLACE INTO policy (k, v) VALUES ('main', ?)").bind(JSON.stringify(p)), log(c, 'policy', { info: p.domains.join(' ') + ex + ', ' + p.lease + ' d, ' + (p.one ? 'one mobile and one computer' : 'several devices') })]);
  }
  /* r44: the whole log, page by page back to the very first entry (nothing is ever deleted); who: others, mine, system, all */
  if (op === 'log') {
    const own = await ownSet(c), q = own.map(() => '?').join(', ') || "''", who = ['others', 'mine', 'system'].indexOf(b.who) >= 0 ? b.who : 'all';
    const cond = who === 'mine' ? `mail IN (${q})` : who === 'system' ? "(mail IS NULL OR mail = '')" : who === 'others' ? `mail <> '' AND mail NOT IN (${q})` : '1 = 1';
    const args = who === 'mine' || who === 'others' ? own : [], n = Math.max(20, Math.min(500, Math.round(+b.n || 500))), mail = String(b.mail || '');
    const [r, k] = await Promise.all([
      c.db.prepare(`SELECT * FROM log WHERE ${cond} AND (? = '' OR mail = ?) AND id < ? ORDER BY id DESC LIMIT ?`).bind(...args, mail, mail, +b.before || 1e15, n).all(),
      c.db.prepare(`SELECT COUNT(*) AS a, SUM(CASE WHEN mail IN (${q}) THEN 1 ELSE 0 END) AS mine, SUM(CASE WHEN mail IS NULL OR mail = '' THEN 1 ELSE 0 END) AS sys, MIN(at) AS since FROM log WHERE (? = '' OR mail = ?)`).bind(...own, mail, mail).first()]);
    const a = +k.a || 0, mine = +k.mine || 0, sys = +k.sys || 0;
    return J({ st: 'ok', log: r.results.map((x) => { delete x.ip; return x; }), more: r.results.length >= n, own, n: { all: a, mine, system: sys, others: a - mine - sys }, since: k.since || 0 });
  }
  /* r44: Usage, Stats, Person on the panel: every open and every data download of the other people, since the first entry */
  if (op === 'usage') {
    const own = await ownSet(c), q = own.map(() => '?').join(', ') || "''";
    const [r, k] = await Promise.all([
      c.db.prepare(`SELECT id, at, ed, did, mail, ev, info FROM log WHERE ev IN ('open', 'open-off', 'data') AND mail <> '' AND mail NOT IN (${q}) ORDER BY id LIMIT 200000`).bind(...own).all(),
      c.db.prepare('SELECT COUNT(*) AS n, MIN(at) AS since FROM log').first()]);
    return J({ st: 'ok', now: c.now, own, log: { n: +k.n || 0, since: k.since || 0 }, rows: r.results.map((x) => [x.id, x.at, x.ed, x.did, String(x.mail || '').toLowerCase(), x.ev, x.info || '']) });
  }
  return nothing();
}

export async function onRequest(context) {
  const { request, env, params } = context, path = [].concat(params.path || []).map(String);
  if (!env.DB || !env.DATA || path.length < 2) return nothing();
  const u = new URL(request.url);
  const c = { request, env, db: env.DB, ed: path[0], now: Date.now(), origin: u.origin, land: clean((request.cf && request.cf.country) || request.headers.get('CF-IPCountry') || '', 4), waitUntil: (p) => context.waitUntil(p) };
  /* the network address itself is not kept: only its keyed fingerprint of this day, for the limits */
  c.ip = (await sha((env.ADMIN_BOOT || 'x') + '|' + Math.floor(c.now / (24 * HOUR)) + '|' + (request.headers.get('CF-Connecting-IP') || ''))).slice(0, 16);
  DEF = { domains: domainsOf(env.GATE_DOMAINS), lease: 30, one: true, eddom: {} };
  await schema(env.DB);
  if (c.ed !== 'admin' && !TITLE[c.ed]) return nothing();
  if (c.ed !== 'admin' && path[1] === 'data') return data(c, path.slice(2));
  if (request.method !== 'POST' || path.length !== 2) return nothing();
  const org = request.headers.get('Origin');
  if (org && org !== u.origin) return nothing();
  if (+(request.headers.get('Content-Length') || 0) > 65536) return J({ st: 'bad' }, 413);
  const raw = await request.text();
  if (raw.length > 65536) return J({ st: 'bad' }, 413);
  if (c.ed === 'admin') { c.ed = ''; return admin(c, path[1], raw); }
  let b;
  try { b = JSON.parse(raw); } catch (e) { return J({ st: 'bad' }, 400); }
  if (!b || typeof b !== 'object') return J({ st: 'bad' }, 400);
  if (path[1] === 'start') return start(c, b);
  if (['code', 'again', 'nomail', 'state'].indexOf(path[1]) < 0) return nothing();
  if (!/^[0-9a-f]{24}$/.test(b.did || '')) return J({ st: 'bad' }, 400);
  const d = await env.DB.prepare('SELECT * FROM devices WHERE id = ?').bind(b.did).first();
  if (!d || d.ed !== c.ed) return J({ st: 'unknown' });
  const what = path[1] === 'state' ? 'state|' + d.id + '|' + b.n + '|' + (await sha(String(b.log || ''))) : path[1] + '|' + d.id + '|' + (b.code || '');
  if (!(await signed(d.pubs, what, b.sig))) return J({ st: 'bad' }, 403);
  if (path[1] === 'state') return state(c, b, d);
  if (d.st !== 'code') return J({ st: d.st === 'wait' ? 'wait' : d.st === 'ok' ? 'wait' : 'off' });
  if (path[1] === 'nomail') { await waiting(c, d, 0); return J({ st: 'wait' }); }
  if (path[1] === 'again') return J({ st: (await slow(c, d.mail)) ? 'slow' : (await newCode(c, d)) ? 'code' : 'mail' });
  if (c.now - (d.codeat || 0) > CODE_LIFE || d.tries >= 5) return J({ st: 'late' });
  await env.DB.prepare('UPDATE devices SET tries = tries + 1 WHERE id = ?').bind(d.id).run();
  if (!same(await sha(d.id + '|' + String(b.code || '')), d.code)) { await log(c, 'badcode', { did: d.id, mail: d.mail }).run(); return J({ st: 'code', left: 4 - d.tries }); }
  await waiting(c, d, 1);
  return J({ st: 'wait' });
}
