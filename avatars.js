'use strict';
/* Фото профиля через бота: работает и для тех, кто ещё не заходил после обновления.
   Токен бота наружу не уходит (картинку отдаёт наш сервер), а в адресе вместо Telegram ID — непрозрачный ключ. */
const crypto = require('node:crypto');
module.exports = ({ BOT_TOKEN, TG_API, fallback }) => {
  const api = (TG_API || 'https://api.telegram.org').replace(/\/+$/, '');
  const ids = new Map(), pics = new Map(), TTL = 3600e3, MAX = 500;
  const url = id => {
    if (!BOT_TOKEN) return '';
    const k = crypto.createHmac('sha256', BOT_TOKEN).update('ava:' + id).digest('hex').slice(0, 24);
    ids.set(k, String(id)); return '/ava/' + k;
  };
  const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (!r.ok && r.status !== 400) throw new Error('tg ' + r.status); return r; };
  const call = async q => (await (await get(api + '/bot' + BOT_TOKEN + '/' + q)).json()).result;
  async function load(id) { /* null — фото нет или оно скрыто */
    const list = await call('getUserProfilePhotos?limit=1&user_id=' + encodeURIComponent(id));
    const size = list && list.photos && list.photos[0] && list.photos[0][0]; /* самый маленький размер */
    if (!size) return null;
    const f = await call('getFile?file_id=' + encodeURIComponent(size.file_id));
    if (!f || !f.file_path) return null;
    const r = await get(api + '/file/bot' + BOT_TOKEN + '/' + f.file_path);
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  }
  async function handle(res, key) {
    const id = ids.get(key);
    let e = id && pics.get(id);
    if (id && (!e || Date.now() - e.t > TTL)) {
      e = { t: Date.now(), body: load(id).catch(() => { pics.delete(id); return null; }) };
      pics.set(id, e);
      if (pics.size > MAX) pics.delete(pics.keys().next().value);
    }
    const body = e && await e.body;
    if (body) { res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' }); return res.end(body); }
    const alt = id && fallback(id);
    res.writeHead(alt ? 302 : 404, alt ? { Location: alt, 'Referrer-Policy': 'no-referrer' } : {}); res.end();
  }
  return { url, handle };
};
