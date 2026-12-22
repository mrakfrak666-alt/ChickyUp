'use strict';
/* Серверная логика игры. Баланс, подарки и результаты считает ТОЛЬКО сервер. Данные (подарки, цены, шансы) сняты с игры в gamedata.json. */
const crypto = require('node:crypto');
const D = require('./gamedata.json');
const NF = D.NF, NT = D.NT, CASES = D.CASES;
const rnd = () => crypto.randomInt(0, 140737488355328) / 140737488355328; /* равномерное число [0,1) от криптографического генератора */
const cv = k => NF[k] ? Math.round(NF[k][1] * 100) : 0;
const fmt = n => (Math.floor(n) / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nm = k => '[nft:' + k + '] ' + NF[k][0];

function pk() { const r = rnd() * NT; let a = 0; for (let i = 0; i < NF.length; i++) { a += NF[i][2]; if (r < a) return i; } return 4; }
function pkc(i) { /* -1 = «пусто» (у кейсов с таблицей шансов CASES[i][5] = [[вероятность, [подарки]], ...]) */
  const TB = CASES[i] && CASES[i][5];
  if (TB) { let r = rnd(); for (const [p, L] of TB) { if (r < p) { let T = 0; L.forEach(k => { T += NF[k][2]; }); let q = rnd() * T; for (const k of L) { q -= NF[k][2]; if (q < 0) return k; } return L[0]; } r -= p; } return -1; }
  const E = CASES[i] && CASES[i][3];
  if (E) { let T = 0; E.forEach(k => { T += NF[k][2]; }); let q = rnd() * T; for (const k of E) { q -= NF[k][2]; if (q < 0) return k; } return E[0]; }
  return pk();
}

function defaultState() { return { b: 0, tc: 0, tb: 0, cd: {}, bn: 0, g: {}, h: [], sn: {}, pd: null, pu: null, v2: 1, v3: 1, srv: 1 }; }
/* приводим любое сохранение к безопасному виду (одноразовый импорт старого сохранения при переходе на серверный расчёт) */
function normalize(st) {
  if (!st || typeof st !== 'object' || Array.isArray(st)) return defaultState();
  const n = +st.b; st.b = Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  if (!st.g || typeof st.g !== 'object' || Array.isArray(st.g)) st.g = {};
  if (!Array.isArray(st.h)) st.h = [];
  if (!st.sn || typeof st.sn !== 'object' || Array.isArray(st.sn)) st.sn = {};
  for (const k of Object.keys(st.g)) { const c = Math.floor(+st.g[k]); if (!(c > 0) || !NF[+k]) delete st.g[k]; else st.g[k] = c; }
  if (st.pd != null && !NF[+st.pd]) st.pd = null;
  if (!st.stats || typeof st.stats !== 'object' || Array.isArray(st.stats)) st.stats = {};
  if (st.lb !== undefined && !Array.isArray(st.lb)) st.lb = [];
  if (Array.isArray(st.lb)) st.lb = st.lb.filter(x => x && NF[+x.k] && +x.goal > 0 && Number.isFinite(+x.c)).slice(0, 20);
  st.ck = Math.max(0, Math.floor(+st.ck) || 0);
  st.tc = Math.floor(+st.tc) || 0; st.tb = Math.floor(+st.tb) || 0; st.srv = 1; st.v2 = 1; st.v3 = 1;
  return st;
}
const hist = (st, t) => { st.h.unshift(t); if (st.h.length > 40) st.h.length = 40; };
const addG = (st, k, n) => { st.g[k] = (st.g[k] || 0) + (n || 1); st.sn[k] = 1; };
function keepPd(st) { const k = st.pd; if (k == null) return; st.pd = null; addG(st, k); hist(st, nm(k) + ' · в инвентарь'); }
/* статистика профиля: оборот, число игр, победы, лучший выигрыш, любимая игра */
function rec(st, game, bet, pay) {
  const s = st.stats && typeof st.stats === 'object' ? st.stats : (st.stats = {});
  bet = Math.max(0, Math.round(bet || 0)); pay = Math.max(0, Math.round(pay || 0));
  if (st.wg > 0 && !st._bonusRec) st.wg = Math.max(0, st.wg - bet); /* отыгрыш пополнения (ставки бонусом не считаются) */
  if (!st._bonusRec) st.ck = (st.ck || 0) + bet; /* 100 CHICK за 1 Gram ставки (bet в сотых) */
  s.n = (s.n || 0) + 1; s.t = (s.t || 0) + bet; s.p = (s.p || 0) + pay; s.gm = s.gm || {}; s.gm[game] = (s.gm[game] || 0) + 1;
  s.gt = s.gt || {}; const g = s.gt[game] || (s.gt[game] = [0, 0]); g[0] += bet; g[1] += pay;
  if (!s.f) s.f = Date.now();
  if (bet > (s.mb || 0)) s.mb = bet;
  if (pay > bet) { s.w = (s.w || 0) + 1; s.cs = (s.cs || 0) + 1; if (s.cs > (s.bs || 0)) s.bs = s.cs; } else s.cs = 0;
  const x = bet ? Math.round(pay / bet * 100) / 100 : 0;
  if (x > ((s.xm && s.xm.x) || 0)) s.xm = { x, g: game };
  if (pay > bet && pay > ((s.bw && s.bw.v) || 0)) s.bw = { v: pay, g: game, x }; /* лучший выигрыш — только игры, где выплата больше ставки */
  s.l = [[game, bet, pay, Date.now()]].concat(Array.isArray(s.l) ? s.l : []).slice(0, 12);
  /* по дням (UTC) — для статистики «за 30 дней» в профиле; храним последние 31 день */
  if (!s.d || typeof s.d !== 'object' || Array.isArray(s.d)) s.d = {};
  const dk = new Date().toISOString().slice(0, 10), d = s.d[dk] || (s.d[dk] = { n: 0, t: 0, p: 0, w: 0, gm: {} });
  d.n++; d.t += bet; d.p += pay; if (pay > bet) d.w++; d.gm[game] = (d.gm[game] || 0) + 1;
  if (pay > bet && pay > ((d.bw && d.bw.v) || 0)) d.bw = { v: pay, g: game, x };
  const dks = Object.keys(s.d); if (dks.length > 31) { dks.sort(); for (const k of dks.slice(0, dks.length - 31)) delete s.d[k]; }
}
/* выигрыш со ставки подарками: выдаём подарками на ту же сумму (не больше 5), мелкий остаток — в Gram */
let PRIZES = null;
function giftPay(st, w) {
  if (!PRIZES) { /* только подарки, которые бывают в кейсах, от дорогих к дешёвым */
    const set = new Set(); CASES.forEach(c => { (c[3] || []).forEach(k => set.add(k)); (c[5] || []).forEach(t => t[1].forEach(k => set.add(k))); });
    PRIZES = [...set].filter(k => cv(k) > 0).sort((a, z) => cv(z) - cv(a));
  }
  const ks = []; let left = w;
  while (ks.length < 5) { const k = PRIZES.find(x => cv(x) <= left); if (k === undefined) break; ks.push(k); left -= cv(k); }
  ks.forEach(k => addG(st, k)); st.b += left;
  if (ks.length) hist(st, nm(ks[0]) + ' · выигрыш подарками: ' + ks.length + ' шт' + (left ? ' + ' + fmt(left) + ' Gram' : ''));
  return ks;
}
const isIdx = k => Number.isInteger(k) && k >= 0 && k < NF.length;


/* ---- апгрейд ---- */
const UPS = .02, UPS_MIN = .1, UPS_MAX = 5, UMS = [1.5, 2, 3, 5, 10, 20];
function upgrade(st, b) {
  const m = b.m; if (!['cc', 'cg', 'gc', 'gg'].includes(m)) return { error: 'bad mode' };
  const coin = m === 'cc' || m === 'cg', gsrc = m === 'gc' || m === 'gg', gdst = m === 'cg' || m === 'gg';
  const UM = +b.um; if (!UMS.includes(UM)) return { error: 'bad multiplier' };
  let sv, US = -1, UD = -1;
  if (coin) { sv = b.sv; if (!Number.isInteger(sv) || sv < 10) return { error: 'Минимальная ставка 0,1 Gram' }; if (sv > st.b) return { error: 'Не хватает Gram' }; }
  else { US = b.s; if (!isIdx(US) || !(st.g[US] > 0)) return { error: 'Выбери подарок из инвентаря' }; sv = cv(US); }
  if (gdst) { UD = b.d; if (!isIdx(UD)) return { error: 'Выбери подарок для апгрейда' }; const dv = cv(UD); if (!(.85 * sv / dv <= .75 && dv <= sv * 20)) return { error: 'Этот подарок не подходит по цене' }; }
  const c = gdst ? .85 * sv / cv(UD) : .85 / UM, rr = rnd(), win = rr < c, sk = win && c >= UPS_MIN && rr < UPS;
  const lbl = coin ? fmt(sv) + ' Gram' : NF[US][0], chain = [UD];
  if (gdst) { /* цепочка подарков: каждый следующий ~в 2 раза дороже */
    while (chain.length <= UPS_MAX) {
      const cur = cv(chain[chain.length - 1]); let bk = -1, bd = 1e9;
      NF.forEach((x, k) => { const q = cv(k) / cur; if (q >= 1.4 && q <= 3.6) { const d = Math.abs(Math.log(q / 2)); if (d < bd) { bd = d; bk = k; } } });
      if (bk < 0) break; chain.push(bk);
    }
  }
  const cap = gdst ? chain.length - 1 : UPS_MAX; let K = 0;
  if (sk) while (K < cap && rnd() < .5) K++;
  const mul = Math.pow(2, K), prize = !win ? null : gdst ? { k: chain[K] } : { c: Math.floor(sv * UM) * mul };
  st.tb++; if (coin) st.b -= sv; else { st.g[US]--; if (!st.g[US]) delete st.g[US]; }
  if (win) {
    if (prize.k != null) { addG(st, prize.k, 1); hist(st, nm(prize.k) + ' · апгрейд удался' + (sk ? ' · streak ' + K : '')); }
    else { st.b += prize.c; hist(st, '⬆️ Апгрейд удался' + (sk ? ' · streak ×' + mul : '') + ' · +' + fmt(prize.c) + ' Gram'); }
  } else hist(st, 'Апгрейд не удался · сгорело: ' + lbl);
  rec(st, 'upgrade', coin ? sv : cv(US), win ? (prize.k != null ? cv(prize.k) : prize.c) : 0);
  return { res: { win, sk, K, mul, prize, chain: gdst ? chain : [] } };
}

/* ---- слоты ---- */
const SLS = [['Candy Cane', .274, 1.5], ['Lush Bouquet', .221, 2.4], ['Eternal Rose', .189, 3.3], ['Diamond Ring', .147, 4.6], ['Heroic Helmet', .105, 7.4], ['Plush Pepe', .064, 16.5]].map(x => ({ w: x[1], m: x[2] }));
const SLL = [[[0, 0], [0, 1], [0, 2]], [[1, 0], [1, 1], [1, 2]], [[2, 0], [2, 1], [2, 2]], [[0, 0], [1, 1], [2, 2]], [[2, 0], [1, 1], [0, 2]], [[0, 0], [1, 0], [2, 0]], [[0, 1], [1, 1], [2, 1]], [[0, 2], [1, 2], [2, 2]]];
function slRnd() { const r = rnd(); let a = 0; for (let i = 0; i < SLS.length; i++) { a += SLS[i].w; if (r < a) return i; } return 0; }
function slot(st, b) {
  const bet = b.bet; if (!Number.isInteger(bet) || bet < 10) return { error: 'Минимальная ставка 0,1 Gram' }; if (bet > st.b) return { error: 'Не хватает Gram' };
  const fin = [0, 1, 2].map(() => [slRnd(), slRnd(), slRnd()]); let pay = 0;
  SLL.forEach(L => { const v = L.map(p => fin[p[1]][p[0]]); if (v.every(x => x === v[0])) pay += Math.floor(bet * SLS[v[0]].m); });
  st.b -= bet; st.tb++; st.b += pay; if (pay > 0) hist(st, '🎰 Слоты · выигрыш +' + fmt(pay) + ' Gram');
  rec(st, 'slots', bet, pay);
  return { res: { fin, pay } };
}


/* ---- дайсы ---- */
const r2 = x => Math.round(x * 100) / 100;
function dice(st, b) {
  const a = b.bet, up = b.up === true, T = r2(+b.t);
  if (!Number.isInteger(a) || a < 10) return { error: 'Минимальная ставка 0,1 Gram' }; if (a > st.b) return { error: 'Не хватает Gram' };
  if (!(T >= 5 && T <= 95)) return { error: 'bad target' };
  const ch = up ? 100 - T : T, m = Math.max(1.01, Math.floor(92 / ch * 100) / 100);
  const v = crypto.randomInt(0, 10001) / 100, win = up ? v > T : v < T, w = win ? Math.floor(a * m) : 0;
  st.b -= a; st.tb++; st.b += w; st.dh = [{ v, w: win }].concat(Array.isArray(st.dh) ? st.dh : []).slice(0, 12);
  hist(st, win ? '🎲 Дайсы · ' + v.toFixed(2) + ' · ×' + m.toFixed(2) + ' +' + fmt(w) + ' Gram' : '🎲 Дайсы · ' + v.toFixed(2) + ' · ставка ' + fmt(a) + ' Gram сгорела');
  rec(st, 'dice', a, w);
  return { res: { v, win, w, m } };
}

/* ---- мины (позиции мин знает только сервер: поле _mx в ответ не попадает) ---- */
const MN = 25, MCH = [1, 3, 5, 10, 15, 20, 24];
const mprob = (n, m) => { let p = 1; for (let i = 0; i < n; i++) p *= (MN - m - i) / (MN - i); return p; };
const mmult = (n, m) => n ? Math.floor(.85 / mprob(n, m) * 100) / 100 : 1;
function mnCash(st) {
  const g = st.mn, x = mmult(g.o.length, g.m), w = Math.floor(g.b * x), p = st._mx || [];
  if (g.bx) st._bonusRec = 1; rec(st, 'mines', g.b, w); delete st._bonusRec; let gp; if (g.bx) lbPay(st, g.bx, w); else if (g.gf) gp = giftPay(st, w); else st.b += w; st.mn = null; st._mx = null; hist(st, '💎 Мины · ×' + x.toFixed(2) + ' · +' + fmt(w) + ' Gram');
  return { res: { cash: true, x, w, p, gp } };
}
function mines(st, b) {
  if (b.a === 'mnstart') {
    if (st.mn) return { error: 'игра уже идёт' }; const a = b.bet, M = b.m;
    if (!Number.isInteger(a) || a < 10) return { error: 'Минимальная ставка 0,1 Gram' }; if (a > st.b) return { error: 'Не хватает Gram' };
    if (!MCH.includes(M)) return { error: 'bad mines' };
    const p = []; while (p.length < M) { const k = crypto.randomInt(0, MN); if (!p.includes(k)) p.push(k); }
    st.b -= a; st.tb++; st.mn = { b: a, m: M, o: [] }; st._mx = p; return { res: {} };
  }
  const g = st.mn; if (!g) return { error: 'нет игры' };
  if (b.a === 'mnpick') {
    const i = b.i; if (!Number.isInteger(i) || i < 0 || i >= MN || g.o.includes(i)) return { error: 'bad cell' };
    const p = st._mx;
    if (!p.includes(i) && rnd() < .04) p[crypto.randomInt(0, p.length)] = i; /* правило игры: иногда безопасная клетка оказывается миной */
    if (p.includes(i)) { if (g.bx) st._bonusRec = 1; rec(st, 'mines', g.b, 0); delete st._bonusRec; if (g.bx) lbPay(st, g.bx, 0); st.mn = null; st._mx = null; hist(st, '💣 Мины · подорвался, ставка ' + fmt(g.b) + ' Gram сгорела'); return { res: { boom: true, p, hit: i } }; }
    g.o.push(i); if (g.o.length >= MN - g.m) return mnCash(st);
    return { res: { ok: true } };
  }
  if (b.a === 'mncash') { if (!g.o.length) return { error: 'открой клетку' }; return mnCash(st); }
  return { error: 'bad' };
}

/* ---- зайчик ---- */
const BPR = { r: [0.8, 1.145], h: [0.65, 1.39] }, BBN = 20;
function bunny(st, b) {
  if (b.a === 'bstart') {
    if (st.bu) return { error: 'игра уже идёт' }; const a = b.bet, c = b.ch;
    if (!Number.isInteger(a) || a < 10) return { error: 'Минимальная ставка 0,1 Gram' }; if (a > st.b) return { error: 'Не хватает Gram' }; if (!BPR[c]) return { error: 'bad' };
    st.b -= a; st.tb++; st.bu = { b: a, ch: c, p: 0, m: 1 }; return { res: {} };
  }
  const u = st.bu; if (!u) return { error: 'нет игры' };
  const cash = () => { const w = Math.floor(u.b * u.m); if (u.bx) st._bonusRec = 1; rec(st, 'bunny', u.b, w); delete st._bonusRec; let gp; if (u.bx) lbPay(st, u.bx, w); else if (u.gf) gp = giftPay(st, w); else st.b += w; st.bu = null; return { res: { cash: true, w, gp } }; };
  if (b.a === 'bjump') {
    if (rnd() < BPR[u.ch][0]) { u.p++; u.m *= BPR[u.ch][1]; if (u.p >= BBN) return cash(); return { res: { ok: true } }; }
    if (u.bx) st._bonusRec = 1; rec(st, 'bunny', u.b, 0); delete st._bonusRec; if (u.bx) lbPay(st, u.bx, 0); st.bu = null; return { res: { ok: false } };
  }
  if (b.a === 'bcash') { if (!u.p) return { error: 'сделай прыжок' }; return cash(); }
  return { error: 'bad' };
}

/* ---- гонка шариков: победителя выбирает сервер, браузер лишь рисует гонку ---- */
function race(st, b) {
  const bet = b.bet; if (!Number.isInteger(bet) || bet < 10) return { error: 'Минимальная ставка 0,1 Gram' }; if (bet > st.b) return { error: 'Не хватает Gram' };
  const n = Math.max(1, Math.min(30, Math.floor(bet / 100))), bots = [4 + crypto.randomInt(0, 7), 4 + crypto.randomInt(0, 7)], tot = n + bots[0] + bots[1];
  const m = Math.floor(tot / n * 85) / 100, won = rnd() < n / tot;
  rec(st, 'race', bet, won ? Math.floor(bet * m) : 0);
  st.b -= bet; st.tb++; if (won) { const w = Math.floor(bet * m); st.b += w; hist(st, '🏁 Гонка шариков · выигрыш +' + fmt(w) + ' Gram'); }
  return { res: { n, bots, m, won } };
}

/* ---- бонус и задания ---- */
const DR = [1, 2, 3, 4, 6, 8, 10], DX = 5, DAY = 86400000;
const TASKS = [['tc', 3, 200], ['tb', 3, 200], ['tc', 10, 800]];
function daily(st) {
  const t = Date.now(), e = t - (st.bn || 0), lost = !st.bn || e >= 2 * DAY, day = lost ? 0 : (st.ds || 0);
  if (e < DAY) return { error: 'Бонус ещё не готов' };
  const r = (day < 7 ? DR[day] : DX) + ((st.ck || 0) >= 10000 ? 1 : 0); /* Bronze: +0,01 Gram */ st.ds = day + 1; st.bn = t; st.b += r; hist(st, '🎁 Ежедневный бонус · день ' + (day + 1) + ' · +' + fmt(r) + ' Gram');
  return { res: { r } };
}
function claim(st, b) {
  const i = b.i; if (!Number.isInteger(i) || !TASKS[i]) return { error: 'bad' };
  if (!st.cd || typeof st.cd !== 'object') st.cd = {};
  if (st.cd[i]) return { error: 'уже получено' }; if (!((st[TASKS[i][0]] || 0) >= TASKS[i][1])) return { error: 'задание не выполнено' };
  st.cd[i] = 1; st.b += TASKS[i][2]; return { res: {} };
}

/* бесплатный CHICK-кейс раз в сутки: [шанс, сколько CHICK] */
const CKC = [[.5, 50], [.3, 100], [.15, 300], [.045, 1000], [.005, 5000]];
function ckcase(st) {
  if (Date.now() - (st.ckf || 0) < DAY) return { error: 'Кейс ещё не готов' };
  let r = rnd(), v = CKC[0][1]; for (const [p, n] of CKC) { if (r < p) { v = n; break; } r -= p; }
  st.ckf = Date.now(); st.ck = (st.ck || 0) + v; hist(st, '🐥 CHICK-кейс · +' + v + ' CHICK');
  return { res: { ck: v } };
}
/* возвращает { error } или { res }. Меняет st. */
/* ---- боты (названия как в игре) ---- */
const BOTS = ['Ice БОТ', 'Fire БОТ', 'Лис БОТ', 'Мороз БОТ', 'Aryan БОТ', 'NBX БОТ', 'Pasha БОТ', 'Vlad БОТ'];
const ri = (a, b) => a + crypto.randomInt(0, b - a + 1);
const validBet = (st, a) => { if (!Number.isInteger(a) || a < 10) return 'Минимальная ставка 0,1 Gram'; if (a > st.b) return 'Не хватает Gram'; return null; };

/* ---- битва кейсов ---- */
/* cs = [[кейс, сколько раз открыть (1…5)], …] -> раунды от дешёвых к дорогим и цена участия */
function cbSet(cs) {
  if (!Array.isArray(cs) || !cs.length || cs.length > CASES.length) return null;
  const seen = new Set(); let p = 0; const list = [];
  for (const x of cs) {
    if (!Array.isArray(x)) return null; const [c, q] = x;
    if (!Number.isInteger(c) || !CASES[c] || seen.has(c) || !Number.isInteger(q) || q < 1 || q > 5) return null;
    seen.add(c); p += CASES[c][0] * q; list.push([c, q]);
  }
  list.sort((a, z) => CASES[a[0]][0] - CASES[z[0]][0] || a[0] - z[0]);
  const r = []; list.forEach(([c, q]) => { for (let i = 0; i < q; i++) r.push(c); });
  return { cs: list, r, p };
}
function battle(st, b) {
  const S = cbSet(b.cs), n = b.n; if (!S) return { error: 'нет такого кейса' };
  if (![1, 2, 3].includes(n)) return { error: 'bad' };
  const p = S.p; if (st.b < p) return { error: 'Не хватает Gram' };
  keepPd(st); st.b -= p; st.tc += S.r.length;
  const d = [], sums = []; let mx = -1, ties = [];
  for (let j = 0; j <= n; j++) { const row = S.r.map(pkc); d.push(row); const t = row.reduce((a, k) => a + cv(k), 0); sums.push(t); if (t > mx) { mx = t; ties = [j]; } else if (t === mx) ties.push(j); }
  const w = ties[crypto.randomInt(0, ties.length)];
  const ks = (w === 0 ? [].concat(...d) : d[0].slice()).filter(k => k >= 0).sort((a, z) => cv(z) - cv(a)); /* -1 = пусто */
  rec(st, 'battle', p, w === 0 ? ks.reduce((a, k) => a + cv(k), 0) : 0);
  if (w === 0) { ks.forEach(k => addG(st, k)); hist(st, (ks.length ? nm(ks[0]) + ' · ' : '⚔️ ') + 'победа в битве кейсов, ' + ks.length + ' подарков'); }
  else hist(st, (ks.length ? nm(ks[0]) + ' · ' : '⚔️ ') + 'проигрыш в битве, −' + fmt(p) + ' Gram');
  return { res: { d, w, p, r: S.r } };
}

/* ---- битва кейсов с живыми игроками (лобби, см. battles.js) ---- */
function cbLobby(st, b, ctx) {
  const L = ctx && ctx.battles; if (!L) return { error: 'битва недоступна' };
  reconcile(st, ctx);
  const mine = L.of(ctx.pid);
  if (b.a === 'cbnew') {
    const S = cbSet(b.cs), n = b.n; if (!S) return { error: 'нет такого кейса' };
    if (![1, 2, 3].includes(n)) return { error: 'bad' };
    if (mine) return { error: 'Ты уже в битве' };
    const p = S.p; if (st.b < p) return { error: 'Не хватает Gram' };
    const l = L.create(ctx.pid, ctx.name, S, n + 1, ctx.now); if (!l) return { error: 'Слишком много открытых битв, зайди в чужую' };
    keepPd(st); st.b -= p; st.cbw = { id: l.id, p };
    return { res: { id: l.id } };
  }
  if (b.a === 'cbjoin') {
    if (mine) return { error: 'Ты уже в битве' };
    const l = L.get(String(b.id)); if (!l || L.full(l)) return { error: 'Эта битва уже началась или закрыта' };
    if (st.b < l.p) return { error: 'Не хватает Gram' };
    L.join(l, ctx.pid, ctx.name); keepPd(st); st.b -= l.p; st.cbw = { id: l.id, p: l.p };
    return { res: { id: l.id, start: L.full(l) ? l.id : null } };
  }
  if (!mine) return { error: 'Битва уже началась или закрыта' };
  if (L.full(mine)) return { error: 'Битва уже началась' };
  if (b.a === 'cbbot') {
    if (mine.seats[0].pid !== ctx.pid) return { error: 'Бота зовёт только создатель битвы' };
    L.addBot(mine); return { res: { id: mine.id, start: L.full(mine) ? mine.id : null } };
  }
  /* выход: создатель закрывает битву (остальным ставка вернётся сама), игрок просто освобождает место */
  if (mine.seats[0].pid === ctx.pid) L.remove(mine.id); else L.leave(mine, ctx.pid);
  st.b += st.cbw && st.cbw.id === mine.id ? st.cbw.p : 0; st.cbw = null;
  return { res: {} };
}
/* Розыгрыш полного лобби. Без пауз: states = Map(pid -> st) уже загружены. Возвращает false, если кто-то выбыл. */
function battlePlay(L, l, states, now) {
  const gone = l.seats.filter(s => s.pid && !(states.get(s.pid) && states.get(s.pid).cbw && states.get(s.pid).cbw.id === l.id));
  if (gone.length) {
    if (gone.includes(l.seats[0])) L.remove(l.id); else gone.forEach(s => L.leave(l, s.pid));
    return false;
  }
  const d = [], sums = []; let mx = -1, ties = [];
  l.seats.forEach((s, j) => { const row = l.r.map(pkc); d.push(row); const t = row.reduce((a, k) => a + cv(k), 0); sums.push(t); if (t > mx) { mx = t; ties = [j]; } else if (t === mx) ties.push(j); });
  const w = ties[crypto.randomInt(0, ties.length)];
  l.seats.forEach((s, j) => {
    if (!s.pid) return;
    const st = states.get(s.pid), win = j === w, ks = (win ? [].concat(...d) : d[j].slice()).filter(k => k >= 0).sort((a, z) => cv(z) - cv(a));
    st.cbw = null; st.tc = (st.tc || 0) + l.r.length;
    rec(st, 'battle', l.p, win ? ks.reduce((a, k) => a + cv(k), 0) : 0);
    if (win) { ks.forEach(k => addG(st, k)); hist(st, (ks.length ? nm(ks[0]) + ' · ' : '⚔️ ') + 'победа в битве кейсов, ' + ks.length + ' подарков'); }
    else hist(st, (ks.length ? nm(ks[0]) + ' · ' : '⚔️ ') + 'проигрыш в битве, −' + fmt(l.p) + ' Gram');
  });
  L.finish(l, d, w, now);
  return true;
}

/* ---- общие комнаты: джекпот и Ice vs Fire (ставки и выплаты проводит сервер, см. rooms.js) ---- */
function jbet(st, b, ctx) {
  if (!ctx || !ctx.rooms) return { error: 'комната недоступна' };
  reconcile(st, ctx);
  const e = validBet(st, b.bet); if (e) return { error: e };
  const n = ctx.rooms.rno('jp', ctx.now), prev = st.jp && st.jp.r === n ? st.jp.my : 0;
  const r = ctx.rooms.bet('jp', ctx.pid, ctx.name, b.bet, ctx.now, undefined, prev); if (r.error) return r;
  st.b -= b.bet; st.tb++; st.jp = { r: n, my: prev + b.bet };
  return { res: { my: st.jp.my, r: n } };
}
function pvbet(st, b, ctx) {
  const s = b.side; if (s !== 'ice' && s !== 'fire') return { error: 'bad' };
  if (!ctx || !ctx.rooms) return { error: 'комната недоступна' };
  reconcile(st, ctx);
  const e = validBet(st, b.bet); if (e) return { error: e };
  const n = ctx.rooms.rno('pv', ctx.now), prev = st.pv && st.pv.r === n ? st.pv.b : 0;
  const r = ctx.rooms.bet('pv', ctx.pid, ctx.name, b.bet, ctx.now, s, prev); if (r.error) return r;
  st.b -= b.bet; st.tb++; st.pv = { r: n, s, b: prev + b.bet };
  return { res: { my: st.pv.b, side: s, r: n } };
}
/* ставка осталась без раунда (например, сервер перезапускали) — возвращаем её */
function reconcile(st, ctx) {
  let ch = false; if (!ctx) return ch;
  if (ctx.battles && st.cbw && !ctx.battles.has(st.cbw.id)) { st.b += st.cbw.p; st.cbw = null; ch = true; } /* лобби пропало — возвращаем ставку */
  if (ctx.battles && st.cbw) { const l = ctx.battles.get(st.cbw.id); if (!l.seats.some(s => s.pid === ctx.pid)) { st.b += st.cbw.p; st.cbw = null; ch = true; } }
  if (!ctx.rooms) return ch;
  if (st.jp && st.jp.r < ctx.rooms.rno('jp', ctx.now)) { st.b += st.jp.my; st.jp = null; ch = true; }
  if (st.pv && st.pv.r < ctx.rooms.rno('pv', ctx.now)) { st.b += st.pv.b; st.pv = null; ch = true; }
  return ch;
}

/* ---- ракета: ставки и выплаты по серверным часам ---- */
function rkResolve(st, ctx, manual) {
  const rk = st.rk; if (!rk) return null;
  const r = ctx.rocket.round(rk.n), now = ctx.now, K = ctx.rocket.K;
  if (rk.a && r.cp > rk.a && now >= r.L + K * Math.log(rk.a)) return rkPay(st, rk.a);
  if (manual && now >= r.L && now < r.crashAt) return rkPay(st, Math.exp((now - r.L) / K));
  if (now >= r.crashAt) { if (rk.bx) st._bonusRec = 1; rec(st, 'rocket', rk.b, 0); delete st._bonusRec; if (rk.bx) lbPay(st, rk.bx, 0); st.rk = null; return { lost: true, cp: r.cp }; }
  return null;
}
function rkPay(st, m) { const rk = st.rk, w = Math.floor(rk.b * m); if (rk.bx) st._bonusRec = 1; rec(st, 'rocket', rk.b, w); delete st._bonusRec; let gp; if (rk.bx) lbPay(st, rk.bx, w); else if (rk.gf) gp = giftPay(st, w); else st.b += w; st.rk = null; return { win: true, m, w, gp }; }
function rocket(st, b, ctx) {
  if (!ctx || !ctx.rocket) return { error: 'ракета недоступна' };
  if (b.a === 'rbet') {
    rkResolve(st, ctx, false); if (st.rk) return { error: 'ставка уже есть' };
    const r = ctx.rocket.at(ctx.now); if (ctx.now >= r.L) return { error: 'Ставки закрыты, дождись следующего раунда' };
    const e = validBet(st, b.bet); if (e) return { error: e };
    let a = 0; if (b.auto) { a = +b.auto; if (!(a >= 1.1 && a <= 50)) return { error: 'Автовывод — от 1.10x до 50x' }; a = Math.round(a * 100) / 100; }
    st.b -= b.bet; st.tb++; st.rk = { n: r.n, b: b.bet, a }; return { res: { n: r.n } };
  }
  if (!st.rk) return { error: 'нет ставки' };
  const x = rkResolve(st, ctx, b.a === 'rcash');
  return { res: x || { pending: true } };
}

/* ---- бонусные подарки за пополнение ----
   Подарок даёт бонусный баланс, равный его цене (c). Им можно ставить в играх; когда бонус вырастет до цели
   (goal = ×30 от цены подарка), подарок переходит в инвентарь. Если бонус проигран (меньше 0,1 Gram) — подарок сгорает. */
const lbFind = (st, id) => Array.isArray(st.lb) ? st.lb.find(x => x.t === id) : null;
function lbCheck(st) {
  if (!Array.isArray(st.lb)) return;
  st.lb = st.lb.filter(x => {
    if (x.live) return true;
    if (x.c >= x.goal) { addG(st, x.k); hist(st, nm(x.k) + ' · бонус разогнан до ×' + Math.round(x.goal / x.v) + ', подарок твой'); return false; }
    if (x.c < 10) { hist(st, nm(x.k) + ' · бонус проигран, подарок сгорел'); return false; }
    return true;
  });
}
function lbPay(st, id, w) { const x = lbFind(st, id); if (!x) return; x.c += w; x.live = 0; lbCheck(st); }
const BONUS_INSTANT = { slot: 'bet', dice: 'bet', race: 'bet', up: 'sv' }, BONUS_LIVE = { rbet: 'rk', mnstart: 'mn', bstart: 'bu' };

/* ставка подарками: подарки из инвентаря превращаются в Gram по своей цене прямо перед ставкой.
   Если ставка не прошла — всё возвращается как было. Работает во всех играх со ставкой. */
const GBET = new Set(['open', 'up', 'slot', 'dice', 'mnstart', 'bstart', 'race', 'cb', 'cbnew', 'cbjoin', 'jbet', 'pvbet', 'rbet']);
function act(st, b, ctx) {
  if (b && b.bonus !== undefined) return actBonus(st, b, ctx);
  const gs = b && b.gifts;
  if (gs === undefined) return act0(st, b, ctx);
  if (!GBET.has(b.a)) return { error: 'Здесь подарками ставить нельзя' };
  if (!Array.isArray(gs) || !gs.length || gs.length > 50 || !gs.every(isIdx)) return { error: 'Выбери подарки для ставки' };
  const need = {}; gs.forEach(k => { need[k] = (need[k] || 0) + 1; });
  for (const k of Object.keys(need)) if (!((st.g[k] || 0) >= need[k])) return { error: 'Этого подарка уже нет в инвентаре' };
  const snap = JSON.stringify({ g: st.g, b: st.b, h: st.h, sn: st.sn });
  let v = 0; for (const k of Object.keys(need)) { st.g[k] -= need[k]; if (!st.g[k]) delete st.g[k]; v += cv(+k) * need[k]; }
  st.b += v;
  /* в играх со свободной ставкой ставка равна цене подарков, без остатка из-за округления валюты */
  if (b.a === 'up') { if (b.m === 'cc' || b.m === 'cg') b = Object.assign({}, b, { sv: v }); }
  else if (b.bet !== undefined) b = Object.assign({}, b, { bet: v });
  const r = act0(st, b, ctx);
  if (r.error) { const o = JSON.parse(snap); st.g = o.g; st.b = o.b; st.h = o.h; st.sn = o.sn; return r; }
  hist(st, '🎁 Ставка подарками: ' + gs.length + ' шт · ' + fmt(v) + ' Gram');
  if (r.res && typeof r.res === 'object') r.res.gv = v;
  const live = { mnstart: st.mn, bstart: st.bu, rbet: st.rk }[b.a];
  if (live) live.gf = 1; /* выплата подарками — в конце раунда */
  else if (b.a === 'slot' || b.a === 'dice' || b.a === 'race' || (b.a === 'up' && b.m === 'cc')) {
    const pay = st.b - (JSON.parse(snap).b); /* всё, что пришло сверх баланса до ставки, — это выплата */
    if (pay > 0) { st.b -= pay; const gp = giftPay(st, pay); if (r.res) r.res.gp = gp; }
  }
  return r;
}
function actBonus(st, b, ctx) {
  const x = lbFind(st, b.bonus); if (!x) return { error: 'Бонус уже закончился' };
  if (x.live) return { error: 'Бонус уже в игре — дождись конца раунда' };
  const fi = BONUS_INSTANT[b.a], fl = BONUS_LIVE[b.a];
  if (!fi && !fl) return { error: 'Бонусом можно играть в ракете, апгрейде, слотах, дайсах, минах, зайчике и гонке' };
  if (b.a === 'up' && b.m !== 'cc') return { error: 'Бонусом в апгрейде можно только Gram → Gram' };
  const a = b[fi || 'bet']; if (!Number.isInteger(a) || a < 10) return { error: 'Минимальная ставка 0,1 Gram' };
  if (a > x.c) return { error: 'На бонусе только ' + fmt(x.c) + ' Gram' };
  const b0 = st.b, snap = JSON.stringify(st.lb);
  st.b += a; x.c -= a; st._bonusRec = 1;
  let r; try { r = act0(st, b, ctx); } finally { delete st._bonusRec; }
  if (r.error) { st.b = b0; st.lb = JSON.parse(snap); return r; }
  if (fi) { const pay = st.b - b0; st.b = b0; x.c += Math.max(0, pay); }
  else { const o = st[fl]; if (o) { o.bx = x.t; x.live = 1; } st.b = b0; }
  lbCheck(st);
  if (r.res && typeof r.res === 'object') r.res.bonus = 1;
  return r;
}
function act0(st, b, ctx) {
  switch (b && b.a) {
    case 'open': { /* открыть кейс (n = 1…5 штук сразу) */
      const i = b.i; if (!Number.isInteger(i) || !CASES[i]) return { error: 'нет такого кейса' };
      const n = b.n === undefined ? 1 : b.n; if (!Number.isInteger(n) || n < 1 || n > 5) return { error: 'Можно открыть от 1 до 5 кейсов' };
      const p1 = CASES[i][0], p = p1 * n; if (st.b < p) return { error: 'Не хватает Gram' };
      keepPd(st); st.b -= p; st.tc += n;
      if (n === 1) { const w = pkc(i); rec(st, 'cases', p1, cv(w)); if (w >= 0) { st.pd = w; st.sn[w] = 1; } return { res: { w } }; }
      const ws = []; /* несколько кейсов: подарки сразу попадают в инвентарь, продать их можно одной кнопкой */
      for (let q = 0; q < n; q++) { const w = pkc(i); ws.push(w); rec(st, 'cases', p1, cv(w)); if (w >= 0) { addG(st, w); hist(st, nm(w) + ' · из кейса'); } }
      return { res: { w: ws[0], ws } };
    }
    case 'gsellm': { /* продать набор подарков из инвентаря (результат нескольких кейсов) */
      const ks = b.ks; if (!Array.isArray(ks) || !ks.length || ks.length > 300 || !ks.every(isIdx)) return { error: 'bad' };
      let v = 0, c = 0; for (const k of ks) { if (st.g[k] > 0) { st.g[k]--; if (!st.g[k]) delete st.g[k]; v += cv(k); c++; } }
      if (!c) return { error: 'нет такого подарка' }; st.b += v; hist(st, 'Продано из кейсов: ' + c + ' шт · +' + fmt(v) + ' Gram'); return { res: { v } };
    }
    case 'up': return upgrade(st, b);
    case 'slot': return slot(st, b);
    case 'dice': return dice(st, b);
    case 'mnstart': case 'mnpick': case 'mncash': return mines(st, b);
    case 'bstart': case 'bjump': case 'bcash': return bunny(st, b);
    case 'race': return race(st, b);
    case 'cb': return battle(st, b);
    case 'cbnew': case 'cbjoin': case 'cbbot': case 'cbleave': return cbLobby(st, b, ctx);
    case 'jbet': return jbet(st, b, ctx);
    case 'pvbet': return pvbet(st, b, ctx);
    case 'sync': reconcile(st, ctx); return { res: {} };
    case 'rbet': case 'rcash': case 'rsettle': return rocket(st, b, ctx);
    case 'daily': return daily(st);
    case 'ckcase': return ckcase(st);
    case 'claim': return claim(st, b);
    case 'keep': keepPd(st); return { res: {} };
    case 'dsell': { const k = st.pd; if (k == null) return { error: 'нечего продавать' }; const v = cv(k); st.pd = null; st.b += v; hist(st, nm(k) + ' · продан +' + fmt(v) + ' Gram'); return { res: { v } }; }
    case 'gsell': {
      const k = b.k, n = b.n; if (!isIdx(k) || !Number.isInteger(n) || n < 1) return { error: 'bad' };
      const c = st.g[k] || 0, m = Math.min(n, c); if (!(m > 0)) return { error: 'нет такого подарка' };
      const v = cv(k) * m; st.g[k] = c - m; if (!st.g[k]) delete st.g[k]; st.b += v;
      hist(st, nm(k) + ' · продан' + (m > 1 ? ' ×' + m : '') + ' +' + fmt(v) + ' Gram'); return { res: { v } };
    }
    case 'gsellall': {
      let t = 0, n = 0; for (const k of Object.keys(st.g)) { t += cv(+k) * st.g[k]; n += st.g[k]; }
      if (!n) return { error: 'пусто' }; st.g = {}; st.b += t; hist(st, 'Продано всё: ' + n + ' шт · +' + fmt(t) + ' Gram'); return { res: { v: t } };
    }
  }
  return { error: 'неизвестное действие' };
}
const pub = st => { const o = {}; for (const k of Object.keys(st)) if (k[0] !== '_') o[k] = st[k]; return o; };
module.exports = { battlePlay, rec, reconcile, pub, act, defaultState, normalize, cv, NF, CASES };
