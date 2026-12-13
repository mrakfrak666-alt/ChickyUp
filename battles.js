'use strict';
/* Лобби битвы кейсов: настоящие игроки + боты по приглашению создателя.
   Лобби живут в памяти сервера. Ставка списывается при входе и помечается в сохранении (st.cbw):
   если лобби пропало (перезапуск сервера, истекло время), ставка возвращается (см. reconcile в game.js). */
const crypto = require('node:crypto');
const TTL = 10 * 60e3, KEEP = 3 * 60e3, MAX_OPEN = 60;
const BOTS = ['Ice БОТ', 'Fire БОТ', 'Лис БОТ', 'Мороз БОТ', 'Aryan БОТ', 'NBX БОТ', 'Pasha БОТ', 'Vlad БОТ'];
const clean = n => (String(n || '').trim().split(/\s+/)[0] || 'Игрок').replace(/[<>&"']/g, '').slice(0, 12) || 'Игрок';

function make() {
  const open = new Map(), done = new Map(); /* done: pid -> последняя сыгранная битва */
  const has = id => open.has(id);
  const of = pid => { for (const l of open.values()) if (l.seats.some(s => s.pid === pid)) return l; return null; };
  function create(pid, name, S, size, now) { /* S = { cs, r, p } из game.js */
    if (open.size >= MAX_OPEN) return null;
    const l = { id: crypto.randomBytes(8).toString('hex'), cs: S.cs, r: S.r, p: S.p, size, t: now, seats: [{ pid, n: clean(name) }] };
    open.set(l.id, l); done.delete(pid); return l;
  }
  const get = id => open.get(id) || null;
  const full = l => l.seats.length >= l.size;
  function join(l, pid, name) { l.seats.push({ pid, n: clean(name) }); done.delete(pid); }
  function addBot(l) {
    const free = BOTS.filter(n => !l.seats.some(s => s.n === n));
    l.seats.push({ pid: null, n: free[crypto.randomInt(0, free.length)] });
  }
  const remove = id => open.delete(id);
  const leave = (l, pid) => { l.seats = l.seats.filter(s => s.pid !== pid); };
  function finish(l, d, w, now) { open.delete(l.id); l.seats.forEach(s => { if (s.pid) done.set(s.pid, { l, d, w, t: now }); }); }
  function sweep(now) {
    for (const [id, l] of open) if (now - l.t > TTL && !l.starting) open.delete(id);
    for (const [pid, x] of done) if (now - x.t > KEEP) done.delete(pid);
    return [...open.values()].filter(l => full(l) && !l.starting); /* полные, но не запущенные (была ошибка базы) */
  }
  function view(pid, now, photoOf) {
    const seat = s => ({ n: s.n, bot: !s.pid, me: s.pid === pid, p: s.pid && photoOf ? photoOf(s.pid) : '' });
    const pack = l => ({ id: l.id, cs: l.cs, size: l.size, p: l.p, seats: l.seats.map(seat), owner: l.seats[0].pid === pid, left: Math.max(0, TTL - (now - l.t)) });
    const mine = of(pid), o = { mine: mine ? pack(mine) : null, open: [...open.values()].filter(l => l !== mine && !full(l)).map(pack), game: null };
    const x = done.get(pid);
    if (!mine && x && now - x.t <= KEEP) { /* для зрителя его ряд всегда первый */
      const me = x.l.seats.findIndex(s => s.pid === pid), order = [me].concat(x.l.seats.map((_, i) => i).filter(i => i !== me));
      o.game = { id: x.l.id, cs: x.l.cs, r: x.l.r, p: x.l.p, d: order.map(i => x.d[i]), w: order.indexOf(x.w), seats: order.map(i => seat(x.l.seats[i])) };
    }
    return o;
  }
  return { has, of, get, create, full, join, addBot, remove, leave, finish, sweep, view };
}
module.exports = { make };
