'use strict';
/* fanUP server — без внешних зависимостей. Node.js 22.5+ (встроенные node:sqlite, http, crypto, fetch). */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const store = require('./store');
const game = require('./game');
const rocketLib = require('./rocket');
const roomsLib = require('./rooms');
const testmode = require('./testmode');
const BATTLES = require('./battles').make();
let ROCKET = null, ROOMS = null;
const settling = new Map();
async function settleRoom(g, n) { /* выплаты раунда: сервер сам начисляет победителям сразу после закрытия ставок */
  const k = g + n; if (settling.has(k)) return settling.get(k);
  const pr = (async () => { for (const o of ROOMS.settleList(g, n)) { const pl = await loadPlayer(o.pid), f = g === 'jp' ? 'jp' : 'pv'; const st = pl && pl.state; if (!st || !st[f] || st[f].r !== n) continue; game.rec(st, g === 'jp' ? 'jackpot' : 'pvp', o.amt, o.win); if (o.win > 0) { st.b += o.win; st.h = [(g === 'jp' ? '🏆 Джекпот' : '❄️🔥 Ice vs Fire') + ' · +' + fmtG(o.win) + ' Gram'].concat(st.h || []).slice(0, 40); } st[f] = null; pl.ver++; pl.updated = now(); } })();
  settling.set(k, pr); setTimeout(() => settling.delete(k), 60000).unref(); return pr;
}

async function startBattle(id) { /* лобби заполнилось: грузим всех игроков и разыгрываем одним шагом */
  const l = BATTLES.get(id); if (!l || !BATTLES.full(l) || l.starting) return;
  l.starting = true;
  try {
    const list = [];
    for (const s of l.seats) if (s.pid) list.push(await loadPlayer(s.pid));
    const states = new Map(list.filter(p => p && !p.banned && p.state).map(p => [p.id, p.state]));
    if (BATTLES.get(id) !== l) return;
    if (game.battlePlay(BATTLES, l, states, Date.now())) for (const p of list) if (p) { p.updated = now(); p.pend++; p.ver++; }
  } finally { l.starting = false; }
}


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
const rowToP = r => ({ id: r.id, name: r.name, username: r.username, photo: r.photo || '', state: r.state ? JSON.parse(r.state) : null, banned: !!r.banned, created: r.created, updated: r.updated, last_seen: r.last_seen, saves: r.saves, arev: r.arev, ver: 0, flushed: 0, pend: 0, seenSaved: r.last_seen });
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
    const sp = /^r(\d{1,20})$/.exec(u.startParam || ''); /* открыл игру по ссылке друга */
    if (sp) { try { await REF.bind(u.id, sp[1], 'start'); } catch (e) { console.error('ref', e.message); } }
    await B.batch([['INSERT OR IGNORE INTO players(id,name,username,state,created,updated,last_seen) VALUES(?,?,?,?,?,?,?)', [u.id, u.name, u.username, null, t, t, t]]]);
    p = await loadPlayer(u.id);
  }
  p.last_seen = t; if (u.name) p.name = u.name; if (u.username !== undefined) p.username = u.username;
  if (u.photo !== undefined && u.photo !== p.photo) { p.photo = u.photo; p.ver++; }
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
      const list = dirty.map(p => ['UPDATE players SET state=?, name=?, username=?, banned=?, updated=?, last_seen=?, saves=saves+?, arev=?, photo=? WHERE id=?', [p.state ? JSON.stringify(p.state) : null, p.name, p.username, p.banned ? 1 : 0, p.updated, p.last_seen, p.pend, p.arev, p.photo || '', p.id]]);
      const snap = dirty.map(p => [p.ver, p.pend]);
      await B.batch(list);
      dirty.forEach((p, i) => { p.flushed = snap[i][0]; p.pend -= snap[i][1]; p.seenSaved = p.last_seen; });
    } catch (e) { console.error('flush error:', e.message); }
  })();
  try { await flushing; } finally { flushing = null; }
}
const audit = (admin, action, target, details) => B.batch([['INSERT INTO audit(ts,admin,action,target,details) VALUES(?,?,?,?,?)', [now(), String(admin), action, String(target || ''), details ? JSON.stringify(details).slice(0, 2000) : '']]]).catch(e => console.error('audit', e.message));

/* ---------- проверка входа через Telegram ---------- */
/* фото профиля: принимаем только адреса самого Telegram */
const tgPhoto = v => /^https:\/\/([a-z0-9-]+\.)*(t\.me|telegram\.org|telesco\.pe|telegram-cdn\.org)\/[^\s"'<>\\]*$/i.test(String(v || '')) ? String(v) : '';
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
  try { const u = JSON.parse(p.get('user')); if (!u || !u.id) return null; return { id: String(u.id), name: [u.first_name, u.last_name].filter(Boolean).join(' '), username: u.username || '', photo: tgPhoto(u.photo_url), premium: !!u.is_premium, startParam: String(p.get('start_param') || '').slice(0, 64) }; } catch (e) { return null; }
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
  const c3 = path.join(__dirname, 'chick.js'), m3 = fs.statSync(c3).mtimeMs;
  if (gameCache.m !== m + m2 + m3) {
    let h = fs.readFileSync(f, 'utf8'); const js = fs.readFileSync(c, 'utf8');
    const inj = '<script src="https://telegram.org/js/telegram-web-app.js"></script><script>' + js + '</script>';
    h = h.includes('<head>') ? h.replace('<head>', () => '<head>' + inj) : inj + h;
    const ck = '<script>' + fs.readFileSync(c3, 'utf8') + '</script>', at = h.lastIndexOf('</body>');
    h = at >= 0 ? h.slice(0, at) + ck + h.slice(at) : h + ck;
    gameCache = { m: m + m2 + m3, html: h };
  }
  return gameCache.html;
}


/* ---------- пополнение TON ---------- */
/* Игрок переводит TON на DEPOSIT_ADDRESS с комментарием CUP-<его id>. Сервер сам смотрит блокчейн (toncenter),
   каждый платёж (по хэшу транзакции) засчитывается один раз. Курс: GRAM_PER_TON Gram за 1 TON. Вывода нет. */
