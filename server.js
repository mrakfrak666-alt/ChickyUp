'use strict';
/* fanUP server — без внешних зависимостей. Node.js 22.5+ (встроенные node:sqlite, http, crypto, fetch). */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const store = require('./store');

/* ---------- настройки (.env или переменные окружения) ---------- */
try {
  fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/).forEach(l => {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(l);
    if (m && !l.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  });
} catch (e) { /* .env необязателен */ }

const PORT = +process.env.PORT || 3000;
const BOT_TOKEN = process.env.BOT_TOKEN || '';
const ADMIN_IDS = (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
const ADMIN_KEY = process.env.ADMIN_KEY || '';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const DEV = !BOT_TOKEN; /* без токена бота сервер в тестовом режиме */
if (DEV && (process.env.RENDER || process.env.NODE_ENV === 'production') && process.env.ALLOW_DEV !== '1') { console.error('BOT_TOKEN не задан. На хостинге сервер не запускается в тестовом режиме (любой смог бы зайти как админ). Задай BOT_TOKEN в переменных окружения.'); process.exit(1); }
const MAX_STATE = 300 * 1024;
const AUTH_MAX_AGE = 3 * 24 * 3600;

const FLUSH_MS = +process.env.FLUSH_MS || (process.env.TURSO_URL ? 20000 : 5000);
const now = () => Date.now();
let B; /* хранилище, открывается в main() */
const cache = new Map();
const rowToP = r => ({ id: r.id, name: r.name, username: r.username, state: r.state ? JSON.parse(r.state) : null, banned: !!r.banned, created: r.created, updated: r.updated, last_seen: r.last_seen, saves: r.saves, arev: r.arev, ver: 0, flushed: 0, pend: 0, seenSaved: r.last_seen });
async function loadPlayer(id) {
  let p = cache.get(id); if (p) return p;
  const r = (await B.batch([['SELECT * FROM players WHERE id=?', [id]]]))[0].rows[0];
  if (!r) return null;
  p = cache.get(id) || rowToP(r); cache.set(id, p);
  if (cache.size > 3000) for (const [k, v] of cache) { if (cache.size <= 2000) break; if (v.ver === v.flushed && k !== id) cache.delete(k); }
  return p;
}
async function ensurePlayer(u) {
  let p = await loadPlayer(u.id), t = now();
  if (!p) {
    await B.batch([['INSERT OR IGNORE INTO players(id,name,username,state,created,updated,last_seen) VALUES(?,?,?,?,?,?,?)', [u.id, u.name, u.username, null, t, t, t]]]);
    p = await loadPlayer(u.id);
  }
  p.last_seen = t; if (u.name) p.name = u.name; if (u.username !== undefined) p.username = u.username;
  if (t - p.seenSaved > 5 * 60e3) p.ver++; /* «был в сети» записываем не чаще раза в 5 минут */
  return p;
}
let flushing = null;
async function flush() {
  if (flushing) return flushing;
  flushing = (async () => {
    try {
      const dirty = [...cache.values()].filter(p => p.ver !== p.flushed);
      if (!dirty.length) return;
      const list = dirty.map(p => ['UPDATE players SET state=?, name=?, username=?, banned=?, updated=?, last_seen=?, saves=saves+?, arev=? WHERE id=?', [p.state ? JSON.stringify(p.state) : null, p.name, p.username, p.banned ? 1 : 0, p.updated, p.last_seen, p.pend, p.arev, p.id]]);
      const snap = dirty.map(p => [p.ver, p.pend]);
      await B.batch(list);
      dirty.forEach((p, i) => { p.flushed = snap[i][0]; p.pend -= snap[i][1]; p.seenSaved = p.last_seen; });
    } catch (e) { console.error('flush error:', e.message); }
  })();
  try { await flushing; } finally { flushing = null; }
}
const audit = (admin, action, target, details) => B.batch([['INSERT INTO audit(ts,admin,action,target,details) VALUES(?,?,?,?,?)', [now(), String(admin), action, String(target || ''), details ? JSON.stringify(details).slice(0, 2000) : '']]]).catch(e => console.error('audit', e.message));

/* ---------- проверка входа через Telegram ---------- */
function checkInitData(raw) {
  if (!BOT_TOKEN || !raw) return null;
  const p = new URLSearchParams(raw), hash = p.get('hash');
  if (!hash) return null;
  p.delete('hash');
  const dcs = [...p.entries()].map(([k, v]) => k + '=' + v).sort().join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const calc = crypto.createHmac('sha256', secret).update(dcs).digest('hex');
  const a = Buffer.from(calc), b = Buffer.from(hash);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const ad = +p.get('auth_date');
  if (!ad || Date.now() / 1000 - ad > AUTH_MAX_AGE) return null;
  try { const u = JSON.parse(p.get('user')); if (!u || !u.id) return null; return { id: String(u.id), name: [u.first_name, u.last_name].filter(Boolean).join(' '), username: u.username || '' }; } catch (e) { return null; }
}
function safeEq(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }
function authUser(req) {
  const init = req.headers['x-init-data'];
  if (init) { const u = checkInitData(init); if (u) return u; }
  if (DEV) { const id = String(req.headers['x-dev-user'] || '').replace(/[^\w-]/g, '').slice(0, 32); if (id) return { id, name: 'Dev ' + id, username: '' }; }
  return null;
}
function authAdmin(req) {
  const key = req.headers['x-admin-key'];
  if (ADMIN_KEY && key && safeEq(key, ADMIN_KEY)) return { id: 'key' };
  const u = authUser(req);
  if (u && (ADMIN_IDS.includes(u.id))) return u;
  if (DEV && u && !ADMIN_IDS.length && !ADMIN_KEY) return u; /* тестовый режим: админ — любой, чтобы можно было пощупать */
  return null;
}

/* ---------- утилиты http ---------- */
const hits = new Map();
function limited(ip, limit) {
  const t = Math.floor(Date.now() / 60000), k = ip + ':' + t, n = (hits.get(k) || 0) + 1; hits.set(k, n);
  if (hits.size > 5000) for (const key of hits.keys()) if (!key.endsWith(':' + t)) hits.delete(key);
  return n > limit;
}
function send(res, code, body, type) {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  res.end(data);
}
function readBody(req, max) {
  return new Promise((ok, no) => {
    let n = 0; const ch = [];
    req.on('data', c => { n += c.length; if (n > max) { no(Object.assign(new Error('too big'), { code: 413 })); req.destroy(); } else ch.push(c); });
    req.on('end', () => { try { ok(ch.length ? JSON.parse(Buffer.concat(ch).toString('utf8')) : {}); } catch (e) { no(Object.assign(new Error('bad json'), { code: 400 })); } });
    req.on('error', no);
  });
}
function validState(s) { return s && typeof s === 'object' && !Array.isArray(s) && Number.isFinite(+s.b) && +s.b >= 0 && JSON.stringify(s).length <= MAX_STATE; }

/* ---------- страницы ---------- */
let gameCache = { m: 0, html: '' };
function gameHtml() {
  const f = path.join(__dirname, 'game.html'), m = fs.statSync(f).mtimeMs, c = path.join(__dirname, 'client-sync.js'), m2 = fs.statSync(c).mtimeMs;
  if (gameCache.m !== m + m2) {
    let h = fs.readFileSync(f, 'utf8'); const js = fs.readFileSync(c, 'utf8');
    const inj = '<script src="https://telegram.org/js/telegram-web-app.js"></script><script>' + js + '</script>';
    h = h.includes('<head>') ? h.replace('<head>', '<head>' + inj) : inj + h;
    gameCache = { m: m + m2, html: h };
  }
  return gameCache.html;
}

/* ---------- сервер ---------- */
const publicP = p => ({ id: p.id, name: p.name, username: p.username, banned: p.banned, created: p.created, lastSeen: p.last_seen, saves: p.saves + p.pend, arev: p.arev, state: p.state });
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), p = url.pathname, ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  try {
    if (req.method === 'GET' && (p === '/' || p === '/index.html')) return send(res, 200, gameHtml(), 'text/html; charset=utf-8');
    if (req.method === 'GET' && p === '/admin') return send(res, 200, fs.readFileSync(path.join(__dirname, 'admin.html')), 'text/html; charset=utf-8');
    if (req.method === 'GET' && p === '/health') return send(res, 200, { ok: true, dev: DEV, db: B.name });

    /* ----- игрок ----- */
    if (p === '/api/state' || p === '/api/rev') {
      if (limited(ip, 240)) return send(res, 429, { error: 'rate' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      const pl = await ensurePlayer(u);
      if (pl.banned) return send(res, 403, { banned: true });
      if (p === '/api/rev') return send(res, 200, { arev: pl.arev });
      if (req.method === 'GET') return send(res, 200, { state: pl.state, arev: pl.arev, config: cfgPublic() });
      if (req.method === 'PUT') {
        const b = await readBody(req, MAX_STATE + 1024);
        if (!validState(b.state)) return send(res, 400, { error: 'bad state' });
        if ((+b.arev || 0) < pl.arev) return send(res, 409, { state: pl.state, arev: pl.arev }); /* админ менял сохранение — игроку надо подтянуть его */
        pl.state = b.state; pl.updated = now(); pl.pend++; pl.ver++;
        return send(res, 200, { ok: true });
      }
    }
    if (req.method === 'GET' && p === '/api/config') return send(res, 200, cfgPublic());

    /* ----- админка ----- */
    if (p.startsWith('/admin/api/')) {
      if (limited(ip, 300)) return send(res, 429, { error: 'rate' });
      const a = authAdmin(req); if (!a) return send(res, 401, { error: 'auth' });
      const route = p.slice('/admin/api/'.length);
      if (req.method === 'GET' && route === 'stats') {
        await flush(); const t = now();
        const r = (await B.batch([[`SELECT COUNT(*) n, COALESCE(SUM(banned),0) bn, COALESCE(SUM(CASE WHEN last_seen>? THEN 1 ELSE 0 END),0) d1, COALESCE(SUM(CASE WHEN last_seen>? THEN 1 ELSE 0 END),0) d7, COALESCE(SUM(CASE WHEN created>? THEN 1 ELSE 0 END),0) new1, COALESCE(SUM(CAST(json_extract(state,'$.b') AS REAL)),0) tb FROM players`, [t - 86400e3, t - 7 * 86400e3, t - 86400e3]]]))[0].rows[0];
        return send(res, 200, { players: r.n, banned: r.bn, active24h: r.d1, active7d: r.d7, new24h: r.new1, totalBalance: Math.round(r.tb), dev: DEV, db: B.name });
      }
      if (req.method === 'GET' && route === 'players') {
        await flush();
        const s = (url.searchParams.get('q') || '').trim().toLowerCase(), sort = url.searchParams.get('sort') || 'seen';
        let rows = (await B.batch([[`SELECT id,name,username,banned,created,last_seen,saves,CAST(COALESCE(json_extract(state,'$.b'),0) AS REAL) bal FROM players ORDER BY ${sort === 'balance' ? 'bal' : sort === 'new' ? 'created' : 'last_seen'} DESC LIMIT 2000`, []]]))[0].rows
          .map(r => ({ id: r.id, name: r.name, username: r.username, banned: !!r.banned, created: r.created, lastSeen: r.last_seen, saves: r.saves, balance: r.bal }));
        if (s) rows = rows.filter(r => (r.id + ' ' + (r.name || '') + ' ' + (r.username || '')).toLowerCase().includes(s));
        return send(res, 200, { total: rows.length, players: rows.slice(0, 200) });
      }
      let m;
      if ((m = /^player\/([\w-]+)$/.exec(route))) {
        const pl = await loadPlayer(m[1]); if (!pl) return send(res, 404, { error: 'no player' });
        if (req.method === 'GET') return send(res, 200, publicP(pl));
        if (req.method === 'DELETE') { cache.delete(pl.id); await B.batch([['DELETE FROM players WHERE id=?', [pl.id]]]); audit(a.id, 'delete', pl.id); return send(res, 200, { ok: true }); }
      }
      if (req.method === 'POST' && (m = /^player\/([\w-]+)\/(ban|unban|state|balance)$/.exec(route))) {
        const pl = await loadPlayer(m[1]); if (!pl) return send(res, 404, { error: 'no player' });
        const b = await readBody(req, MAX_STATE + 1024), act = m[2];
        if (act === 'ban' || act === 'unban') { pl.banned = act === 'ban'; pl.ver++; await flush(); audit(a.id, act, pl.id); return send(res, 200, { ok: true }); }
        if (act === 'balance') { /* b — в сотых Gram: 100 = 1 Gram */
          const d = Math.round(+b.gram * 100); if (!Number.isFinite(d)) return send(res, 400, { error: 'bad number' });
          const st = pl.state || { b: 0, tc: 0, tb: 0, cd: {}, bn: 0 }, nb = b.mode === 'set' ? d : (+st.b || 0) + d; if (nb < 0) return send(res, 400, { error: 'balance < 0' });
          st.b = nb; pl.state = st; pl.updated = now(); pl.arev++; pl.ver++; await flush(); audit(a.id, 'balance', pl.id, { mode: b.mode, gram: b.gram, result: nb });
          return send(res, 200, { ok: true, balance: nb });
        }
        if (act === 'state') { if (!validState(b.state)) return send(res, 400, { error: 'bad state' }); pl.state = b.state; pl.updated = now(); pl.arev++; pl.ver++; await flush(); audit(a.id, 'state', pl.id); return send(res, 200, { ok: true }); }
      }
      if (route === 'config') {
        if (req.method === 'GET') return send(res, 200, Object.fromEntries((await B.batch([['SELECT key,value FROM config', []]]))[0].rows.map(r => [r.key, JSON.parse(r.value)])));
        if (req.method === 'POST') { const b = await readBody(req, 64 * 1024); if (!/^[\w.-]{1,64}$/.test(b.key || '')) return send(res, 400, { error: 'bad key' });
          if (b.delete) await B.batch([['DELETE FROM config WHERE key=?', [b.key]]]); else await B.batch([['INSERT INTO config(key,value,updated) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated=excluded.updated', [b.key, JSON.stringify(b.value), now()]]]);
          await loadCfg(); audit(a.id, 'config', b.key, b.delete ? { deleted: true } : { value: b.value }); return send(res, 200, { ok: true }); }
      }
      if (req.method === 'GET' && route === 'audit') return send(res, 200, (await B.batch([['SELECT * FROM audit ORDER BY id DESC LIMIT 100', []]]))[0].rows);
      return send(res, 404, { error: 'not found' });
    }
    send(res, 404, { error: 'not found' });
  } catch (e) {
    const code = e.code === 413 || e.code === 400 ? e.code : 500;
    if (code === 500) console.error(e);
    try { send(res, code, { error: code === 500 ? 'server error' : e.message }); } catch (_) {}
  }
});
/* публичные настройки, которые видит игра (позже тут будут шансы, цены и т.п.): ключи, начинающиеся с pub. */
let cfgPub = {};
async function loadCfg() { try { const o = {}; for (const r of (await B.batch([["SELECT key,value FROM config WHERE key LIKE 'pub.%'", []]]))[0].rows) { try { o[r.key.slice(4)] = JSON.parse(r.value); } catch (e) {} } cfgPub = o; } catch (e) { console.error('config', e.message); } }
const cfgPublic = () => cfgPub;

async function main() {
  B = await store.open({ DATA_DIR, TURSO_URL: process.env.TURSO_URL, TURSO_TOKEN: process.env.TURSO_TOKEN });
  await loadCfg();
  setInterval(flush, FLUSH_MS).unref();
  server.listen(PORT, () => {
    console.log('fanUP server: http://localhost:' + PORT + ' · база: ' + B.name + (DEV ? '  [ТЕСТОВЫЙ РЕЖИМ: BOT_TOKEN не задан]' : ''));
    if (!DEV && !ADMIN_IDS.length && !ADMIN_KEY) console.log('ВНИМАНИЕ: задай ADMIN_IDS или ADMIN_KEY, иначе в админку никто не попадёт');
  });
  const stop = async () => { try { await flush(); } catch (e) {} B.close(); process.exit(0); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
main().catch(e => { console.error('Не удалось запустить:', e); process.exit(1); });
