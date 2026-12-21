'use strict';
/* Бесплатный кейс за друзей и бонусы за пополнение.

   Бесплатный кейс: игрок открывает кейс и видит подарок, который ему выпал. Подарок становится его,
   если за FCASE_HOURS часов по его ссылке придут FCASE_NEED новых игроков и каждый сам откроет свой
   бесплатный кейс (и, если FCASE_PREMIUM=1, у друга есть Telegram Premium). Не успели — подарок сгорает,
   кейс можно открыть снова. Каждый друг засчитывается один раз — в том раунде, в котором пришёл.

   Бонус за пополнение: одно пополнение от порога — подарок в инвентарь. Порог и подарок берутся из таблицы
   DEP_BONUS (пороги в Gram через запятую). Подарок стоит около DEP_BONUS_PCT% от порога.
   Стоимость бонусных подарков добавляется к отыгрышу, как и само пополнение. */
const crypto = require('node:crypto');
module.exports = function makePromo(ctx) {
  const E = process.env, game = ctx.game, NF = game.NF;
  const NEED = Math.max(1, +E.FCASE_NEED || 3);
  const HOURS = Math.max(1, +E.FCASE_HOURS || 24), TTL = HOURS * 3600e3;
  const NEED_PREM = E.FCASE_PREMIUM !== '0';
  const BASE = 123; /* у первых 123 подарков есть собственные картинки в игре */
  const byName = n => NF.findIndex((x, i) => i < BASE && x[0] === n);
  const POOL = String(E.FCASE_POOL || 'Jack-in-the-Box,B-Day Candle,Homemade Cake').split(',').map(s => byName(s.trim())).filter(k => k >= 0);
  const B = () => ctx.getB();
  const q = async (sql, args) => (await B().batch([[sql, args || []]]))[0];

  /* ---------- бонусы за пополнение ----------
     Пополнение от порога — подарок примерно в DEP_BONUS_X раз дороже порога. Он даёт бонусный баланс, равный
     своей цене; подарок становится твоим, когда этот бонус в играх вырастет в DEP_BONUS_WAGER раз. */
  const MULT = +E.DEP_BONUS_X || 3, WAG = +E.DEP_BONUS_WAGER || 30;
  const TIERS = String(E.DEP_BONUS || '2.5,5,10,25,50,100').split(',').map(Number).filter(v => v > 0).sort((a, b) => a - b).map(g => {
    const want = g * MULT; let best = -1, d = 1e9;
    for (let k = 0; k < BASE && k < NF.length; k++) { const x = Math.abs(Math.log(NF[k][1] / want)); if (x < d) { d = x; best = k; } }
    return { min: Math.round(g * 100), k: best, goal: game.cv(best) * WAG };
  }).filter(t => t.k >= 0);
  const PCT = MULT * 100;
  const tierOut = () => TIERS.map(t => ({ min: t.min, k: t.k, name: NF[t.k][0], v: game.cv(t.k), goal: t.goal, x: WAG }));
  /* вызывается из creditPlayer при пополнении, до записи; меняет состояние игрока на месте */
  function depBonus(pl, st, coins) {
    let t = null; for (const x of TIERS) if (coins >= x.min) t = x;
    if (!t) return null;
    st.lb = Array.isArray(st.lb) ? st.lb : [];
    if (st.lb.length >= 20) return null;
    const v = game.cv(t.k); st.lb.push({ k: t.k, v, c: v, goal: t.goal, dep: t.min, t: Date.now() + st.lb.length });
    st.h = ['🎁 Бонус за пополнение · [nft:' + t.k + '] ' + NF[t.k][0] + ' · разгони бонус ' + (v / 100) + ' → ' + (t.goal / 100) + ' Gram'].concat(Array.isArray(st.h) ? st.h : []).slice(0, 40);
    ctx.say && ctx.say(pl.id, '🎁 <b>Бонус за пополнение!</b>\nПодарок <b>' + NF[t.k][0] + '</b> (' + (v / 100) + ' Gram) ждёт тебя. Играй им как бонусом — когда он вырастет до ' + (t.goal / 100) + ' Gram, подарок твой.');
    ctx.audit('system', 'dep-bonus', pl.id, { coins, k: t.k, goal: t.goal });
    return t.k;
  }
  function give(st, k, label, wager) {
    st.g = st.g || {}; st.sn = st.sn || {};
    st.g[k] = (st.g[k] || 0) + 1; st.sn[k] = 1;
    if (wager) st.wg = (+st.wg || 0) + game.cv(k);
    st.h = [label + ' · [nft:' + k + '] ' + NF[k][0]].concat(Array.isArray(st.h) ? st.h : []).slice(0, 40);
  }

  /* ---------- бесплатный кейс ---------- */
  const SCHEMA = ['CREATE TABLE IF NOT EXISTS fcase(player TEXT PRIMARY KEY, k INTEGER, started INTEGER, until INTEGER, status TEXT, premium INTEGER NOT NULL DEFAULT 0, first_open INTEGER, rounds INTEGER NOT NULL DEFAULT 0, got INTEGER NOT NULL DEFAULT 0, burned INTEGER NOT NULL DEFAULT 0)'];
  async function init() { await B().batch(SCHEMA.map(s => [s, []])); }
  const getRow = async id => (await q('SELECT * FROM fcase WHERE player=?', [id])).rows[0] || null;

  async function friends(row) {
    if (!row || !row.started) return [];
    const r = await q(`SELECT r.player id, r.created, p.name, p.username, f.first_open, f.premium FROM referrals r
      LEFT JOIN players p ON p.id=r.player LEFT JOIN fcase f ON f.player=r.player
      WHERE r.ref=? AND r.via='start' AND r.created>=? AND r.created<=? ORDER BY r.created LIMIT 30`, [row.player, row.started, row.until]);
    return r.rows.map(x => {
      const opened = !!(x.first_open && x.first_open <= row.until), prem = !!x.premium;
      return { name: x.name || 'Игрок', username: x.username || '', ava: ctx.picOf(x.id), opened, premium: prem, ok: opened && (prem || !NEED_PREM) };
    });
  }
  /* приводит раунд к текущему времени: засчитывает друзей, выдаёт подарок или сжигает его */
  async function settle(pl, u) {
    let row = await getRow(pl.id);
    if (u && row && row.premium !== (u.premium ? 1 : 0)) { await q('UPDATE fcase SET premium=? WHERE player=?', [u.premium ? 1 : 0, pl.id]); row.premium = u.premium ? 1 : 0; }
    let list = [];
    if (row && row.status === 'active') {
      list = await friends(row);
      const n = list.filter(f => f.ok).length;
      if (n >= NEED) {
        const w = await q("UPDATE fcase SET status='done', got=got+1 WHERE player=? AND status='active'", [pl.id]);
        if (w.changes) {
          const st = game.normalize(pl.state || game.defaultState());
          give(st, row.k, '🎁 Бесплатный кейс');
          pl.state = st; pl.updated = Date.now(); pl.arev++; pl.ver++;
          await ctx.flush();
          ctx.audit(pl.id, 'fcase-win', pl.id, { k: row.k });
          ctx.say && ctx.say(pl.id, '🎉 <b>Друзья засчитаны!</b>\nПодарок <b>' + NF[row.k][0] + '</b> уже в инвентаре.');
          row.status = 'done'; row.won = 1;
        }
      } else if (Date.now() > row.until) {
        await q("UPDATE fcase SET status='burned', burned=burned+1 WHERE player=? AND status='active'", [pl.id]);
        row.status = 'burned';
      }
    }
    return { row, list };
  }
  function out(row, list, link) {
    const pool = POOL.map(k => ({ k, name: NF[k][0], v: game.cv(k) }));
    const r = { need: NEED, hours: HOURS, premiumNeed: NEED_PREM, pool, link, now: Date.now(), status: row ? row.status : 'new', rounds: row ? row.rounds : 0, got: row ? row.got : 0 };
    if (row && row.k != null && row.status !== 'new') { r.k = row.k; r.name = NF[row.k][0]; r.v = game.cv(row.k); r.until = row.until; r.started = row.started; }
    if (row && row.status === 'active') { r.friends = list; r.counted = list.filter(f => f.ok).length; }
    if (row && row.won) r.won = 1;
    return r;
  }
  async function info(u, pl) { const { row, list } = await settle(pl, u); return out(row, list, ctx.link(pl.id)); }
  async function open(u, pl) {
    const { row } = await settle(pl, u);
    if (row && row.status === 'active') return { error: 'Кейс уже открыт — позови друзей, пока не вышло время' };
    if (!POOL.length) return { error: 'Кейс временно недоступен' };
    const k = POOL[crypto.randomInt(0, POOL.length)], t = Date.now(), first = !(row && row.first_open);
    await q(`INSERT INTO fcase(player,k,started,until,status,premium,first_open,rounds) VALUES(?,?,?,?, 'active', ?, ?, 1)
      ON CONFLICT(player) DO UPDATE SET k=excluded.k, started=excluded.started, until=excluded.until, status='active', premium=excluded.premium, first_open=COALESCE(fcase.first_open, excluded.first_open), rounds=fcase.rounds+1`,
      [pl.id, k, t, t + TTL, u.premium ? 1 : 0, t]);
    ctx.audit(pl.id, 'fcase-open', pl.id, { k });
    if (first) notifyRef(pl, u).catch(() => {});
    return info(u, pl);
  }
  /* друг открыл свой кейс — говорим пригласившему, сколько уже засчитано */
  async function notifyRef(pl, u) {
    const r = (await q("SELECT ref FROM referrals WHERE player=? AND via='start'", [pl.id])).rows[0]; if (!r) return;
    const rr = await getRow(r.ref); if (!rr || rr.status !== 'active') return;
    const n = (await friends(rr)).filter(f => f.ok).length;
    const who = pl.username ? '@' + pl.username : (pl.name || 'Друг');
    const okp = u.premium || !NEED_PREM;
    ctx.say && ctx.say(r.ref, okp ? '👥 ' + who + ' открыл бесплатный кейс. Засчитано друзей: <b>' + Math.min(n, NEED) + '/' + NEED + '</b>' : '👥 ' + who + ' открыл кейс, но без Telegram Premium — не засчитан.');
  }
  async function check(name) {
    const un = String(name || '').trim().replace(/^@/, '').replace(/^https?:\/\/t\.me\//i, '');
    if (!/^[A-Za-z0-9_]{4,32}$/.test(un)) return { error: 'Введи @username друга' };
    const found = (await q('SELECT 1 FROM players WHERE lower(username)=lower(?) LIMIT 1', [un])).rows.length;
    if (found) return { ok: false, username: un, text: '@' + un + ' уже играет в ChickyUp — не засчитается' };
    return { ok: true, username: un, text: '@' + un + ' ещё не играл — засчитается, если зайдёт по твоей ссылке и откроет кейс' + (NEED_PREM ? '. Нужен Telegram Premium' : '') };
  }

  /* ---------- маршруты ---------- */
  async function handle(req, res, p, ip, url) {
    const { send, authUser, limited, ensurePlayer, testmode } = ctx;
    if (!['/api/fcase', '/api/fcase/open', '/api/fcase/check', '/api/bonus'].includes(p)) return false;
    if (p === '/api/bonus') { if (limited(ip, 120)) { send(res, 429, { error: 'rate' }); return true; } send(res, 200, { tiers: tierOut(), pct: PCT }); return true; }
    if (limited(ip, p.endsWith('check') ? 30 : 120)) { send(res, 429, { error: 'Слишком часто, подожди минуту' }); return true; }
    const u = authUser(req); if (!u) { send(res, 401, { error: 'auth' }); return true; }
    const pl = await ensurePlayer(u); if (pl.banned) { send(res, 403, { banned: true }); return true; }
    const post = req.method === 'POST';
    let o;
    if (p === '/api/fcase' && !post) o = await info(u, pl);
    else if (p === '/api/fcase/open' && post) { if (testmode.get(u.id)) o = { error: 'Выключи тест-режим, чтобы открыть кейс' }; else o = await open(u, pl); }
    else if (p === '/api/fcase/check' && !post) o = await check(url.searchParams.get('u'));
    else { send(res, 405, { error: 'method' }); return true; }
    if (o.error) { send(res, 400, o); return true; }
    if (p !== '/api/fcase/check') o.state = game.pub(pl.state || game.defaultState());
    send(res, 200, o); return true;
  }
  return { init, handle, depBonus, tiers: tierOut };
};
