/* /q/<edition> (Cloudflare Pages Function, 01.01.2027): a journal that the people of a page behind the gate write together. Apart from
   functions/gate, which it does not change; the same D1 "DB", table qlog.

     GET  /q/<ed>?after=<id>   -> {st: ok, max, n, rows: [{id, q, at, who, iv, box}]}      max, n: of the whole journal, for the keeper's checks
     POST /q/<ed> {q, prev, iv, box} -> {st: ok, id, at} | {st: late, rows}                late: somebody was faster, nothing written

   Who: a device with access and a fresh ticket (X-Dev, X-Ticket, as in functions/gate data), or the keeper that makes the copies (X-Robot; only the
   SHA-256 of it is here, KV <ed>:qrobot). box is encrypted by the page (AES-GCM), its key is never on Cloudflare. Nothing is changed or deleted. */
const EDS = ['win95'], PAGE = 500, DAYMAX = 1000, BOTMAX = 5000;
const HDR = { 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Content-Type': 'application/json' };
const J = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: HDR });
const nothing = () => J({ st: 'none' }, 404);
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
let ready = null;
function schema(db) {
  if (!ready) ready = db.batch([db.prepare('CREATE TABLE IF NOT EXISTS qlog (id INTEGER PRIMARY KEY AUTOINCREMENT, ed TEXT, q TEXT, at INTEGER, did TEXT, who TEXT, iv TEXT, box TEXT)'),
    db.prepare('CREATE INDEX IF NOT EXISTS qlog_q ON qlog (ed, q, id)')]).catch((e) => { ready = null; throw e; });
  return ready;
}
async function whoIs(c) {
  const h = c.request.headers, bot = h.get('X-Robot') || '';
  if (bot) { const k = await c.env.DATA.get(c.ed + ':qrobot', { type: 'json' }); return k && k.h && bot.length === 64 && same(await sha(bot), k.h) ? { id: 'keeper', who: 'keeper', bot: true } : null; }
  const did = h.get('X-Dev') || '', tk = h.get('X-Ticket') || '';
  if (!/^[0-9a-f]{24}$/.test(did) || tk.length !== 48) return null;
  const d = await c.db.prepare('SELECT d.id, d.ed, d.name, d.st, d.tk, d.tkx, p.st AS pst FROM devices d LEFT JOIN people p ON p.mail = d.mail WHERE d.id = ?').bind(did).first();
  return d && d.ed === c.ed && d.st === 'ok' && d.pst === 'ok' && same(d.tk, tk) && d.tkx >= c.now ? { id: d.id, who: String(d.name || '').slice(0, 60) } : null;
}
const COLS = 'SELECT id, q, at, who, iv, box FROM qlog WHERE ed = ?';
export async function onRequest({ request, env, params }) {
  const path = [].concat(params.path || []).map(String), c = { request, env, db: env.DB, ed: path[0], now: Date.now() }, u = new URL(request.url);
  if (!env.DB || !env.DATA || path.length !== 1 || EDS.indexOf(c.ed) < 0) return nothing();
  if (request.method !== 'GET' && request.method !== 'POST') return nothing();
  const org = request.headers.get('Origin');
  if (org && org !== u.origin) return nothing();
  const me = await whoIs(c);
  if (!me) return J({ st: 'ticket' }, 401);
  await schema(c.db);
  if (request.method === 'GET') {
    const after = Math.max(0, Math.floor(+u.searchParams.get('after') || 0));
    const [r, k] = await Promise.all([c.db.prepare(COLS + ' AND id > ? ORDER BY id LIMIT ?').bind(c.ed, after, PAGE).all(), c.db.prepare('SELECT COUNT(*) AS n, MAX(id) AS m FROM qlog WHERE ed = ?').bind(c.ed).first()]);
    return J({ st: 'ok', now: c.now, max: +k.m || 0, n: +k.n || 0, rows: r.results });
  }
  const lim = me.bot ? 900000 : 24000;
  if (+(request.headers.get('Content-Length') || 0) > lim) return J({ st: 'big' }, 413);
  const raw = await request.text();
  let b;
  try { b = JSON.parse(raw); } catch (e) { b = null; }
  if (raw.length > lim) return J({ st: 'big' }, 413);
  if (!b || typeof b !== 'object' || !(/^\d{4}-\d{3}$/.test(b.q || '') || (me.bot && b.q === 'reg')) || !/^[A-Za-z0-9_-]{16}$/.test(b.iv || '') || !/^[A-Za-z0-9_-]{24,}$/.test(b.box || '') || !(Number.isInteger(b.prev) && b.prev >= 0)) return J({ st: 'bad' }, 400);
  if ((await c.db.prepare('SELECT COUNT(*) AS n FROM qlog WHERE did = ? AND at > ?').bind(me.id, c.now - 86400000).first()).n >= (me.bot ? BOTMAX : DAYMAX)) return J({ st: 'slow' }, 429);
  const r = await c.db.prepare('INSERT INTO qlog (ed, q, at, did, who, iv, box) SELECT ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COALESCE(MAX(id), 0) FROM qlog WHERE ed = ? AND q = ?) = ?')
    .bind(c.ed, b.q, c.now, me.id, me.who, b.iv, b.box, c.ed, b.q, b.prev).run();
  if (!r.meta || !r.meta.changes) return J({ st: 'late', rows: (await c.db.prepare(COLS + ' AND q = ? AND id > ? ORDER BY id LIMIT ?').bind(c.ed, b.q, b.prev, PAGE).all()).results }, 409);
  const x = await c.db.prepare('SELECT MAX(id) AS id FROM qlog WHERE ed = ? AND q = ? AND did = ?').bind(c.ed, b.q, me.id).first();
  return J({ st: 'ok', id: x.id, at: c.now });
}
