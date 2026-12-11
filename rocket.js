'use strict';
/* Ракета: общие раунды по времени. Точку взрыва каждого раунда знает только сервер (секрет не покидает сервер),
   игрок узнаёт её, только когда ракета уже взорвалась. Выплаты считаются по серверным часам. */
const crypto = require('node:crypto');
const WT = 6000, CT = 3800, K = 8000;
function make(secret, epoch) {
  const cache = new Map(), starts = [epoch];
  const cpOf = n => { let c = cache.get(n); if (c === undefined) { const b = crypto.createHmac('sha256', secret).update('r' + n).digest(); c = Math.max(1, Math.min(1000, .92 / (1 - b.readUIntBE(0, 6) / 281474976710656))); cache.set(n, c); if (cache.size > 5000) cache.delete(cache.keys().next().value); } return c; };
  const du = n => WT + K * Math.log(cpOf(n)) + CT;
  function round(n) {
    while (starts.length <= n) { const l = starts.length - 1; starts.push(starts[l] + du(l)); }
    const s = starts[n], cp = cpOf(n), L = s + WT;
    return { n, s, L, cp, crashAt: L + K * Math.log(cp), end: s + du(n) };
  }
  function at(now) { let n = starts.length - 1; while (round(n).end <= now) n++; while (n > 0 && starts[n] > now) n--; return round(n); }
  function info(now) {
    const r = at(now), phase = now < r.L ? 'w' : now < r.crashAt ? 'f' : 'c', hist = [];
    for (let n = r.n - (phase === 'c' ? 0 : 1); n >= 0 && hist.length < 10; n--) hist.unshift(round(n).cp);
    return { now, n: r.n, s: r.s, phase, cp: phase === 'c' ? r.cp : null, hist };
  }
  return { at, round, info, K, WT };
}
module.exports = { make };