const DEP_ADDR = process.env.DEPOSIT_ADDRESS || 'UQCVjp4fU13Ye42mm9CVJTJUfb1bp7H-tVEPF_Q6i6i2lyW1';
const GRAM_PER_TON = +process.env.GRAM_PER_TON || 1;
const MIN_TON = +process.env.MIN_DEPOSIT_TON || 0.1;
const TONCENTER = (process.env.TONCENTER_URL || 'https://toncenter.com').replace(/\/+$/, '');
const TONCENTER_KEY = process.env.TONCENTER_KEY || '';
function rawAddr(a) {
  a = String(a || '').trim();
  if (/^-?\d+:[0-9a-fA-F]{64}$/.test(a)) return a.toLowerCase();
  const b = Buffer.from(a.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  if (b.length !== 36) throw new Error('bad address');
  return (b[1] === 0xff ? -1 : b[1]) + ':' + b.subarray(2, 34).toString('hex');
}
const DEP_RAW = rawAddr(DEP_ADDR);
const fmtG = c => (c / 100).toFixed(2).replace('.', ',');
const wagerErr = st => 'Сначала отыграй пополнение: осталось поставить ' + fmtG(st.wg) + ' Gram';
function commentOf(m) {
  const mc = m.message_content || {}, d = mc.decoded;
  if (d && typeof d === 'object') { if (typeof d.comment === 'string') return d.comment; if (typeof d.text === 'string') return d.text; }
  if (mc.body) { try { const x = /\x00\x00\x00\x00(CUP-[\w-]{1,32})/.exec(Buffer.from(mc.body, 'base64').toString('latin1')); if (x) return x[1]; } catch (e) {} }
  return '';
}
async function creditPlayer(pl, coins, label, dep, wager) { /* dep — это пополнение, wager — бонус: и то, и другое нужно отыграть перед выводом */
  const st = game.normalize(pl.state || game.defaultState());
  st.b = (+st.b || 0) + coins;
  if (dep || wager) st.wg = (+st.wg || 0) + coins;
  if (dep) { try { PROMO.depBonus(pl, st, coins); } catch (e) { console.error('dep bonus', e.message); } }
  st.h = [((label || '💎 Пополнение') + ' · +' + fmtG(coins) + ' Gram')].concat(Array.isArray(st.h) ? st.h : []).slice(0, 40);
  pl.state = st; pl.updated = now(); pl.arev++; pl.ver++;
  await flush();
  if (dep) { BOT.notifyDeposit(pl.id, coins); REF.onDeposit(pl.id, coins).catch(e => console.error('ref income', e.message)); }
}

/* ---------- вывод: заявки, которые владелец оплачивает сам (ключей кошелька на сервере нет) ---------- */
const WD_MIN = +process.env.WD_MIN || 100; /* 1 Gram */
function crc16(b) { let c = 0; for (const x of b) { c ^= x << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c; }
function validAddr(a) {
  if (/^0:[0-9a-fA-F]{64}$/.test(a)) return true;
  if (!/^[A-Za-z0-9_-]{48}$/.test(a)) return false;
  const b = Buffer.from(a.replace(/-/g, '+').replace(/_/g, '/'), 'base64'); if (b.length !== 36) return false;
  if (b[0] !== 0x11 && b[0] !== 0x51) return false; /* основная сеть (не тестовая) */
  if (b[1] !== 0 && b[1] !== 0xff) return false;
  return crc16(b.subarray(0, 34)) === ((b[34] << 8) | b[35]);
}
async function tgNotify(text, html) { if (!BOT_TOKEN) return; for (const id of ADMIN_IDS) { try { await fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/sendMessage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(html ? { chat_id: id, text, parse_mode: 'HTML', disable_web_page_preview: true } : { chat_id: id, text }), signal: AbortSignal.timeout(8000) }); } catch (e) { /* не вышло — заявка всё равно видна в админке */ } } }
async function tgSend(chat, text) { if (!BOT_TOKEN) return false; try { const r = await fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/sendMessage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text }), signal: AbortSignal.timeout(8000) }); return r.ok; } catch (e) { return false; } }
const PAY = require('./pay')({ getB: () => B, now, BOT_TOKEN, GRAM_PER_TON, creditPlayer, loadPlayer, ensurePlayer, audit, fmtG, send, authUser, limited, readBody, testmode, tgNotify, onBot: u => BOT.update(u) });
const SUP = require('./support')({ getB: () => B, now });
const BOT = require('./bot')({ SUP, BOT_TOKEN, PAY, ADMIN_IDS, GRAM_PER_TON, MIN_TON, DEP_ADDR, WD_MIN, fmtG, ensurePlayer, loadPlayer, testmode, refStart: (a, b) => REF.bind(a, b, 'start') });
const REF = require('./referrals')({ ckOf: async id => { const x = await loadPlayer(id); return (x && x.state && x.state.ck) || 0; }, getB: () => B, BOT_TOKEN, fmtG, creditPlayer: (...a) => creditPlayer(...a), audit: (...a) => audit(...a), send, authUser, limited, ensurePlayer, testmode, game, picOf: id => picOf(id) });
const PROMO = require('./promo')({ getB: () => B, game, audit: (...a) => audit(...a), send, authUser, limited, ensurePlayer, testmode, flush: () => flush(), picOf: id => picOf(id), link: id => REF.link(id), say: (...a) => REF.say(...a) });
const AVA = require('./avatars')({ BOT_TOKEN, TG_API: process.env.TG_API_URL, fallback: id => (cache.get(id) || {}).photo || '' });
const picOf = (id, saved) => AVA.url(id) || saved || (cache.get(id) || {}).photo || '';
/* курсы для показа баланса в другой валюте (только отображение, на ставки не влияет) */
let fx = { rub: 0, t: 0 };
async function rubPerUsd() {
  if (+process.env.USD_RUB > 0) return +process.env.USD_RUB;
  if (fx.rub && now() - fx.t < 3600e3) return fx.rub;
  try {
    const j = await (await fetch('https://www.cbr-xml-daily.ru/daily_json.js', { signal: AbortSignal.timeout(6000) })).json();
    if (j.Valute.USD.Value > 0) fx = { rub: j.Valute.USD.Value, t: now() };
  } catch (e) { console.error('курс рубля:', e.message); }
  return fx.rub || 82.79; /* запасной курс ЦБ на 12.12.2026 */
}
let BC = null; /* рассылка: идёт в фоне */
async function runBroadcast(text, admin) {
  BC = { total: 0, sent: 0, fail: 0, done: false, started: now() }; /* сразу, чтобы админка показала ход и повторное нажатие не запустило вторую */
  /* игроки + все, кто писал боту; заблокированные не получают */
  const ids = (await B.batch([['SELECT id FROM players WHERE banned=0 UNION SELECT id FROM bot_users WHERE id NOT IN (SELECT id FROM players)', []]]))[0].rows.map(r => r.id);
  BC.total = ids.length;
  for (const id of ids) { if (await tgSend(id, text)) BC.sent++; else BC.fail++; await new Promise(r => setTimeout(r, 60)); }
  BC.done = true; audit(admin, 'broadcast', 'all', { sent: BC.sent, fail: BC.fail, text: text.slice(0, 200) });
}
let depSince = 0;
async function handleTx(t) {
  const m = t && t.in_msg;
  if (!m || !m.source || !m.destination || m.bounced || (t.description && t.description.aborted)) return;
  try { if (rawAddr(m.destination) !== DEP_RAW) return; } catch (e) { return; }
  const nano = Number(m.value); if (!Number.isFinite(nano) || nano <= 0) return;
  const ts = (+t.now || 0) * 1000; if (ts < depSince) return;
  const hash = String(t.hash || ''); if (!hash) return;
  const comment = commentOf(m).trim().slice(0, 100), mm = /^CUP-([\w-]{1,32})$/i.exec(comment);
  let pl = null, status = 'unmatched', coins = 0;
  if (mm) { pl = await loadPlayer(mm[1]); if (pl) { coins = Math.floor(nano * GRAM_PER_TON / 1e7); status = nano / 1e9 + 1e-12 >= MIN_TON && coins > 0 ? 'pending' : 'small'; } }
  const ins = (await B.batch([['INSERT OR IGNORE INTO deposits(hash,lt,player,nano,coins,ts,comment,status,created) VALUES(?,?,?,?,?,?,?,?,?)', [hash, String(t.lt || ''), pl ? pl.id : null, nano, coins, ts, comment, status, now()]]]))[0];
  if (ins.changes !== 1 || status !== 'pending') return; /* уже видели этот платёж — второй раз не засчитываем */
  await creditPlayer(pl, coins, undefined, true);
  await B.batch([["UPDATE deposits SET status='credited' WHERE hash=? AND status='pending'", [hash]]]);
  audit('system', 'deposit', pl.id, { hash, ton: nano / 1e9, coins });
}
let depBusy = false;
async function pollDeposits() {
  if (depBusy) return; depBusy = true;
  try {
    const r = await fetch(TONCENTER + '/api/v3/transactions?account=' + encodeURIComponent(DEP_ADDR) + '&limit=40&sort=desc', { headers: TONCENTER_KEY ? { 'X-API-Key': TONCENTER_KEY } : {}, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error('toncenter http ' + r.status);
    const j = await r.json();
    for (const t of (j.transactions || []).slice().reverse()) await handleTx(t); /* от старых к новым */
  } catch (e) { console.error('deposits:', e.message); } finally { depBusy = false; }
}

/* ---------- сервер ---------- */
const publicP = p => ({ id: p.id, name: p.name, username: p.username, banned: p.banned, created: p.created, lastSeen: p.last_seen, saves: p.saves + p.pend, arev: p.arev, state: p.state });
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), p = url.pathname, ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  try {
    if (req.method === 'GET' && (p === '/' || p === '/index.html')) return send(res, 200, gameHtml(), 'text/html; charset=utf-8');
    if (req.method === 'GET' && p === '/welcome.jpg') return send(res, 200, fs.readFileSync(path.join(__dirname, 'welcome.jpg')), 'image/jpeg');
    if (req.method === 'GET' && p === '/admin') return send(res, 200, fs.readFileSync(path.join(__dirname, 'admin.html')), 'text/html; charset=utf-8');
    if (p.startsWith('/pay/') || p.startsWith('/api/pay/')) { if (await PAY.handle(req, res, p, ip, url)) return; }
    if (req.method === 'GET' && p === '/health') return send(res, 200, { ok: true, dev: DEV, db: B.name });

    if (req.method === 'GET' && p.startsWith('/ava/')) { if (limited(ip, 900)) return send(res, 429, { error: 'rate' }); return await AVA.handle(res, p.slice(5)); }

    if (req.method === 'GET' && p === '/api/rates') {
      if (limited(ip, 120)) return send(res, 429, { error: 'rate' });
      const [gram, rub] = await Promise.all([PAY.usdPerGram(), rubPerUsd()]);
      return send(res, 200, { gramUsd: gram, usdRub: rub, starUsd: PAY.STARS_USD });
    }

    if (p.startsWith('/api/ref') || p.startsWith('/api/nick')) { if (await REF.handle(req, res, p, ip)) return; }
    if (p.startsWith('/api/fcase') || p === '/api/bonus') { if (await PROMO.handle(req, res, p, ip, url)) return; }
    /* ----- игрок ----- */
    if (p === '/api/state' || p === '/api/rev') {
      if (limited(ip, 240)) return send(res, 429, { error: 'rate' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      const pl = await ensurePlayer(u);
      if (pl.banned) return send(res, 403, { banned: true });
      if (p === '/api/rev') return send(res, 200, { arev: pl.arev });
      if (!pl.state || !pl.state.srv) { pl.state = game.normalize(pl.state); pl.ver++; } /* баланс и подарки хранит только сервер */
      const test = ADMIN_IDS.includes(u.id) && testmode.get(u.id);
      if (req.method === 'GET' && test) return send(res, 200, { state: game.pub(test), arev: pl.arev, config: cfgPublic() });
      if (req.method === 'GET') { if (game.reconcile(pl.state, { rooms: ROOMS, battles: BATTLES, pid: pl.id, now: Date.now() })) pl.ver++; }
      if (req.method === 'GET') return send(res, 200, { state: game.pub(pl.state), arev: pl.arev, config: cfgPublic() });
      if (req.method === 'PUT') { /* из браузера баланс, подарки и результаты не принимаются вообще — это просто «я жив» */
        await readBody(req, MAX_STATE + 1024);
        pl.updated = now();
        return send(res, 200, { ok: true });
      }
    }
    if (req.method === 'POST' && p === '/api/act') { /* все игровые действия: сервер сам списывает ставку и выбирает результат */
      if (limited(ip, 180)) return send(res, 429, { error: 'rate' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      const pl = await ensurePlayer(u); if (pl.banned) return send(res, 403, { banned: true });
      const body = await readBody(req, 4096); /* сначала читаем запрос, дальше до записи результата нет пауз: два запроса не перемешаются */
      if (ADMIN_IDS.includes(u.id) && testmode.get(u.id)) {
        const t = testmode.act(u.id, body, { rocket: ROCKET, pid: pl.id, name: pl.name, now: Date.now() });
        const st = game.pub(testmode.get(u.id));
        return t.error ? send(res, 400, { error: t.error, state: st }) : send(res, 200, { state: st, res: t.res });
      }
      if (!pl.state || !pl.state.srv) pl.state = game.normalize(pl.state);
      const r = game.act(pl.state, body, { rocket: ROCKET, rooms: ROOMS, battles: BATTLES, pid: pl.id, name: pl.name, now: Date.now() });
      if (r.error) return send(res, 400, { error: r.error, state: game.pub(pl.state) });
      pl.updated = now(); pl.pend++; pl.ver++;
      if (r.res && r.res.start) await startBattle(r.res.start).catch(e => console.error('battle', e.message));
      return send(res, 200, { state: game.pub(pl.state), res: r.res });
    }
    if (req.method === 'GET' && p === '/api/top') { /* рейтинг: только настоящие игроки из базы, без заблокированных */
      if (limited(ip, 900)) return send(res, 429, { error: 'rate' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      const me = await ensurePlayer(u); if (me.banned) return send(res, 403, { banned: true });
      await flush();
      const bal = "CAST(COALESCE(json_extract(state,'$.b'),0) AS REAL)";
      const rows = (await B.batch([[`SELECT id,name,username,photo,${bal} bal FROM players WHERE banned=0 AND ${bal}>0 ORDER BY bal DESC, created LIMIT 50`, []]]))[0].rows;
      /* имя из одних значков или редких символов телефон рисует квадратиком: берём @ник, а без него «Игрок» */
      const word = v => (String(v || '').normalize('NFKC').match(/(?:(?![\u115F\u1160\u3164\uFFA0])[\p{sc=Latin}\p{sc=Cyrillic}\p{sc=Greek}\p{sc=Armenian}\p{sc=Georgian}\p{sc=Hebrew}\p{sc=Arabic}\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}0-9_])+/u) || [''])[0];
      const short = r => (word(r.name) || word(r.username) || 'Игрок').slice(0, 12);
      const list = rows.map((r, i) => ({ n: short(r), p: picOf(r.id, r.photo), b: Math.floor(r.bal), me: r.id === me.id, i }));
      let place = list.findIndex(x => x.me);
      if (place < 0) { /* меня нет в первой полусотне или на балансе пусто */
        const mine = Math.floor((me.state && +me.state.b) || 0);
        place = (await B.batch([[`SELECT COUNT(*) n FROM players WHERE banned=0 AND id<>? AND ${bal}>?`, [me.id, mine]]]))[0].rows[0].n;
        list.push({ n: short(me), p: picOf(me.id, me.photo), b: mine, me: true, i: place });
      }
      return send(res, 200, { list, me: place });
    }
    if (req.method === 'GET' && (p === '/api/room/jp' || p === '/api/room/pv')) {
      if (limited(ip, 900)) return send(res, 429, { error: 'rate' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      const g = p.slice(10), t = Date.now(), n = ROOMS.rno(g, t);
      if (ROOMS.closedNow(g, n, t)) await settleRoom(g, n);
      await ensurePlayer(u);
      return send(res, 200, ROOMS.view(g, t, u.id, picOf));
    }
    if (req.method === 'GET' && p === '/api/battles') {
      if (limited(ip, 900)) return send(res, 429, { error: 'rate' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      const me = await ensurePlayer(u); if (me.banned) return send(res, 403, { banned: true });
      return send(res, 200, BATTLES.view(u.id, Date.now(), picOf));
    }
    if (req.method === 'GET' && p === '/api/rocket') {
      if (limited(ip, 900)) return send(res, 429, { error: 'rate' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      return send(res, 200, ROCKET.info(Date.now()));
    }
    if (p === '/api/promo' && req.method === 'POST') { /* активация промокода: один раз на игрока, лимит активаций считает сервер */
      if (limited(ip, 12)) return send(res, 429, { error: 'Слишком много попыток, подожди минуту' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      const body = await readBody(req, 512);
      const pl = await ensurePlayer(u); if (pl.banned) return send(res, 403, { banned: true });
      if (testmode.get(u.id)) return send(res, 400, { error: 'Выключи тест-режим, чтобы активировать промокод' });
      const code = String(body.code || '').trim().toUpperCase();
      if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return send(res, 400, { error: 'Промокод не найден' });
      const row = (await B.batch([['SELECT * FROM promo_codes WHERE code=?', [code]]]))[0].rows[0];
      const refId = !row && REF.idOfCode(code); /* личный промокод друга */
      if (refId) { const r = await REF.bind(pl.id, refId, 'code'); if (r.error) return send(res, 400, { error: r.error }); audit(pl.id, 'ref-bind', refId); return send(res, 200, { ok: true, ref: true, state: game.pub(pl.state) }); }
      if (!row || !row.active) return send(res, 400, { error: 'Промокод не найден' });
      if (row.expires && row.expires < now()) return send(res, 400, { error: 'Срок действия промокода истёк' });
      const ins = (await B.batch([['INSERT OR IGNORE INTO promo_uses(code,player,ts) VALUES(?,?,?)', [code, pl.id, now()]]]))[0];
      if (!ins.changes) return send(res, 400, { error: 'Ты уже активировал этот промокод' });
      const claim = (await B.batch([['UPDATE promo_codes SET used=used+1 WHERE code=? AND active=1 AND (max_uses=0 OR used<max_uses)', [code]]]))[0];
      if (!claim.changes) { await B.batch([['DELETE FROM promo_uses WHERE code=? AND player=?', [code, pl.id]]]); return send(res, 400, { error: 'Промокод уже закончился' }); }
      await creditPlayer(pl, row.coins, '🎟 Промокод ' + code);
      audit(pl.id, 'promo-use', code, { coins: row.coins });
      return send(res, 200, { ok: true, coins: row.coins, state: game.pub(pl.state) });
    }
    if (p === '/api/withdraw' && req.method === 'POST') {
      if (limited(ip, 20)) return send(res, 429, { error: 'rate' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      const body = await readBody(req, 2048); /* сначала читаем запрос, дальше до списания нет пауз */
      const pl = await ensurePlayer(u); if (pl.banned) return send(res, 403, { banned: true });
      if (testmode.get(u.id)) return send(res, 400, { error: 'Выключи тест-режим, чтобы вывести' });
      const cur = ['usdt', 'stars'].includes(body.cur) ? body.cur : 'gram';
      const addr = String(body.addr || '').trim(), st = pl.state;
      if (!st || !st.srv) return send(res, 400, { error: 'обнови игру' });
      let coins = body.coins, amount = null;
      if (st.wg > 0) return send(res, 400, { error: wagerErr(st) });
      if (cur !== 'gram') {
        /* игрок вводит сумму сразу в USDT/Stars, Gram считаем по курсу (до списания) */
        amount = body.amount;
        if (typeof amount !== 'number' || !(amount > 0) || !(amount < 1e9) || (cur === 'stars' ? !Number.isInteger(amount) : Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6)) return send(res, 400, { error: 'Неверная сумма' });
        const rate = await PAY.usdPerGram();
        if (!(rate > 0)) return send(res, 503, { error: 'Курс временно недоступен, попробуй позже' });
        coins = Math.ceil(amount * (cur === 'stars' ? PAY.STARS_USD : 1) / rate * 100 - 1e-7);
        if (Number.isInteger(body.coins) && coins > body.coins * 1.02) return send(res, 409, { error: 'Курс изменился, открой вывод заново' });
      }
      if (!Number.isInteger(coins) || coins < WD_MIN) return send(res, 400, { error: 'Минимум для вывода — ' + fmtG(WD_MIN) + ' Gram' });
      if (cur === 'stars' ? !/^@?[A-Za-z][A-Za-z0-9_]{3,31}$/.test(addr) : !validAddr(addr)) return send(res, 400, { error: cur === 'stars' ? 'Укажи @username в Telegram' : 'Неверный адрес TON-кошелька' });
      if (st.wg > 0) return send(res, 400, { error: wagerErr(st) }); /* пополнение могло прийти, пока узнавали курс */
      if (st.b < coins) return send(res, 400, { error: 'Не хватает Gram' });
      st.b -= coins; pl.ver++; pl.updated = now(); /* списали сразу, до любых ожиданий */
      const refund = () => { st.b += coins; pl.ver++; };
      try {
        const cnt = (await B.batch([["SELECT COUNT(*) c FROM withdrawals WHERE player=? AND status='pending'", [pl.id]]]))[0].rows[0].c;
        if (cnt >= 3) { refund(); return send(res, 400, { error: 'Уже есть 3 необработанные заявки, дождись выплаты' }); }
        const nano = cur === 'gram' ? Math.round(coins * 1e7 / GRAM_PER_TON) : 0;
        const payout = cur === 'gram' ? (nano / 1e9) + ' TON' : amount + (cur === 'usdt' ? ' USDT (сеть TON)' : ' Stars');
        const to = cur === 'stars' ? '@' + addr.replace(/^@/, '') : addr;
        const ins = (await B.batch([["INSERT INTO withdrawals(player,coins,nano,addr,status,created,cur,amount) VALUES(?,?,?,?,'pending',?,?,?)", [pl.id, coins, nano, to, now(), cur, amount]]]))[0];
        const t0 = now(); void ins; const id = ((await B.batch([['SELECT MAX(id) id FROM withdrawals WHERE player=?', [pl.id]]]))[0].rows[0] || {}).id || null;
        st.h = [('💸 Вывод · −' + fmtG(coins) + ' Gram (заявка' + (id ? ' #' + id : '') + ')')].concat(st.h || []).slice(0, 40); pl.ver++;
        await flush(); audit('system', 'withdraw-request', pl.id, { id, coins, cur, amount, addr: to });
        tgNotify('💸 Заявка на вывод' + (id ? ' #' + id : '') + '\nИгрок: ' + (pl.name || '') + ' (' + pl.id + ')\nСумма: ' + fmtG(coins) + ' Gram = ' + payout + (cur === 'stars' ? '\nПолучатель: ' : '\nАдрес: ') + to + '\nОплатить и отметить: админка → «Выводы»');
        return send(res, 200, { ok: true, state: game.pub(st) });
      } catch (e) { refund(); console.error('withdraw:', e.message); return send(res, 500, { error: 'Ошибка, попробуй ещё раз' }); }
    }
    if (p === '/api/chick-withdraw' && req.method === 'POST') {
      if (limited(ip, 20)) return send(res, 429, { error: 'rate' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      const body = await readBody(req, 1024);
      const pl = await ensurePlayer(u); if (pl.banned) return send(res, 403, { banned: true });
      if (testmode.get(u.id)) return send(res, 400, { error: 'Выключи тест-режим, чтобы вывести' });
      const st = pl.state, amount = body.amount, addr = String(body.addr || '');
      if (!st || !st.srv) return send(res, 400, { error: 'обнови игру' });
      if (!Number.isInteger(amount) || amount < 1000) return send(res, 400, { error: 'Минимум 1000 CHICK' });
      if (!/^[UE]Q[A-Za-z0-9_-]{46}$/.test(addr)) return send(res, 400, { error: 'Неверный адрес кошелька' });
      if (!(st.ck >= amount)) return send(res, 400, { error: 'Не хватает CHICK' });
      const gold = st.ck >= 1000000;
      st.ck -= amount; pl.ver++; pl.updated = now(); /* списали сразу */
      const giveBack = () => { st.ck += amount; pl.ver++; };
      try {
        const cnt = (await B.batch([["SELECT COUNT(*) c FROM chick_withdrawals WHERE player=? AND status='pending'", [pl.id]]]))[0].rows[0].c;
        if (cnt >= 3) { giveBack(); return send(res, 400, { error: 'Уже 3 заявки в обработке, дождись отправки' }); }
        await B.batch([["INSERT INTO chick_withdrawals(player,amount,addr,status,created) VALUES(?,?,?,'pending',?)", [pl.id, amount, addr, now()]]]);
        st.h = ['🐥 Вывод ' + amount + ' CHICK · заявка'].concat(st.h || []).slice(0, 40); pl.ver++;
        await flush(); audit('system', 'chick-withdraw-request', pl.id, { amount });
        tgNotify((gold ? '⭐ Gold · ' : '') + '🐥 Заявка на вывод ' + amount + ' CHICK\nИгрок: ' + pl.id + '\nАдрес: ' + addr + '\nОтправить и отметить: админка → вывод подарков');
        return send(res, 200, { ok: true, state: game.pub(st) });
      } catch (e) { giveBack(); console.error('chick-withdraw:', e.message); return send(res, 500, { error: 'Ошибка, попробуй ещё раз' }); }
    }
    if (p === '/api/gift-withdraw' && req.method === 'POST') {
      if (limited(ip, 20)) return send(res, 429, { error: 'rate' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      const body = await readBody(req, 1024);
      const pl = await ensurePlayer(u); if (pl.banned) return send(res, 403, { banned: true });
      if (testmode.get(u.id)) return send(res, 400, { error: 'Выключи тест-режим, чтобы вывести' });
      const st = pl.state, k = body.k;
      if (!st || !st.srv) return send(res, 400, { error: 'обнови игру' });
      if (!Number.isInteger(k) || k < 0 || !game.NF[k]) return send(res, 400, { error: 'bad' });
      if (!((st.g && st.g[k]) > 0)) return send(res, 400, { error: 'Такого подарка нет в инвентаре' });
      if (st.wg > 0) return send(res, 400, { error: wagerErr(st) });
            st.g[k]--; if (!st.g[k]) delete st.g[k]; pl.ver++; pl.updated = now(); /* списали сразу */
      const giveBack = () => { st.g[k] = (st.g[k] || 0) + 1; pl.ver++; };
      try {
        const cnt = (await B.batch([["SELECT COUNT(*) c FROM gift_withdrawals WHERE player=? AND status='pending'", [pl.id]]]))[0].rows[0].c;
        if (cnt >= 10) { giveBack(); return send(res, 400, { error: 'Уже 10 необработанных заявок, дождись отправки' }); }
        const name = game.NF[k][0], coins = game.cv(k);
        await B.batch([["INSERT INTO gift_withdrawals(player,k,name,coins,status,created) VALUES(?,?,?,?,'pending',?)", [pl.id, k, name, coins, now()]]]);
        const id = ((await B.batch([['SELECT MAX(id) id FROM gift_withdrawals WHERE player=?', [pl.id]]]))[0].rows[0] || {}).id || null;
        st.h = [('🎁 Вывод подарка · ' + name + (id ? ' (заявка #' + id + ')' : ''))].concat(st.h || []).slice(0, 40); pl.ver++;
        await flush(); audit('system', 'gift-withdraw-request', pl.id, { id, k, name });
        { const he = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), un = pl.username || u.username; tgNotify('🎁 Заявка на вывод подарка' + (id ? ' #' + id : '') + '\nИгрок: ' + he(pl.name || '') + ' (' + he(pl.id) + ')\n' + (un ? 'Профиль: <a href="https://t.me/' + he(un) + '">@' + he(un) + '</a>\n' : '') + 'Открыть по ID: <a href="tg://user?id=' + he(pl.id) + '">профиль игрока</a>\nПодарок: ' + he(name) + ' ≈ ' + fmtG(coins) + ' Gram\nОтправь подарок игроку и отметь в админке → «Вывод»', true); }
        return send(res, 200, { ok: true, id, state: game.pub(st) });
      } catch (e) { giveBack(); console.error('gift-withdraw:', e.message); return send(res, 500, { error: 'Ошибка, попробуй ещё раз' }); }
    }
    if (p === '/api/gift-withdrawals' && req.method === 'GET') {
      if (limited(ip, 60)) return send(res, 429, { error: 'rate' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      return send(res, 200, (await B.batch([['SELECT id,name,status,created FROM gift_withdrawals WHERE player=? ORDER BY id DESC LIMIT 10', [u.id]]]))[0].rows);
    }
    if (p === '/api/wallet' && req.method === 'GET') {
      if (limited(ip, 60)) return send(res, 429, { error: 'rate' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      const r = await B.batch([["SELECT coins,ts,created FROM deposits WHERE player=? AND status='credited' ORDER BY created DESC LIMIT 10", [u.id]], ['SELECT id,coins,status,created FROM withdrawals WHERE player=? ORDER BY id DESC LIMIT 10', [u.id]], ["SELECT COALESCE(SUM(coins),0) d FROM deposits WHERE player=? AND status='credited'", [u.id]], ["SELECT COALESCE(SUM(coins),0) w FROM withdrawals WHERE player=? AND status='paid'", [u.id]], ['SELECT created FROM players WHERE id=?', [u.id]]]);
      return send(res, 200, { dep: r[0].rows, wd: r[1].rows, sumDep: Number(r[2].rows[0].d) || 0, sumWd: Number(r[3].rows[0].w) || 0, since: (r[4].rows[0] || {}).created || null });
    }
    if (p === '/api/withdrawals' && req.method === 'GET') {
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      return send(res, 200, (await B.batch([['SELECT id,coins,nano,addr,status,created,cur,amount FROM withdrawals WHERE player=? ORDER BY id DESC LIMIT 10', [u.id]]]))[0].rows);
    }
    if (req.method === 'GET' && p === '/api/deposit/info') {
      if (limited(ip, 60)) return send(res, 429, { error: 'rate' });
      const u = authUser(req); if (!u) return send(res, 401, { error: 'auth' });
      return send(res, 200, { address: DEP_ADDR, comment: 'CUP-' + u.id, rate: GRAM_PER_TON, min: MIN_TON });
    }
    if (req.method === 'GET' && p === '/api/config') return send(res, 200, cfgPublic());

    /* ----- админка ----- */
    if (p.startsWith('/admin/api/')) {
      if (limited(ip, 300)) return send(res, 429, { error: 'rate' });
      const a = authAdmin(req); if (!a) return send(res, 401, { error: 'auth' });
      const route = p.slice('/admin/api/'.length); let m0;
      if (req.method === 'GET' && route === 'stats') {
        await flush(); const t = now();
        const r = (await B.batch([[`SELECT COUNT(*) n, COALESCE(SUM(banned),0) bn, COALESCE(SUM(CASE WHEN last_seen>? THEN 1 ELSE 0 END),0) d1, COALESCE(SUM(CASE WHEN last_seen>? THEN 1 ELSE 0 END),0) d7, COALESCE(SUM(CASE WHEN created>? THEN 1 ELSE 0 END),0) new1, COALESCE(SUM(CAST(json_extract(state,'$.b') AS REAL)),0) tb FROM players`, [t - 86400e3, t - 7 * 86400e3, t - 86400e3]]]))[0].rows[0];
        return send(res, 200, { players: r.n, banned: r.bn, active24h: r.d1, active7d: r.d7, new24h: r.new1, totalBalance: Math.round(r.tb), dev: DEV, db: B.name });
      }
      if (req.method === 'GET' && route === 'players') {
        await flush();
        const s = (url.searchParams.get('q') || '').trim().toLowerCase(), sort = url.searchParams.get('sort') || 'seen';
        let rows = (await B.batch([[`SELECT id,name,username,banned,created,last_seen,saves,CAST(COALESCE(json_extract(state,'$.b'),0) AS REAL) bal, (SELECT COALESCE(SUM(coins),0) FROM deposits d WHERE d.player=players.id AND d.status='credited') dep FROM players ORDER BY ${sort === 'balance' ? 'bal' : sort === 'new' ? 'created' : 'last_seen'} DESC LIMIT 2000`, []]]))[0].rows
          .map(r => ({ id: r.id, name: r.name, username: r.username, banned: !!r.banned, created: r.created, lastSeen: r.last_seen, saves: r.saves, balance: r.bal, deposited: r.dep }));
        if (s) rows = rows.filter(r => (r.id + ' ' + (r.name || '') + ' ' + (r.username || '')).toLowerCase().includes(s));
        return send(res, 200, { total: rows.length, players: rows.slice(0, 200) });
      }
      if (req.method === 'GET' && route === 'finance') {
        await flush(); const t = now(), d1 = t - 86400e3, d7 = t - 7 * 86400e3;
        const r = await B.batch([
          ["SELECT COUNT(*) n, COALESCE(SUM(coins),0) c, COALESCE(SUM(CASE WHEN ts>? THEN coins ELSE 0 END),0) c1, COALESCE(SUM(CASE WHEN ts>? THEN coins ELSE 0 END),0) c7, COUNT(DISTINCT player) pl FROM deposits WHERE status='credited'", [d1, d7]],
          ["SELECT status, COUNT(*) n, COALESCE(SUM(coins),0) c FROM withdrawals GROUP BY status", []],
          ["SELECT COALESCE(SUM(CAST(json_extract(state,'$.b') AS REAL)),0) b FROM players", []],
          ["SELECT COUNT(*) n FROM deposits WHERE status IN ('unmatched','small')", []]]);
        const w = {}; r[1].rows.forEach(x => { w[x.status] = { n: x.n, c: Number(x.c) }; });
        const dep = r[0].rows[0];
        return send(res, 200, { rate: GRAM_PER_TON, dep: { n: dep.n, c: Number(dep.c), c1: Number(dep.c1), c7: Number(dep.c7), players: dep.pl }, wd: w, balances: Math.round(r[2].rows[0].b), unmatched: r[3].rows[0].n });
      }
      if (req.method === 'GET' && route === 'games') {
        await flush(); const since = new Date(now() - 13 * 86400e3).toISOString().slice(0, 10);
        const r = await B.batch([
          ["SELECT j.key g, COUNT(*) pl, COALESCE(SUM(json_extract(j.value,'$[0]')),0) t, COALESCE(SUM(json_extract(j.value,'$[1]')),0) p FROM players, json_each(players.state,'$.stats.gt') j GROUP BY j.key", []],
          ["SELECT j.key d, COALESCE(SUM(json_extract(j.value,'$.t')),0) t, COALESCE(SUM(json_extract(j.value,'$.p')),0) p, COALESCE(SUM(json_extract(j.value,'$.n')),0) n, COUNT(*) pl FROM players, json_each(players.state,'$.stats.d') j WHERE j.key>=? GROUP BY j.key ORDER BY j.key", [since]],
          ["SELECT id,name,username,CAST(COALESCE(json_extract(state,'$.stats.t'),0) AS REAL) t,CAST(COALESCE(json_extract(state,'$.stats.p'),0) AS REAL) p FROM players ORDER BY t DESC LIMIT 10", []]]);
        return send(res, 200, { games: r[0].rows.map(x => ({ g: x.g, players: x.pl, t: Number(x.t), p: Number(x.p) })), days: r[1].rows.map(x => ({ d: x.d, t: Number(x.t), p: Number(x.p), n: Number(x.n), players: x.pl })), top: r[2].rows });
      }
      if (req.method === 'GET' && route === 'export.csv') {
        await flush();
        const rows = (await B.batch([["SELECT id,name,username,banned,created,last_seen,CAST(COALESCE(json_extract(state,'$.b'),0) AS REAL) bal,(SELECT COALESCE(SUM(coins),0) FROM deposits d WHERE d.player=players.id AND d.status='credited') dep,(SELECT COALESCE(SUM(coins),0) FROM withdrawals w WHERE w.player=players.id AND w.status='paid') wd FROM players ORDER BY created", []]]))[0].rows;
        const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', iso = t => t ? new Date(t).toISOString() : '';
        const csv = '\ufeffid;name;username;banned;created;last_seen;balance_gram;deposited_gram;withdrawn_gram\n' + rows.map(x => [x.id, x.name, x.username, x.banned, iso(x.created), iso(x.last_seen), (x.bal / 100).toFixed(2), (x.dep / 100).toFixed(2), (x.wd / 100).toFixed(2)].map(q).join(';')).join('\n');
        res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="chickyup-players.csv"', 'Cache-Control': 'no-store' }); return res.end(csv);
      }
      if (req.method === 'GET' && route === 'support') {
        const list = (await SUP.chats()).map(c => ({ id: c.id, name: c.name, username: c.username, text: c.text, ts: c.ts, dir: c.dir, total: Number(c.total), unread: Number(c.unread), photo: picOf(c.id) }));
        return send(res, 200, { list, unread: list.reduce((n, c) => n + c.unread, 0) });
      }
      if ((m0 = /^support\/(\d{1,20})$/.exec(route))) {
        const id = m0[1];
        if (req.method === 'POST') {
          const text = String((await readBody(req, 16384)).text || '').trim().slice(0, 3500); if (!text) return send(res, 400, { error: 'пустое сообщение' });
          if (!(await SUP.thread(id)).length) return send(res, 404, { error: 'нет такого чата' });
          if (!(await BOT.answer(id, text))) return send(res, 400, { error: 'не доставлено (игрок мог заблокировать бота)' });
          audit(a.id, 'support-reply', id, { text: text.slice(0, 200) });
          return send(res, 200, { ok: true });
        }
        const msgs = await SUP.thread(id); if (!msgs.length) return send(res, 404, { error: 'нет такого чата' });
        await SUP.seen(id, msgs[msgs.length - 1].id);
        const pl = await loadPlayer(id), last = msgs.filter(m => m.dir === 'in').pop() || {};
        return send(res, 200, { player: { id, name: (pl && pl.name) || last.name, username: (pl && pl.username) || last.username, photo: picOf(id), known: !!pl, banned: !!(pl && pl.banned), balance: pl && pl.state ? pl.state.b || 0 : 0 }, msgs });
      }
      if (route === 'broadcast') {
        if (req.method === 'POST') {
          const text = String((await readBody(req, 8192)).text || '').trim().slice(0, 3500);
          if (!text) return send(res, 400, { error: 'пустое сообщение' });
          if (!BOT_TOKEN) return send(res, 400, { error: 'BOT_TOKEN не задан' });
          if (BC && !BC.done) return send(res, 409, { error: 'рассылка уже идёт' });
          runBroadcast(text, a.id).catch(e => { console.error('broadcast', e.message); if (BC) BC.done = true; });
        }
        return send(res, 200, BC || { none: true });
      }
      if ((m0 = /^player\/([\w-]+)\/money$/.exec(route)) && req.method === 'GET') {
        const r = await B.batch([["SELECT coins,nano,ts,status FROM deposits WHERE player=? ORDER BY ts DESC LIMIT 20", [m0[1]]], ['SELECT id,coins,status,created FROM withdrawals WHERE player=? ORDER BY id DESC LIMIT 20', [m0[1]]]]);
        return send(res, 200, { dep: r[0].rows, wd: r[1].rows });
      }
      if (req.method === 'POST' && (m0 = /^player\/([\w-]+)\/(gift|message)$/.exec(route))) {
        const pl = await loadPlayer(m0[1]); if (!pl) return send(res, 404, { error: 'no player' });
        const b = await readBody(req, 8192);
        if (m0[2] === 'gift') {
          const c = Math.round(+b.gram * 100); if (!(c > 0 && c <= 1e9)) return send(res, 400, { error: 'неверная сумма' });
          const note = String(b.note || '').trim().slice(0, 60);
          await creditPlayer(pl, c, '🎁 Бонус от админа' + (note ? ' (' + note + ')' : ''));
          audit(a.id, 'gift', pl.id, { gram: c / 100, note });
          if (b.notify) tgSend(pl.id, '🎁 Тебе начислен бонус ' + fmtG(c) + ' Gram в ChickyUp!' + (note ? '\n' + note : ''));
          return send(res, 200, { ok: true });
        }
        const text = String(b.text || '').trim().slice(0, 3500); if (!text) return send(res, 400, { error: 'пустое сообщение' });
        const ok = await tgSend(pl.id, text); audit(a.id, 'message', pl.id, { ok, text: text.slice(0, 200) });
        return ok ? send(res, 200, { ok: true }) : send(res, 400, { error: 'не доставлено (игрок не запускал бота или его заблокировал)' });
      }
      if (route === 'testmode') { /* только для своих админских аккаунтов, выбрать другого игрока нельзя */
        if (req.method === 'POST') {
          const on = !!(await readBody(req, 1024)).on;
          for (const id of ADMIN_IDS) {
            const pl = await loadPlayer(id);
            if (on) testmode.enable(id); else testmode.disable(id);
            if (pl) { pl.arev++; pl.ver++; } /* игра сама перезагрузится */
          }
          await flush(); audit(a.id, 'testmode', 'admins', { on });
        }
        return send(res, 200, { on: ADMIN_IDS.some(id => testmode.get(id)), admins: ADMIN_IDS.length });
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
          const st = pl.state || game.defaultState(), nb = b.mode === 'set' ? d : (+st.b || 0) + d; if (nb < 0) return send(res, 400, { error: 'balance < 0' });
          st.b = nb; pl.state = st; pl.updated = now(); pl.arev++; pl.ver++; await flush(); audit(a.id, 'balance', pl.id, { mode: b.mode, gram: b.gram, result: nb });
          return send(res, 200, { ok: true, balance: nb });
        }
        if (act === 'state') { if (!validState(b.state)) return send(res, 400, { error: 'bad state' }); pl.state = game.normalize(b.state); pl.updated = now(); pl.arev++; pl.ver++; await flush(); audit(a.id, 'state', pl.id); return send(res, 200, { ok: true }); }
      }
      if (route === 'promo') { /* промокоды: список, создание, включение/выключение, удаление */
        if (req.method === 'GET') return send(res, 200, (await B.batch([['SELECT code,coins,max_uses,used,expires,active,created FROM promo_codes ORDER BY created DESC LIMIT 200', []]]))[0].rows);
        if (req.method === 'POST') {
          const b = await readBody(req, 2048), code = String(b.code || '').trim().toUpperCase();
          if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return send(res, 400, { error: 'Код: 3–32 символа, латиница, цифры, _ и -' });
          if (b.delete) { await B.batch([['DELETE FROM promo_codes WHERE code=?', [code]], ['DELETE FROM promo_uses WHERE code=?', [code]]]); audit(a.id, 'promo-delete', code); return send(res, 200, { ok: true }); }
          if (b.toggle) { await B.batch([['UPDATE promo_codes SET active=1-active WHERE code=?', [code]]]); audit(a.id, 'promo-toggle', code); return send(res, 200, { ok: true }); }
          const coins = Math.round(+b.gram * 100), max = Math.floor(+b.max || 0), days = +b.days || 0;
          if (!(coins >= 1 && coins <= 100000000)) return send(res, 400, { error: 'Сумма: от 0,01 до 1 000 000 Gram' });
          if (!(max >= 0 && max <= 1e9)) return send(res, 400, { error: 'Лимит активаций: 0 (без лимита) или больше' });
          if (!(days >= 0 && days <= 3650)) return send(res, 400, { error: 'Срок: число дней, 0 — без срока' });
          if ((await B.batch([['SELECT 1 FROM promo_codes WHERE code=?', [code]]]))[0].rows.length) return send(res, 400, { error: 'Такой код уже есть' });
          await B.batch([['INSERT INTO promo_codes(code,coins,max_uses,used,expires,active,created) VALUES(?,?,?,?,?,1,?)', [code, coins, max, 0, days ? now() + Math.round(days * 864e5) : null, now()]]]);
          audit(a.id, 'promo-create', code, { coins, max, days }); return send(res, 200, { ok: true });
        }
      }
      if (route === 'config') {
        if (req.method === 'GET') return send(res, 200, Object.fromEntries((await B.batch([['SELECT key,value FROM config WHERE key NOT LIKE \'rk.%\'', []]]))[0].rows.map(r => [r.key, JSON.parse(r.value)])));
        if (req.method === 'POST') { const b = await readBody(req, 64 * 1024); if (!/^[\w.-]{1,64}$/.test(b.key || '')) return send(res, 400, { error: 'bad key' });
          if (b.delete) await B.batch([['DELETE FROM config WHERE key=?', [b.key]]]); else await B.batch([['INSERT INTO config(key,value,updated) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated=excluded.updated', [b.key, JSON.stringify(b.value), now()]]]);
          await loadCfg(); audit(a.id, 'config', b.key, b.delete ? { deleted: true } : { value: b.value }); return send(res, 200, { ok: true }); }
      }
      if (req.method === 'GET' && route === 'deposits') return send(res, 200, { address: DEP_ADDR, rate: GRAM_PER_TON, min: MIN_TON, list: (await B.batch([['SELECT d.hash,d.player,d.nano,d.coins,d.ts,d.comment,d.status,p.name,p.username FROM deposits d LEFT JOIN players p ON p.id=d.player ORDER BY d.ts DESC LIMIT 200', []]]))[0].rows });
      if (req.method === 'POST' && (m = /^deposit\/([\w-]{1,80})\/assign$/.exec(route))) { /* ручное зачисление платежа, который не опознался */
        const b = await readBody(req, 2048), pl = await loadPlayer(String(b.player || '')); if (!pl) return send(res, 404, { error: 'no player' });
        const d = (await B.batch([['SELECT * FROM deposits WHERE hash=?', [m[1]]]]))[0].rows[0]; if (!d) return send(res, 404, { error: 'no deposit' });
        if (d.status !== 'unmatched' && d.status !== 'small') return send(res, 400, { error: 'уже обработан: ' + d.status });
        const coins = Math.floor(d.nano * GRAM_PER_TON / 1e7); if (!(coins > 0)) return send(res, 400, { error: 'сумма слишком мала' });
        const up = (await B.batch([["UPDATE deposits SET status='pending', player=?, coins=? WHERE hash=? AND status IN ('unmatched','small')", [pl.id, coins, d.hash]]]))[0];
        if (up.changes !== 1) return send(res, 409, { error: 'занято' });
        await creditPlayer(pl, coins, undefined, true); await B.batch([["UPDATE deposits SET status='credited' WHERE hash=?", [d.hash]]]);
        audit(a.id, 'deposit-assign', pl.id, { hash: d.hash, coins }); return send(res, 200, { ok: true, coins });
      }
      if (req.method === 'GET' && route === 'pay') return send(res, 200, await PAY.adminInfo());
      if (req.method === 'GET' && route === 'chick-withdrawals') return send(res, 200, { list: (await B.batch([['SELECT * FROM chick_withdrawals ORDER BY (status=\'pending\') DESC, id DESC LIMIT 100', []]]))[0].rows });
      if (req.method === 'POST' && (m = /^chick-withdrawal\/(\d{1,12})\/(sent|reject)$/.exec(route))) {
        const id = +m[1], w = (await B.batch([['SELECT * FROM chick_withdrawals WHERE id=?', [id]]]))[0].rows[0]; if (!w) return send(res, 404, { error: 'нет заявки' });
        const to = m[2] === 'sent' ? 'sent' : 'rejected';
        const up = (await B.batch([["UPDATE chick_withdrawals SET status=?, done=? WHERE id=? AND status='pending'", [to, now(), id]]]))[0];
        if (up.changes !== 1) return send(res, 409, { error: 'уже обработана' });
        if (to === 'rejected') {
          const pl = await loadPlayer(w.player);
          if (pl) { const st = game.normalize(pl.state || game.defaultState()); st.ck += w.amount; pl.state = st; pl.updated = now(); pl.arev++; pl.ver++; await flush(); }
        }
        audit(a.id, 'chick-withdraw-' + to, w.player, { id, amount: w.amount }); return send(res, 200, { ok: true });
      }
      if (req.method === 'GET' && route === 'gift-withdrawals') return send(res, 200, { list: (await B.batch([['SELECT w.id,w.player,w.k,w.name,w.coins,w.status,w.created,w.done,w.note,p.name pname,p.username FROM gift_withdrawals w LEFT JOIN players p ON p.id=w.player ORDER BY (w.status=\'pending\') DESC, w.id DESC LIMIT 200', []]]))[0].rows });
      if (req.method === 'POST' && (m = /^gift-withdrawal\/(\d{1,12})\/(sent|reject)$/.exec(route))) {
        const b = await readBody(req, 2048), id = +m[1], w = (await B.batch([['SELECT * FROM gift_withdrawals WHERE id=?', [id]]]))[0].rows[0]; if (!w) return send(res, 404, { error: 'нет заявки' });
        const to = m[2] === 'sent' ? 'sent' : 'rejected', note = String(b.note || '').slice(0, 200);
        const up = (await B.batch([["UPDATE gift_withdrawals SET status=?, done=?, note=? WHERE id=? AND status='pending'", [to, now(), note, id]]]))[0];
        if (up.changes !== 1) return send(res, 409, { error: 'уже обработана' });
        if (to === 'rejected') {
          const pl = await loadPlayer(w.player);
          if (pl) { const st = game.normalize(pl.state || game.defaultState()); st.g[w.k] = (st.g[w.k] || 0) + 1; st.h = [('↩️ Вывод подарка отклонён · ' + w.name)].concat(Array.isArray(st.h) ? st.h : []).slice(0, 40); pl.state = st; pl.updated = now(); pl.arev++; pl.ver++; await flush(); }
        }
        audit(a.id, 'gift-withdraw-' + to, w.player, { id, name: w.name, note }); return send(res, 200, { ok: true });
      }
      if (req.method === 'GET' && route === 'withdrawals') return send(res, 200, { rate: GRAM_PER_TON, list: (await B.batch([['SELECT w.id,w.player,w.coins,w.nano,w.addr,w.status,w.created,w.done,w.note,w.cur,w.amount,p.name,p.username FROM withdrawals w LEFT JOIN players p ON p.id=w.player ORDER BY (w.status=\'pending\') DESC, w.id DESC LIMIT 200', []]]))[0].rows });
      if (req.method === 'POST' && (m = /^withdrawal\/(\d{1,12})\/(paid|reject)$/.exec(route))) {
        const b = await readBody(req, 2048), id = +m[1], w = (await B.batch([['SELECT * FROM withdrawals WHERE id=?', [id]]]))[0].rows[0]; if (!w) return send(res, 404, { error: 'нет заявки' });
        const to = m[2] === 'paid' ? 'paid' : 'rejected', note = String(b.note || '').slice(0, 200);
        const up = (await B.batch([["UPDATE withdrawals SET status=?, done=?, note=? WHERE id=? AND status='pending'", [to, now(), note, id]]]))[0];
        if (up.changes !== 1) return send(res, 409, { error: 'уже обработана' });
        if (to === 'rejected') { const pl = await loadPlayer(w.player); if (pl) await creditPlayer(pl, w.coins, '↩️ Вывод отклонён, возврат'); }
        audit(a.id, 'withdraw-' + to, w.player, { id, coins: w.coins, note }); return send(res, 200, { ok: true });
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
  await REF.init();
  await PROMO.init();
  try { /* платежи старше первого запуска не трогаем */
    const c = (await B.batch([["SELECT value FROM config WHERE key='dep.since'", []]]))[0].rows[0];
    if (c) depSince = +JSON.parse(c.value); else { depSince = now() - 120000; await B.batch([["INSERT OR IGNORE INTO config(key,value,updated) VALUES('dep.since',?,?)", [JSON.stringify(depSince), now()]]]); }
  } catch (e) { depSince = now() - 120000; }
  try { /* секрет ракеты живёт только на сервере */
    const q = async k => (await B.batch([['SELECT value FROM config WHERE key=?', [k]]]))[0].rows[0];
    let sec = await q('rk.secret'), ep = await q('rk.epoch');
    if (!sec) { await B.batch([["INSERT OR IGNORE INTO config(key,value,updated) VALUES('rk.secret',?,?)", [JSON.stringify(require('node:crypto').randomBytes(32).toString('hex')), now()]]]); sec = await q('rk.secret'); }
    if (!ep) { await B.batch([["INSERT OR IGNORE INTO config(key,value,updated) VALUES('rk.epoch',?,?)", [JSON.stringify(now() - 60000), now()]]]); ep = await q('rk.epoch'); }
    ROCKET = rocketLib.make(JSON.parse(sec.value), +JSON.parse(ep.value));
    ROOMS = roomsLib.make(+JSON.parse(ep.value));
  } catch (e) { console.error('rocket init:', e.message); ROCKET = rocketLib.make(require('node:crypto').randomBytes(32).toString('hex'), now()); ROOMS = roomsLib.make(now()); }
  setInterval(() => { const t = Date.now(); for (const g of ['jp', 'pv']) { const n = ROOMS.rno(g, t); if (ROOMS.closedNow(g, n, t)) settleRoom(g, n).catch(() => {}); if (n > 0) settleRoom(g, n - 1).catch(() => {}); } }, 1000).unref();
  setInterval(() => { for (const l of BATTLES.sweep(Date.now())) startBattle(l.id).catch(e => console.error('battle', e.message)); }, 5000).unref();
  setInterval(flush, FLUSH_MS).unref();
  setInterval(pollDeposits, +process.env.DEP_POLL_MS || 10000).unref();
  PAY.start();
  BOT.start();
  setTimeout(pollDeposits, 3000).unref();
  server.listen(PORT, () => {
    console.log('fanUP server: http://localhost:' + PORT + ' · база: ' + B.name + (DEV ? '  [ТЕСТОВЫЙ РЕЖИМ: BOT_TOKEN не задан]' : ''));
    if (!DEV && !ADMIN_IDS.length && !ADMIN_KEY) console.log('ВНИМАНИЕ: задай ADMIN_IDS или ADMIN_KEY, иначе в админку никто не попадёт');
  });
  const stop = async () => { try { await flush(); } catch (e) {} B.close(); process.exit(0); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
main().catch(e => { console.error('Не удалось запустить:', e); process.exit(1); });
