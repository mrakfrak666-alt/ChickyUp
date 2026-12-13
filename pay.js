'use strict';
/* Пополнение: CryptoBot, xRocket, Wallet Pay, Telegram Stars.
   Все платежи идут через таблицу pay_invoices. Зачисление идемпотентное (settle): один счёт — одно зачисление,
   неважно, пришёл вебхук, сработал опрос или оба сразу. Включается переменными окружения, без ключа способ скрыт. */
const crypto = require('crypto');

module.exports = function makePay(ctx) {
  const E = process.env, getB = ctx.getB, now = ctx.now;
  const BOT_TOKEN = ctx.BOT_TOKEN || '';
  const CB_TOKEN = E.CRYPTOBOT_TOKEN || '';
  const XR_TOKEN = E.XROCKET_TOKEN || '', XR_SECRET = E.XROCKET_WEBHOOK_SECRET || '';
  const WP_KEY = E.WALLETPAY_KEY || '';
  const PUBLIC_URL = (E.PUBLIC_URL || E.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '');
  const HOOK_ON = !!BOT_TOKEN && !!PUBLIC_URL; /* вебхук бота: /start (для глобального сообщения) и оплата звёздами */
  const STARS_ON = E.PAY_STARS === '1' && HOOK_ON;
  const GRAM_PER_TON = ctx.GRAM_PER_TON || 1;
  const MIN_C = Math.round((+E.PAY_MIN_GRAM || 1) * 100), MAX_C = Math.round((+E.PAY_MAX_GRAM || 100000) * 100);
  const TTL = Math.max(1, +E.PAY_TTL_MIN || 5) * 60; /* сколько секунд живёт неоплаченный счёт */
  const MARKUP = E.PAY_MARKUP !== undefined && E.PAY_MARKUP !== '' ? (+E.PAY_MARKUP || 0) : 0.05; /* наценка в долях: 0.05 = +5% (по умолчанию); PAY_MARKUP=0 отключает */
  const STARS_USD = +E.STARS_USD || 0.013; /* сколько долларов получает разработчик за 1 звезду */
  const SECRET = E.PAY_PATH_SECRET || crypto.createHash('sha256').update('pay|' + BOT_TOKEN + '|' + CB_TOKEN + '|' + XR_TOKEN + '|' + WP_KEY).digest('hex').slice(0, 24);
  const TG_SECRET = crypto.createHash('sha256').update('tg|' + SECRET).digest('hex').slice(0, 32);

  const CB_URL = (E.CRYPTOBOT_URL || 'https://pay.crypt.bot').replace(/\/+$/, ''), XR_URL = (E.XROCKET_URL || 'https://pay.api.xrocket.exchange').replace(/\/+$/, '');
  const WP_URL = (E.WALLETPAY_URL || 'https://pay.wallet.tg').replace(/\/+$/, ''), TG_API = (E.TG_API_URL || 'https://api.telegram.org').replace(/\/+$/, '');

  const PROV = {
    cryptobot: { name: 'CryptoBot', icon: '🤖', on: !!CB_TOKEN },
    xrocket: { name: 'xRocket', icon: '🚀', on: !!XR_TOKEN },
    wallet: { name: 'Telegram Wallet', icon: '👛', on: !!WP_KEY },
    stars: { name: 'Звёзды Telegram', icon: '⭐', on: STARS_ON },
  };
  const enabled = () => Object.keys(PROV).filter(k => PROV[k].on);

  async function jfetch(url, opt) {
    const r = await fetch(url, Object.assign({ signal: AbortSignal.timeout(12000) }, opt));
    const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch (e) { /* не JSON */ }
    return { status: r.status, json, text };
  }
  const jpost = (url, headers, body) => jfetch(url, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, headers), body: JSON.stringify(body) });
  const eq = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); };
  function deepUrl(o, depth) { /* первая https-ссылка в ответе (поле называется по-разному) */
    depth = depth || 0; if (depth > 5 || o == null) return null;
    if (typeof o === 'string') return /^https:\/\//.test(o) ? o : null;
    if (typeof o === 'object') for (const k of Object.keys(o)) { const r = deepUrl(o[k], depth + 1); if (r) return r; }
    return null;
  }
  const money = n => (Math.round(n * 100) / 100).toFixed(2);

  /* ---------- курс: сколько долларов стоит 1 Gram ---------- */
  let rate = { v: 0, t: 0 };
  async function usdPerGram() {
    if (+E.GRAM_USD > 0) return +E.GRAM_USD;
    if (rate.v && now() - rate.t < 5 * 60e3) return rate.v;
    const cbRate = async src => { const r = (await jfetch(CB_URL + '/api/getExchangeRates', { headers: { 'Crypto-Pay-API-Token': CB_TOKEN } })).json.result.filter(x => src.includes(x.source) && (x.target === 'USD' || x.target === 'USDT') && x.is_valid).map(x => +x.rate).filter(v => v > 0); return cbRate.pick(r); };
    cbRate.pick = r => { if (!r.length) throw new Error('нет курса'); return r[0]; };
    const cg = async id => +(await jfetch('https://api.coingecko.com/api/v3/simple/price?ids=' + id + '&vs_currencies=usd')).json[id].usd;
    const tries = [
      ['cryptobot', () => cbRate(['TON', 'GRAM'])],
      ['coingecko', () => cg('the-open-network')],
      ['coingecko2', () => cg('toncoin')],
      ['okx', async () => { for (const s of ['TON', 'GRAM']) { try { const v = +(await jfetch('https://www.okx.com/api/v5/market/ticker?instId=' + s + '-USDT')).json.data[0].last; if (v > 0) return v; } catch (e) { /* другой тикер */ } } throw new Error('нет'); }],
      ['binance', async () => { for (const s of ['TON', 'GRAM']) { try { const v = +(await jfetch('https://api.binance.com/api/v3/ticker/price?symbol=' + s + 'USDT')).json.price; if (v > 0) return v; } catch (e) { /* другой тикер */ } } throw new Error('нет'); }],
    ];
    const errs = [];
    for (const [nm, f] of tries) { try { const v = await f(); if (v > 0.05 && v < 1000) { rate = { v: v / GRAM_PER_TON, t: now() }; return rate.v; } errs.push(nm + ':' + v); } catch (e) { errs.push(nm + ':' + e.message); } }
    console.error('Курс Gram не получен — ' + errs.join(' | '));
    return rate.v && now() - rate.t < 60 * 60e3 ? rate.v : 0; /* старый курс живёт час, дальше — отказ */
  }

  /* ---------- зачисление ---------- */
  async function settle(id, opt) {
    opt = opt || {}; const B = getB();
    const row = (await B.batch([['SELECT * FROM pay_invoices WHERE id=?', [id]]]))[0].rows[0]; if (!row) return false;
    if (opt.expectExt && row.ext_id && String(opt.expectExt) !== String(row.ext_id)) return false;
    if (opt.minAmt != null && row.amt - opt.minAmt > 0.011) return false; /* заплатили меньше, чем в счёте */
    const up = (await B.batch([["UPDATE pay_invoices SET status='paid', paid_at=?, ext_id=COALESCE(ext_id,?) WHERE id=? AND status IN ('pending','expired')", [now(), opt.ext != null ? String(opt.ext) : null, id]]]))[0];
    if (up.changes !== 1) return false;
    const pl = await ctx.loadPlayer(row.player);
    if (pl) await ctx.creditPlayer(pl, row.coins, '💎 Пополнение · ' + PROV[row.provider].name, true);
    ctx.audit('system', 'pay-credit', row.player, { id, provider: row.provider, coins: row.coins });
    return true;
  }

  /* ---------- создание счёта ---------- */
  async function create(u, provider, coins) {
    const B = getB(), P = PROV[provider];
    if (!P || !P.on) return { error: 'Способ недоступен' };
    if (!Number.isInteger(coins) || coins < MIN_C) return { error: 'Минимум — ' + ctx.fmtG(MIN_C) + ' Gram' };
    if (coins > MAX_C) return { error: 'Максимум за раз — ' + ctx.fmtG(MAX_C) + ' Gram' };
    const pl = await ctx.ensurePlayer(u); if (pl.banned) return { banned: true };
    const cnt = (await B.batch([["SELECT COUNT(*) c FROM pay_invoices WHERE player=? AND status='pending' AND created>?", [pl.id, now() - TTL * 1000]]]))[0].rows[0].c;
    if (cnt >= 5) return { error: 'Слишком много неоплаченных счетов, оплати или подожди ' + Math.ceil(TTL / 60) + ' мин.' };
    const r = await usdPerGram(); if (!(r > 0)) return { error: 'Курс временно недоступен, попробуй позже' };
    const usd = Math.max(0.01, Math.ceil(coins / 100 * r * (1 + MARKUP) * 100 - 1e-9) / 100);
    const amt = provider === 'stars' ? Math.max(1, Math.ceil(usd / STARS_USD)) : usd;
    const id = 'P' + crypto.randomBytes(9).toString('hex');
    await B.batch([["INSERT INTO pay_invoices(id,provider,player,coins,amt,status,created) VALUES(?,?,?,?,?,'pending',?)", [id, provider, pl.id, coins, amt, now()]]]);
    try {
      const desc = 'Пополнение ' + ctx.fmtG(coins) + ' Gram';
      let url = null, ext = null;
      if (provider === 'cryptobot') {
        const j = (await jpost(CB_URL + '/api/createInvoice', { 'Crypto-Pay-API-Token': CB_TOKEN }, { currency_type: 'fiat', fiat: 'USD', amount: money(usd), accepted_assets: 'USDT,TON,BTC,ETH,LTC,USDC,TRX,BNB', description: desc, payload: id, expires_in: TTL })).json;
        if (!j || !j.ok) throw new Error('cryptobot: ' + JSON.stringify(j && j.error || j));
        url = j.result.bot_invoice_url || j.result.pay_url; ext = j.result.invoice_id;
      } else if (provider === 'xrocket') {
        const j = (await jpost(XR_URL + '/api/v1/invoices', { Authorization: 'Bearer ' + XR_TOKEN }, { priceAmount: money(usd), priceCurrency: 'USDT', clientInvoiceId: id })).json;
        const d = j && (j.data || j.result || j); ext = d && d.id != null ? d.id : null; url = deepUrl(j);
        if (!url) throw new Error('xrocket: ' + JSON.stringify(j));
      } else if (provider === 'wallet') {
        if (!/^\d{3,15}$/.test(String(pl.id))) throw new Error('wallet: нужен настоящий Telegram-пользователь');
        const j = (await jpost(WP_URL + '/wpay/store-api/v1/order', { 'Wpay-Store-Api-Key': WP_KEY, Accept: 'application/json' }, { amount: { currencyCode: 'USD', amount: money(usd) }, description: desc, externalId: id, timeoutSeconds: TTL, customerTelegramUserId: Number(pl.id), returnUrl: PUBLIC_URL || 'https://t.me/wallet', failReturnUrl: PUBLIC_URL || 'https://t.me/wallet' })).json;
        if (!j || !(j.status === 'SUCCESS' || j.status === 'ALREADY')) throw new Error('wallet: ' + JSON.stringify(j));
        url = (j.data && (j.data.payLink || j.data.directPayLink)) || deepUrl(j); ext = j.data && j.data.id != null ? j.data.id : null;
        if (!url) throw new Error('wallet: нет ссылки');
      } else if (provider === 'stars') {
        const j = (await jpost(TG_API + '/bot' + BOT_TOKEN + '/createInvoiceLink', {}, { title: 'Пополнение', description: desc, payload: id, provider_token: '', currency: 'XTR', prices: [{ label: desc, amount: amt }] })).json;
        if (!j || !j.ok) throw new Error('stars: ' + JSON.stringify(j));
        url = j.result;
      }
      await B.batch([['UPDATE pay_invoices SET url=?, ext_id=? WHERE id=?', [url, ext != null ? String(ext) : null, id]]]);
      return { ok: true, id, url, provider, usd: provider === 'stars' ? null : usd, stars: provider === 'stars' ? amt : null };
    } catch (e) {
      console.error('pay create:', e.message);
      await B.batch([["UPDATE pay_invoices SET status='failed' WHERE id=?", [id]]]);
      return { error: 'Не удалось создать счёт, попробуй позже или выбери другой способ' };
    }
  }

  /* ---------- вебхуки ---------- */
  function rawBody(req, max) {
    return new Promise((ok, no) => {
      let n = 0; const ch = [];
      req.on('data', c => { n += c.length; if (n > max) { no(new Error('too big')); req.destroy(); } else ch.push(c); });
      req.on('end', () => ok(Buffer.concat(ch).toString('utf8')));
      req.on('error', no);
    });
  }
  const hdr = (req, k) => String(req.headers[k] || '');

  async function hookCryptoBot(req, res, raw) {
    if (!CB_TOKEN) return ctx.send(res, 404, { error: 'off' });
    const sig = crypto.createHmac('sha256', crypto.createHash('sha256').update(CB_TOKEN).digest()).update(raw).digest('hex');
    if (!eq(sig, hdr(req, 'crypto-pay-api-signature'))) return ctx.send(res, 401, { error: 'sig' });
    const u = JSON.parse(raw || '{}');
    if (u.update_type === 'invoice_paid' && u.payload && u.payload.status === 'paid' && u.payload.payload) await settle(String(u.payload.payload), { expectExt: u.payload.invoice_id });
    return ctx.send(res, 200, { ok: true });
  }
  async function hookXRocket(req, res, raw) {
    if (!XR_SECRET) return ctx.send(res, 404, { error: 'off' });
    const ts = hdr(req, 'signature-timestamp');
    if (hdr(req, 'signature-version') !== 'v1' || !(Math.abs(now() - Number(ts)) < 5 * 60e3)) return ctx.send(res, 401, { error: 'ts' });
    const sig = crypto.createHmac('sha256', XR_SECRET).update(ts + '.' + raw).digest('hex');
    if (!eq(sig, hdr(req, 'signature'))) return ctx.send(res, 401, { error: 'sig' });
    const u = JSON.parse(raw || '{}'), d = u.data || {};
    if (u.type === 'invoice' && d.event === 'payment_status_changed' && d.payment && d.payment.status === 'paid' && (!d.invoice || !d.invoice.status || d.invoice.status === 'paid')) {
      let id = d.invoice && d.invoice.clientInvoiceId;
      if (!id && d.invoice && d.invoice.id) { const r = (await getB().batch([['SELECT id FROM pay_invoices WHERE provider=? AND ext_id=?', ['xrocket', String(d.invoice.id)]]]))[0].rows[0]; id = r && r.id; }
      if (id) await settle(String(id), { minAmt: d.invoice && d.invoice.priceAmount != null ? parseFloat(d.invoice.priceAmount) : null });
    }
    return ctx.send(res, 200, { ok: true });
  }
  async function hookWallet(req, res, raw, pathname) {
    if (!WP_KEY) return ctx.send(res, 404, { error: 'off' });
    const ts = hdr(req, 'walletpay-timestamp');
    const sig = crypto.createHmac('sha256', WP_KEY).update(['POST', pathname, ts, Buffer.from(raw).toString('base64')].join('.')).digest('base64');
    if (!eq(sig, hdr(req, 'walletpay-signature'))) return ctx.send(res, 401, { error: 'sig' });
    const j = JSON.parse(raw || '[]'), list = Array.isArray(j) ? j : [j];
    for (const ev of list) {
      if (!ev || ev.type !== 'ORDER_PAID' || !ev.payload || !ev.payload.externalId) continue;
      const oa = ev.payload.orderAmount || {};
      if (oa.currencyCode && oa.currencyCode !== 'USD') continue;
      await settle(String(ev.payload.externalId), { minAmt: oa.amount != null ? parseFloat(oa.amount) : null });
    }
    return ctx.send(res, 200, { ok: true });
  }
  async function hookTelegram(req, res, raw) {
    if (!HOOK_ON) return ctx.send(res, 404, { error: 'off' });
    if (!eq(hdr(req, 'x-telegram-bot-api-secret-token'), TG_SECRET)) return ctx.send(res, 401, { error: 'sig' });
    const u = JSON.parse(raw || '{}'), B = getB();
    const get = async id => (await B.batch([['SELECT * FROM pay_invoices WHERE id=?', [String(id || '')]]]))[0].rows[0];
    const msg = u.message;
    if (msg && msg.chat && msg.chat.type === 'private') await B.batch([['INSERT OR IGNORE INTO bot_users(id,created) VALUES(?,?)', [String(msg.chat.id), now()]]]);
    if (ctx.onBot && !u.pre_checkout_query && !(msg && msg.successful_payment)) { try { await ctx.onBot(u); } catch (e) { console.error('bot:', e.message); } }
    if (!STARS_ON) { /* без звёзд платёжные события не обрабатываем */ }
    else if (u.pre_checkout_query) {
      const q = u.pre_checkout_query, row = await get(q.invoice_payload);
      const good = row && row.provider === 'stars' && row.status === 'pending' && q.currency === 'XTR' && q.total_amount === row.amt && String(q.from && q.from.id) === String(row.player);
      await jpost(TG_API + '/bot' + BOT_TOKEN + '/answerPreCheckoutQuery', {}, good ? { pre_checkout_query_id: q.id, ok: true } : { pre_checkout_query_id: q.id, ok: false, error_message: 'Счёт не найден или устарел' });
    } else if (u.message && u.message.successful_payment) {
      const sp = u.message.successful_payment, row = await get(sp.invoice_payload);
      if (row && row.provider === 'stars' && sp.currency === 'XTR' && sp.total_amount === row.amt) await settle(row.id, { ext: sp.telegram_payment_charge_id });
    }
    return ctx.send(res, 200, { ok: true });
  }

  /* ---------- HTTP ---------- */
  async function handle(req, res, p, ip, url) {
    let m;
    if (req.method === 'POST' && (m = /^\/pay\/(cryptobot|xrocket|wallet|tg)\/([a-f0-9]{8,64})$/.exec(p))) {
      if (!eq(m[2], SECRET)) { ctx.send(res, 404, { error: 'no' }); return true; }
      try {
        const raw = await rawBody(req, 100 * 1024);
        if (m[1] === 'cryptobot') await hookCryptoBot(req, res, raw);
        else if (m[1] === 'xrocket') await hookXRocket(req, res, raw);
        else if (m[1] === 'wallet') await hookWallet(req, res, raw, p);
        else await hookTelegram(req, res, raw);
      } catch (e) { console.error('pay hook ' + m[1] + ':', e.message); if (!res.headersSent) ctx.send(res, 200, { ok: false }); }
      return true;
    }
    if (p === '/api/pay/info' && req.method === 'GET') {
      if (ctx.limited(ip, 900)) { ctx.send(res, 429, { error: 'rate' }); return true; }
      const u = ctx.authUser(req); if (!u) { ctx.send(res, 401, { error: 'auth' }); return true; }
      const on = enabled(), r = on.length ? await usdPerGram() : 0;
      ctx.send(res, 200, { providers: on.map(k => ({ id: k, name: PROV[k].name, icon: PROV[k].icon })), min: MIN_C, max: MAX_C, usd: r ? r * (1 + MARKUP) : 0, starsUsd: STARS_ON ? STARS_USD : 0 });
      return true;
    }
    if (p === '/api/pay/create' && req.method === 'POST') {
      if (ctx.limited(ip, 120)) { ctx.send(res, 429, { error: 'rate' }); return true; }
      const u = ctx.authUser(req); if (!u) { ctx.send(res, 401, { error: 'auth' }); return true; }
      const b = await ctx.readBody(req, 1024);
      if (ctx.testmode.get(u.id)) { ctx.send(res, 400, { error: 'Выключи тест-режим, чтобы пополнить' }); return true; }
      const r = await create(u, String(b.provider || ''), b.coins);
      ctx.send(res, r.banned ? 403 : r.error ? 400 : 200, r); return true;
    }
    return false;
  }

  /* ---------- опрос (запасной путь, если вебхук не дошёл) ---------- */
  let polling = false;
  async function poll() {
    if (polling) return; polling = true;
    try {
      const B = getB(), rows = (await B.batch([["SELECT id,provider,ext_id,created FROM pay_invoices WHERE status IN ('pending','expired') AND provider IN ('cryptobot','xrocket') AND created>? ORDER BY created DESC LIMIT 50", [now() - 3 * 3600e3]]]))[0].rows;
      const cb = rows.filter(r => r.provider === 'cryptobot' && r.ext_id);
      if (CB_TOKEN && cb.length) {
        const j = (await jfetch(CB_URL + '/api/getInvoices?invoice_ids=' + cb.map(r => r.ext_id).join(',') + '&status=paid', { headers: { 'Crypto-Pay-API-Token': CB_TOKEN } })).json;
        for (const inv of (j && j.ok && j.result && j.result.items) || []) if (inv.status === 'paid' && inv.payload) await settle(String(inv.payload), { expectExt: inv.invoice_id });
      }
      for (const r of rows.filter(x => x.provider === 'xrocket')) {
        if (!XR_TOKEN) break;
        const j = (await jfetch(XR_URL + '/api/v1/invoice?clientInvoiceId=' + encodeURIComponent(r.id), { headers: { Authorization: 'Bearer ' + XR_TOKEN } })).json;
        const d = j && (j.data || j.result || j.invoice || j);
        if (d && d.status === 'paid') await settle(r.id, {});
      }
      await B.batch([["UPDATE pay_invoices SET status='expired' WHERE status='pending' AND created<?", [now() - TTL * 1000]], ["DELETE FROM pay_invoices WHERE status='expired' AND created<?", [now() - 24 * 3600e3]]]); /* неоплаченный счёт закрывается через TTL, а через сутки удаляется */
    } catch (e) { console.error('pay poll:', e.message); }
    polling = false;
  }

  const tgApi = (method, body) => jpost(TG_API + '/bot' + BOT_TOKEN + '/' + method, {}, body);
  async function setHook() {
    if (!HOOK_ON) return console.log('Вебхук бота не ставится: нужны BOT_TOKEN и PUBLIC_URL');
    if (!STARS_ON) { /* чужой вебхук (например, конструктора ботов) не затираем */
      const cur = ((await tgApi('getWebhookInfo', {})).json || {}).result;
      if (!cur) throw new Error('getWebhookInfo не ответил');
      if (cur.url && !cur.url.startsWith(PUBLIC_URL + '/pay/tg/')) return console.log('Вебхук бота занят другим сервисом, /start не записывается');
    }
    const r = await tgApi('setWebhook', { url: PUBLIC_URL + '/pay/tg/' + SECRET, allowed_updates: ['pre_checkout_query', 'message', 'callback_query'], secret_token: TG_SECRET });
    console.log('Вебхук бота:', r.json && r.json.ok ? 'ok' : JSON.stringify(r.json));
  }

  function start() {
    setHook().catch(e => console.error('Вебхук бота:', e.message));
    if (E.PAY_STARS === '1' && !STARS_ON) console.log('Звёзды выключены: нужны BOT_TOKEN и PUBLIC_URL');
    if (!enabled().length) return;
    console.log('Пополнение: включено — ' + enabled().map(k => PROV[k].name).join(', ') + (PUBLIC_URL ? '' : ' (PUBLIC_URL не задан: вебхуки покажут шаблон адреса)'));
    setInterval(poll, +E.PAY_POLL_MS || 45000).unref();
  }

  async function adminInfo() {
    const base = (PUBLIC_URL || 'https://<адрес-сайта>') + '/pay/';
    const list = (await getB().batch([['SELECT i.id,i.provider,i.player,i.coins,i.amt,i.status,i.created,i.paid_at,p.name pname FROM pay_invoices i LEFT JOIN players p ON p.id=i.player ORDER BY i.created DESC LIMIT 60', []]]))[0].rows;
    return {
      publicUrl: PUBLIC_URL, rate: enabled().length ? await usdPerGram() : 0,
      providers: Object.keys(PROV).map(k => ({ id: k, name: PROV[k].name, on: PROV[k].on, hook: k === 'stars' ? null : base + (k === 'wallet' ? 'wallet' : k) + '/' + SECRET, note: k === 'stars' ? (E.PAY_STARS !== '1' ? 'выключено: добавь PAY_STARS=1' : STARS_ON ? 'вебхук бота ставится сам' : 'нужны BOT_TOKEN и PUBLIC_URL') : (!PROV[k].on ? 'нет ключа' : k === 'xrocket' && !XR_SECRET ? 'нет XROCKET_WEBHOOK_SECRET: вебхук не принимается, работает только проверка раз в 45 секунд' : '') })),
      list,
    };
  }

  return { handle, start, adminInfo, settle, enabled, create, usdPerGram, STARS_USD };
};
