'use strict';
/* Общие комнаты (джекпот и Ice vs Fire): раунды идут по времени, ставки реальных игроков видят все,
   недостающую массовку добавляют боты. Победителя выбирает сервер сразу после закрытия ставок. */
const crypto = require('node:crypto');
const rnd = () => crypto.randomInt(0, 140737488355328) / 140737488355328;
const ri = (a, b) => a + crypto.randomInt(0, b - a + 1);
const CFG = { jp: { bet: 15000, spin: 9500 }, pv: { bet: 10000, spin: 11000 } };
const BOTS = ['Ice БОТ', 'Fire БОТ', 'Лис БОТ', 'Мороз БОТ', 'Aryan БОТ', 'NBX БОТ', 'Pasha БОТ', 'Vlad БОТ'];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(0, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clean = n => (String(n || '').trim().split(/\s+/)[0] || 'Игрок').replace(/[<>&"']/g, '').slice(0, 12) || 'Игрок';

function make(epoch) {
  const rooms = new Map();
  const per = g => CFG[g].bet + CFG[g].spin;
  const rno = (g, now) => Math.max(0, Math.floor((now - epoch) / per(g)));
  function get(g, n) {
    const k = g + ':' + n; let r = rooms.get(k); if (r) return r;
    r = { g, n, start: epoch + n * per(g), bets: new Map(), bots: [], ups: [], done: false, res: null };
    if (g === 'jp') {
      shuffle(BOTS).slice(0, 4).forEach(nm => r.bots.push({ n: nm, base: ri(1000, 11000) }));
      for (let t = 1; t <= 14; t++) if (rnd() < .5) r.ups.push({ t: t * 1000, i: crypto.randomInt(0, 4), amt: ri(500, 4500) });
    } else {
      BOTS.forEach((nm, i) => r.bots.push({ n: nm, base: ri(500, 6500), side: i === 0 ? 'ice' : i === 1 ? 'fire' : (crypto.randomInt(0, 2) ? 'ice' : 'fire') }));
      for (let t = 1; t <= 9; t++) if (rnd() < .7) r.ups.push({ t: t * 1000, i: crypto.randomInt(0, 8), amt: ri(300, 4300) });
    }
    rooms.set(k, r);
    for (const [kk, v] of rooms) if (v.g === g && v.n < n - 4) rooms.delete(kk);
    return r;
  }
  function entries(r, e) { /* список участников на момент e мс от старта */
    const L = r.bots.map((b, i) => ({ n: b.n, side: b.side, amt: b.base + r.ups.filter(u => u.i === i && u.t <= e).reduce((a, u) => a + u.amt, 0), pid: null }));
    for (const [pid, b] of r.bets) L.push({ n: b.name, side: b.side, amt: b.amt, pid });
    return L;
  }
  function bet(g, pid, name, amt, now, side, prev) {
    const n = rno(g, now), r = get(g, n), el = now - r.start;
    if (el >= CFG[g].bet) return { error: 'Ставки закрыты, дождись следующего раунда' };
    let b = r.bets.get(pid);
    if (!b && prev > 0) { b = { name: clean(name), amt: prev, side }; r.bets.set(pid, b); } /* ставка пережила перезапуск сервера */
    if (b && g === 'pv' && b.side !== side) return { error: 'Нельзя ставить на обе стороны' };
    if (!b) { b = { name: clean(name), amt: 0, side }; r.bets.set(pid, b); }
    b.amt += amt; return { n };
  }
  function result(r) {
    if (r.res) return r.res;
    const L = entries(r, CFG[r.g].bet), t = L.reduce((a, x) => a + x.amt, 0);
    if (r.g === 'jp') {
      let q = rnd() * t, wi = 0; for (let i = 0; i < L.length; i++) { if (q < L[i].amt) { wi = i; break; } q -= L[i].amt; }
      r.res = { L, wi, pot: t, pr: Math.floor(t * .85) };
    } else {
      const ice = L.filter(x => x.side === 'ice').reduce((a, x) => a + x.amt, 0), fire = t - ice;
      r.res = { L, ice, fire, w: rnd() < ice / t ? 'ice' : 'fire', t };
    }
    return r.res;
  }
  function payout(r, pid) {
    const R = result(r), b = r.bets.get(pid); if (!b) return 0;
    if (r.g === 'jp') return R.L[R.wi].pid === pid ? R.pr : 0;
    return b.side === R.w ? Math.floor(b.amt / R[R.w] * R.t * .85) : 0;
  }
  function view(g, now, pid, photoOf) {
    const n = rno(g, now), r = get(g, n), el = now - r.start, closed = el >= CFG[g].bet, e = Math.min(el, CFG[g].bet);
    const L = closed ? result(r).L : entries(r, e), me = L.map(x => ({ n: x.n, side: x.side, amt: x.amt, me: !!pid && x.pid === pid, p: x.pid && photoOf ? photoOf(x.pid) : '' }));
    const o = { r: n, now, phase: closed ? 'r' : 'b', left: closed ? per(g) - el : CFG[g].bet - el, list: me };
    const b = r.bets.get(pid), pv = g === 'pv';
    if (pv) { const ice = L.filter(x => x.side === 'ice').reduce((a, x) => a + x.amt, 0); o.ice = ice; o.fire = L.reduce((a, x) => a + x.amt, 0) - ice; }
    if (closed) { const R = result(r); if (pv) o.w = R.w; else { o.wi = R.wi; o.pot = R.pot; } }
    if (b) o.mine = { side: b.side, amt: b.amt, win: closed ? payout(r, pid) : 0 };
    return o;
  }
  /* выплаты раунда — отдаются один раз */
  function settleList(g, n) {
    const r = rooms.get(g + ':' + n); if (!r || r.done) return [];
    r.done = true; return [...r.bets.entries()].map(([pid, b]) => ({ pid, win: payout(r, pid), amt: b.amt }));
  }
  const closedNow = (g, n, now) => now - (epoch + n * per(g)) >= CFG[g].bet;
  return { rno, bet, view, settleList, closedNow, CFG, per };
}
module.exports = { make };
