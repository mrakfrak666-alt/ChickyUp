'use strict';
/* Приглашение друзей и задание «@бот в нике».
   Друзья: ссылка t.me/<бот>?start=r<id> или личный промокод. Пригласивший получает REF_PCT% от пополнений друга
   в копилку, забрать можно от REF_MIN. Задание: 1) имя и описание с @ботом (бот проверяет через getChat),
   2) держать 24 часа, 3) забрать награду в течение 10 часов. Потом круг повторяется. */
module.exports = function makeRef(ctx) {
  const E = process.env, TG = (E.TG_API_URL || 'https://api.telegram.org').replace(/\/+$/, '');
  const REF_PCT = E.REF_PCT !== undefined ? +E.REF_PCT : 10;
  const REF_MIN = +E.REF_MIN || 10; /* 0,1 Gram */
  const NICK_COINS = +E.NICK_COINS || 5; /* 0,05 Gram в день */
  const NICK_COINS_PREMIUM = +E.NICK_COINS_PREMIUM || 15; /* 0,15 Gram в день с Telegram Premium */
  const HOLD = 24 * 3600e3, WINDOW = 10 * 3600e3;
  let BOT_NAME = E.BOT_USERNAME || 'ChickUp_Bot';
  const B = () => ctx.getB();
  ctx.say = (chat, text) => ctx.BOT_TOKEN ? fetch(TG + '/bot' + ctx.BOT_TOKEN + '/sendMessage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML' }), signal: AbortSignal.timeout(8000) }).catch(() => {}) : null;
  const q = async (sql, args) => (await B().batch([[sql, args || []]]))[0];

  const SCHEMA = [
    'CREATE TABLE IF NOT EXISTS referrals(player TEXT PRIMARY KEY, ref TEXT NOT NULL, created INTEGER NOT NULL, via TEXT)',
    'CREATE INDEX IF NOT EXISTS referrals_ref ON referrals(ref, created)',
    'CREATE TABLE IF NOT EXISTS ref_income(player TEXT PRIMARY KEY, pending INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0)',
    'CREATE TABLE IF NOT EXISTS nick_task(player TEXT PRIMARY KEY, stage INTEGER NOT NULL DEFAULT 1, since INTEGER, passed INTEGER NOT NULL DEFAULT 0, claims INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0)',
  ];
  async function init() {
    await B().batch(SCHEMA.map(s => [s, []]));
    if (ctx.BOT_TOKEN && !E.BOT_USERNAME) {
      try { const j = await (await fetch(TG + '/bot' + ctx.BOT_TOKEN + '/getMe', { signal: AbortSignal.timeout(8000) })).json(); if (j.ok && j.result.username) BOT_NAME = j.result.username; } catch (e) { /* остаётся имя по умолчанию */ }
    }
  }
  const tag = () => '@' + BOT_NAME;
  const codeOf = id => /^\d{1,20}$/.test(id) ? 'CU' + BigInt(id).toString(36).toUpperCase() : '';
  const idOfCode = c => { const m = /^CU([0-9A-Z]{1,14})$/.exec(String(c || '').toUpperCase()); if (!m) return ''; let n = 0n; for (const ch of m[1].toLowerCase()) n = n * 36n + BigInt(parseInt(ch, 36)); return String(n); };
  const link = id => 'https://t.me/' + BOT_NAME + '?start=r' + id;

  /* привязка друга. Только новичок (ещё не заходил в игру) и не сам к себе.
     Через промокод можно привязаться и позже, но только если пополнений ещё не было. */
  async function bind(player, ref, via) {
    player = String(player); ref = String(ref || '');
    if (!/^\d{1,20}$/.test(ref) || ref === player) return { error: 'Нельзя пригласить самого себя' };
    if (!(await q('SELECT 1 FROM players WHERE id=?', [ref])).rows.length) return { error: 'Промокод не найден' };
    if ((await q('SELECT 1 FROM referrals WHERE player=?', [player])).rows.length) return { error: 'Тебя уже пригласил другой игрок' };
    if ((await q('SELECT 1 FROM referrals WHERE player=? AND ref=?', [ref, player])).rows.length) return { error: 'Этот игрок — твой друг, пригласить друг друга нельзя' };
    if (via === 'start') { if ((await q('SELECT 1 FROM players WHERE id=?', [player])).rows.length) return { error: 'old' }; }
    else if ((await q("SELECT 1 FROM deposits WHERE player=? AND status='credited' UNION ALL SELECT 1 FROM pay_invoices WHERE player=? AND status='paid' LIMIT 1", [player, player])).rows.length) return { error: 'Промокод друга можно ввести только до первого пополнения' };
    const r = await q('INSERT OR IGNORE INTO referrals(player,ref,created,via) VALUES(?,?,?,?)', [player, ref, Date.now(), via]);
    if (!r.changes) return { error: 'Тебя уже пригласил другой игрок' };
    ctx.say(ref, '🎉 <b>У тебя новый друг!</b>\nТеперь ты получаешь ' + REF_PCT + '% от его пополнений.');
    return { ok: true };
  }
  /* пополнение друга: часть уходит в копилку пригласившего */
  async function onDeposit(player, coins) {
    if (!(REF_PCT > 0)) return;
    const r = (await q('SELECT ref FROM referrals WHERE player=?', [String(player)])).rows[0]; if (!r) return;
    const pct = REF_PCT + ((await ctx.ckOf(ref)) >= 100000 ? 2 : 0); /* Silver: +2% */
    const add = Math.floor(coins * pct / 100); if (add <= 0) return;
    await q('INSERT INTO ref_income(player,pending,total) VALUES(?,?,?) ON CONFLICT(player) DO UPDATE SET pending=pending+excluded.pending, total=total+excluded.total', [r.ref, add, add]);
  }

  async function refInfo(id) {
    const r = await B().batch([
      ['SELECT COUNT(*) n, COALESCE(SUM(CASE WHEN (EXISTS(SELECT 1 FROM deposits d WHERE d.player=r.player AND d.status=\'credited\') OR EXISTS(SELECT 1 FROM pay_invoices i WHERE i.player=r.player AND i.status=\'paid\')) THEN 1 ELSE 0 END),0) p FROM referrals r WHERE r.ref=?', [id]],
      ['SELECT pending,total FROM ref_income WHERE player=?', [id]],
      ['SELECT r.player id, r.created, p.name, p.username, CASE WHEN (EXISTS(SELECT 1 FROM deposits d WHERE d.player=r.player AND d.status=\'credited\') OR EXISTS(SELECT 1 FROM pay_invoices i WHERE i.player=r.player AND i.status=\'paid\')) THEN 1 ELSE 0 END paid FROM referrals r LEFT JOIN players p ON p.id=r.player WHERE r.ref=? ORDER BY r.created DESC LIMIT 50', [id]],
    ]);
    const inc = r[1].rows[0] || { pending: 0, total: 0 };
    return { link: link(id), code: codeOf(id), friends: r[0].rows[0].n, paid: r[0].rows[0].p, earned: inc.total, pending: inc.pending, min: REF_MIN, pct: REF_PCT,
      list: r[2].rows.map(x => ({ name: x.name || 'Игрок', username: x.username || '', created: x.created, paid: !!x.paid, ava: ctx.picOf(x.id) })) };
  }
  async function refClaim(pl) {
    const row = (await q('SELECT pending FROM ref_income WHERE player=?', [pl.id])).rows[0];
    const c = row ? row.pending : 0;
    if (c < REF_MIN) return { error: 'Забрать можно от ' + ctx.fmtG(REF_MIN) + ' Gram' };
    const u = await q('UPDATE ref_income SET pending=pending-? WHERE player=? AND pending>=?', [c, pl.id, c]);
    if (!u.changes) return { error: 'Попробуй ещё раз' };
    await ctx.creditPlayer(pl, c, '👥 Доход с друзей', false, true);
    ctx.audit(pl.id, 'ref-claim', pl.id, { coins: c });
    return { ok: true, coins: c };
  }

  /* ---------- задание с ником ---------- */
  async function verify(id) {
    if (!ctx.BOT_TOKEN) return { ok: true }; /* тестовый режим без бота */
    let j;
    try { j = await (await fetch(TG + '/bot' + ctx.BOT_TOKEN + '/getChat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: id }), signal: AbortSignal.timeout(8000) })).json(); }
    catch (e) { return { error: 'Telegram не ответил, попробуй ещё раз' }; }
    if (!j.ok) return { error: 'Сначала открой ' + tag() + ' и нажми «Старт», потом проверь снова' };
    const t = tag().toLowerCase(), c = j.result || {}, name = ((c.first_name || '') + ' ' + (c.last_name || '')).toLowerCase();
    if (!name.includes(t)) return { error: 'В имени или фамилии нет ' + tag() };
    if (typeof c.bio !== 'string') return { error: 'Не видно описания: Настройки Telegram → Конфиденциальность → «О себе» → «Все»' };
    if (!c.bio.toLowerCase().includes(t)) return { error: 'В описании (био) нет ' + tag() };
    return { ok: true };
  }
  async function row(id) {
    let r = (await q('SELECT * FROM nick_task WHERE player=?', [id])).rows[0];
    if (!r) r = { player: id, stage: 1, since: null, passed: 0, claims: 0, total: 0 };
    if (r.stage === 3 && Date.now() > r.since + HOLD + WINDOW) { r.stage = 1; r.since = null; await save(r); } /* не успел забрать */
    return r;
  }
  const save = r => q('INSERT INTO nick_task(player,stage,since,passed,claims,total) VALUES(?,?,?,?,?,?) ON CONFLICT(player) DO UPDATE SET stage=excluded.stage, since=excluded.since, passed=excluded.passed, claims=excluded.claims, total=excluded.total', [r.player, r.stage, r.since, r.passed, r.claims, r.total]);
  const nickOut = (r, premium) => ({ tag: tag(), bio: 'вывел нфт в ' + tag(), stage: r.stage, since: r.since, readyAt: r.since ? r.since + HOLD : null, until: r.since ? r.since + HOLD + WINDOW : null, now: Date.now(),
    reward: premium ? NICK_COINS_PREMIUM : NICK_COINS, premium: !!premium, base: NICK_COINS, prem: NICK_COINS_PREMIUM, claims: r.claims, total: r.total, windowH: WINDOW / 3600e3 });
  async function nickInfo(u) { return nickOut(await row(u.id), u.premium); }
  async function nickCheck(u) {
    const r = await row(u.id);
    if (r.stage === 2 && Date.now() < r.since + HOLD) return { error: 'Ещё рано: проверка откроется, когда таймер дойдёт до нуля', info: nickOut(r, u.premium) };
    if (r.stage === 3) return { info: nickOut(r, u.premium) };
    const v = await verify(u.id);
    if (v.error) { if (r.stage === 2) { r.stage = 1; r.since = null; await save(r); } return { error: v.error, info: nickOut(r, u.premium) }; }
    if (r.stage === 1) { r.stage = 2; r.since = Date.now(); }
    else { r.stage = 3; r.passed = 1; }
    await save(r);
    return { ok: true, info: nickOut(r, u.premium) };
  }
  async function nickClaim(u, pl) {
    const r = await row(u.id);
    if (r.stage !== 3) return { error: r.stage === 1 ? 'Время на сбор вышло, начни заново' : 'Награда ещё не готова', info: nickOut(r, u.premium) };
    const v = await verify(u.id);
    if (v.error) { r.stage = 1; r.since = null; await save(r); return { error: v.error, info: nickOut(r, u.premium) }; }
    const c = u.premium ? NICK_COINS_PREMIUM : NICK_COINS;
    r.stage = 2; r.since = Date.now(); r.claims++; r.total += c;
    const w = await q('UPDATE nick_task SET stage=2, since=?, claims=claims+1, total=total+? WHERE player=? AND stage=3', [r.since, c, u.id]);
    if (!w.changes) return { error: 'Попробуй ещё раз', info: nickOut(await row(u.id), u.premium) };
    await ctx.creditPlayer(pl, c, '✈️ Задание ' + tag(), false, true);
    ctx.audit(pl.id, 'nick-claim', pl.id, { coins: c });
    return { ok: true, coins: c, info: nickOut(r, u.premium) };
  }

  /* ---------- маршруты ---------- */
  async function handle(req, res, p, ip) {
    const { send, authUser, limited, ensurePlayer, testmode, game } = ctx;
    if (!['/api/ref', '/api/ref/claim', '/api/nick', '/api/nick/check', '/api/nick/claim'].includes(p)) return false;
    if (limited(ip, p.endsWith('check') ? 20 : 120)) { send(res, 429, { error: 'Слишком часто, подожди минуту' }); return true; }
    const u = authUser(req); if (!u) { send(res, 401, { error: 'auth' }); return true; }
    const pl = await ensurePlayer(u); if (pl.banned) { send(res, 403, { banned: true }); return true; }
    const post = req.method === 'POST';
    if (post && testmode.get(u.id) && /claim$/.test(p)) { send(res, 400, { error: 'Выключи тест-режим, чтобы забрать награду' }); return true; }
    let out;
    if (p === '/api/ref' && !post) out = await refInfo(pl.id);
    else if (p === '/api/ref/claim' && post) { out = await refClaim(pl); if (out.ok) Object.assign(out, await refInfo(pl.id), { state: game.pub(pl.state) }); }
    else if (p === '/api/nick' && !post) out = await nickInfo(u);
    else if (p === '/api/nick/check' && post) out = await nickCheck(u);
    else if (p === '/api/nick/claim' && post) { out = await nickClaim(u, pl); if (out.ok) out.state = game.pub(pl.state); }
    else { send(res, 405, { error: 'method' }); return true; }
    send(res, out.error && !out.info ? 400 : 200, out); return true;
  }
  return { init, handle, bind, onDeposit, idOfCode, codeOf, link, say: (c, t) => ctx.say(c, t) };
};
