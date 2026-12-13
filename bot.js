'use strict';
/* Чат с ботом: приветствие по /start, кнопки, пополнение прямо в чате, баланс, правила и поддержка.
   Обновления приходят из вебхука (pay.js). */
module.exports = function makeBot(ctx) {
  const E = process.env, TG = (E.TG_API_URL || 'https://api.telegram.org').replace(/\/+$/, '');
  const URL0 = (E.PUBLIC_URL || E.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '');
  const WAIT = 10 * 60e3, waiting = new Map(); /* что бот ждёт от игрока следующим сообщением */
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  async function api(method, body) {
    try {
      const r = await fetch(TG + '/bot' + ctx.BOT_TOKEN + '/' + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
      const j = await r.json(); if (!j.ok) console.error('bot ' + method + ':', j.description); return j.ok;
    } catch (e) { console.error('bot ' + method + ':', e.message); return false; }
  }
  const say = (chat, text, rows) => api('sendMessage', Object.assign({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true }, rows ? { reply_markup: { inline_keyboard: rows } } : {}));
  const cb = (text, data) => ({ text, callback_data: data });
  const app = (text, q) => ({ text, web_app: { url: URL0 + '/' + (q || '') } });
  const back = [cb('‹ Меню', 'menu')];

  const WELCOME = '<b>❄️ CHICKYUP 🎄</b>\nОткрывай. Рискуй. Забирай.\n\n<blockquote>🎁 Зимние кейсы с подарками\n🚀 Ракета с растущим множителем\n⚔️ PvP: битвы, Джекпот, Ice vs Fire\n🎰 Слоты, мины, дайсы и другое</blockquote>\n🏆 Борись за место в рейтинге\n🔥 Бонус за каждый день подряд\n\n<b>Утка уже ждёт, заходи греться 👇</b>';
  const MENU = () => [[app('❄️ Играть')], [app('⚔️ Битва кейсов', '?go=cb'), app('🎁 Кейсы', '?go=cases')], [cb('💎 Пополнить', 'pay'), cb('👤 Баланс', 'bal')], [cb('📜 Правила', 'rules'), cb('🆘 Поддержка', 'help')]];
  async function welcome(chat) {
    const ok = await api('sendPhoto', { chat_id: chat, photo: URL0 + '/welcome.jpg', caption: WELCOME, parse_mode: 'HTML', reply_markup: { inline_keyboard: MENU() } });
    if (!ok) await say(chat, WELCOME, MENU());
  }

  /* ---------- пополнение: способ -> сумма -> оплата ---------- */
  const LABEL = { ton: '💎 Gram (перевод TON)', cryptobot: '🤖 CryptoBot', xrocket: '🚀 xRocket', wallet: '👛 Telegram Wallet', stars: '⭐ Звёзды Telegram' };
  const methods = () => ['ton'].concat(ctx.PAY.enabled());
  const payMenu = chat => say(chat, '<b>Выберите способ оплаты</b>', methods().map(m => [cb(LABEL[m], 'm:' + m)]).concat([back]));
  const amounts = (chat, m) => say(chat, LABEL[m] + '\n<b>На сколько Gram пополнить?</b>', [[1, 5, 10].map(v => cb(v + ' Gram', 'a:' + m + ':' + v * 100)), [50, 100, 500].map(v => cb(v + ' Gram', 'a:' + m + ':' + v * 100)), [cb('✏️ Другая сумма', 'o:' + m)], [cb('‹ Способы оплаты', 'pay')]]);
  async function invoice(chat, from, m, coins) {
    if (ctx.testmode.get(String(from.id))) return say(chat, 'Выключи тест-режим, чтобы пополнить.', [back]);
    const u = { id: String(from.id), name: [from.first_name, from.last_name].filter(Boolean).join(' '), username: from.username || '' };
    const other = [cb('‹ Способы оплаты', 'pay')];
    if (m === 'ton') {
      const pl = await ctx.ensurePlayer(u); if (pl.banned) return;
      const ton = Math.ceil(coins / 100 / ctx.GRAM_PER_TON * 1e9 - 1e-6) / 1e9;
      if (ton < ctx.MIN_TON) return say(chat, 'Минимум — ' + ctx.MIN_TON + ' TON.', [other]);
      const comment = 'CUP-' + u.id;
      return say(chat, '<b>Переведите ' + ton + ' TON</b> — получите ' + ctx.fmtG(coins) + ' Gram\n\nАдрес (нажмите, чтобы скопировать):\n<code>' + ctx.DEP_ADDR + '</code>\n\nКомментарий:\n<code>' + comment + '</code>\n\n⚠️ Без комментария платёж не зачислится сам.\nКак только перевод придёт, я напишу.',
        [[{ text: 'Оплатить в Tonkeeper', url: 'https://app.tonkeeper.com/transfer/' + ctx.DEP_ADDR + '?amount=' + Math.round(ton * 1e9) + '&text=' + comment }], other]);
    }
    const r = await ctx.PAY.create(u, m, coins);
    if (r.banned) return;
    if (r.error) return say(chat, esc(r.error), [other]);
    const price = r.stars ? r.stars + ' ⭐' : '$' + r.usd.toFixed(2);
    return say(chat, '<b>Счёт на ' + ctx.fmtG(coins) + ' Gram</b>\nК оплате: ' + price + '\n\nПосле оплаты монеты зачислятся сами.', [[{ text: 'Оплатить ' + price, url: r.url }], other]);
  }
  const notifyDeposit = (id, coins) => /^\d+$/.test(id) ? say(id, '✅ <b>Зачислено ' + ctx.fmtG(coins) + ' Gram</b>\nУдачной игры!', [[app('❄️ Играть')], back]) : null;

  /* ---------- баланс, правила, поддержка ---------- */
  async function balance(chat, from) {
    const pl = await ctx.loadPlayer(String(from.id)), st = (pl && pl.state) || {};
    return say(chat, '👤 <b>Баланс: ' + ctx.fmtG(st.b || 0) + ' Gram</b>' + (st.wg > 0 ? '\nОсталось отыграть перед выводом: ' + ctx.fmtG(st.wg) + ' Gram' : ''), [[cb('💎 Пополнить', 'pay'), app('❄️ Играть')], back]);
  }
  const rules = chat => say(chat, '📜 <b>Коротко о правилах</b>\n\n• Пополнение: перевод TON и другие способы из меню\n• Перед выводом пополнение нужно отыграть: сделать ставки на всю пополненную сумму\n• Минимум вывода: ' + ctx.fmtG(ctx.WD_MIN) + ' Gram\n• Вывод: в игре, кнопка «+» → «Вывод». Заявки обрабатываются вручную', [back]);
  /* вопрос сохраняется во вкладку «Поддержка» админки; админам в Telegram приходит копия, на неё можно ответить reply */
  const flood = new Map();
  async function toSupport(chat, from, msg) {
    const t = Date.now(), f = (flood.get(chat) || []).filter(x => t - x < WAIT);
    if (f.length >= 20) return say(chat, 'Слишком много сообщений подряд. Подожди немного.', [back]);
    flood.set(chat, f.concat(t));
    const text = msg.text.trim().slice(0, 3500), name = [from.first_name, from.last_name].filter(Boolean).join(' ');
    try { await ctx.SUP.add(from.id, 'in', text, name, from.username); }
    catch (e) { console.error('support:', e.message); return say(chat, 'Не получилось отправить, попробуй позже.', [back]); }
    const head = '🆘 Вопрос от ' + esc(from.first_name || '') + (from.username ? ' @' + esc(from.username) : '') + '\nID: <code>' + from.id + '</code>\n\n' + esc(text.slice(0, 1500)) + '\n\n<i>Ответь на это сообщение (reply) или открой админку → «Поддержка».</i>';
    for (const a of ctx.ADMIN_IDS) await say(a, head);
    waiting.set(chat, { k: 'help', t }); /* можно дописать следом, как в обычном чате */
    return say(chat, '✅ Вопрос отправлен. Ответ придёт сюда.', [back]);
  }
  /* ответ админа игроку (из админки или reply в Telegram) */
  async function answer(id, text) {
    if (!(await say(id, '💬 <b>Поддержка:</b>\n' + esc(text), [[cb('✍️ Ответить', 'help')], back]))) return false;
    try { await ctx.SUP.add(id, 'out', text); await ctx.SUP.seen(id); } catch (e) { console.error('support:', e.message); }
    return true;
  }

  async function update(u) {
    const q = u.callback_query;
    if (q) {
      await api('answerCallbackQuery', { callback_query_id: q.id });
      if (!q.message || q.message.chat.type !== 'private') return;
      const chat = q.message.chat.id, [a, m, v] = String(q.data || '').split(':');
      waiting.delete(chat);
      if (a === 'menu') return welcome(chat);
      if (a === 'pay') return payMenu(chat);
      if (a === 'bal') return balance(chat, q.from);
      if (a === 'rules') return rules(chat);
      if (a === 'help') { waiting.set(chat, { k: 'help', t: Date.now() }); return say(chat, '🆘 Напиши вопрос одним сообщением.', [back]); }
      if (!methods().includes(m)) return payMenu(chat);
      if (a === 'm') return amounts(chat, m);
      if (a === 'o') { waiting.set(chat, { k: 'sum', m, t: Date.now() }); return say(chat, 'Напиши сумму в Gram, например <b>25</b>.', [back]); }
      if (a === 'a' && /^\d{1,9}$/.test(v || '')) return invoice(chat, q.from, m, +v);
      return;
    }
    const msg = u.message;
    if (!msg || !msg.text || !msg.chat || msg.chat.type !== 'private' || !msg.from) return;
    const chat = msg.chat.id, text = msg.text.trim();
    /* ответ админа игроку через reply */
    const ref = msg.reply_to_message;
    if (ref && ctx.ADMIN_IDS.includes(String(msg.from.id)) && ref.from && ref.from.is_bot && /^🆘 Вопрос от/.test(ref.text || '')) {
      const id = (/\nID: (\d+)\n/.exec(ref.text) || [])[1];
      if (id) return say(chat, (await answer(id, text)) ? '✅ Отправлено.' : 'Не доставлено: игрок мог заблокировать бота.');
    }
    const w = waiting.get(chat); waiting.delete(chat);
    if (/^\/start r\d{1,20}$/.test(text) && ctx.refStart) { try { await ctx.refStart(String(msg.from.id), text.slice(8)); } catch (e) { console.error('ref', e.message); } }
    if (/^\/(start|menu)\b/.test(text)) return welcome(chat);
    if (/^\/pay\b/.test(text)) return payMenu(chat);
    if (!w || Date.now() - w.t > WAIT) return say(chat, 'Нажми /start, чтобы открыть меню.');
    if (w.k === 'help') return toSupport(chat, msg.from, msg);
    const n = Number(text.replace(',', '.'));
    if (!/^\d{1,7}([.,]\d{1,2})?$/.test(text) || !(n > 0)) { waiting.set(chat, w); return say(chat, 'Нужно число, например <b>25</b>.', [back]); }
    return invoice(chat, msg.from, w.m, Math.round(n * 100));
  }

  /* оформление бота: «Что умеет этот бот?», «О боте», команды и кнопка «Играть» у поля ввода. Язык игрока выбирает сам Telegram */
  const LOOK = {
    ru: { d: '❄️ ChickyUp — игра прямо в Telegram.\n\n🎁 Зимние кейсы с NFT-подарками\n🚀 Ракета, слоты, мины, дайсы\n⚔️ Битвы кейсов и PvP с другими игроками\n👥 Приглашай друзей и получай процент с их пополнений\n🔥 Бонус за каждый день подряд\n\nНажми «Старт», и утка встретит тебя в игре 🐥',
      s: 'Кейсы с NFT-подарками, ракета, слоты и PvP. Открывай, рискуй, забирай 🎁', c: [['start', 'Меню'], ['pay', 'Пополнить']] },
    uk: { d: '❄️ ChickyUp — гра прямо в Telegram.\n\n🎁 Зимові кейси з NFT-подарунками\n🚀 Ракета, слоти, міни, кубики\n⚔️ Битви кейсів і PvP з іншими гравцями\n👥 Запрошуй друзів і отримуй відсоток з їхніх поповнень\n🔥 Бонус за кожен день поспіль\n\nНатисни «Старт», і качка зустріне тебе в грі 🐥',
      s: 'Кейси з NFT-подарунками, ракета, слоти і PvP. Відкривай, ризикуй, забирай 🎁', c: [['start', 'Меню'], ['pay', 'Поповнити']] },
    en: { d: '❄️ ChickyUp — a game right inside Telegram.\n\n🎁 Winter cases with NFT gifts\n🚀 Rocket, slots, mines, dice\n⚔️ Case battles and PvP with other players\n👥 Invite friends and earn a share of their top-ups\n🔥 A bonus for every day in a row\n\nPress Start and the duck will meet you in the game 🐥',
      s: 'NFT gift cases, rocket, slots and PvP. Open, risk, win 🎁', c: [['start', 'Menu'], ['pay', 'Top up']] },
  };
  async function look() {
    for (const [lang, t] of Object.entries(LOOK)) {
      const lc = lang === 'en' ? {} : { language_code: lang }; /* английский — для всех остальных языков */
      await api('setMyDescription', Object.assign({ description: t.d }, lc));
      await api('setMyShortDescription', Object.assign({ short_description: t.s }, lc));
      await api('setMyCommands', Object.assign({ commands: t.c.map(([command, description]) => ({ command, description })) }, lc));
    }
    if (URL0) await api('setChatMenuButton', { menu_button: { type: 'web_app', text: '❄️ ChickyUp', web_app: { url: URL0 + '/' } } });
  }
  const start = () => { if (ctx.BOT_TOKEN) look().catch(e => console.error('bot look:', e.message)); };
  return { update, notifyDeposit, answer, start };
};
