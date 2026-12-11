'use strict';
/* Серверная логика игры. Баланс, подарки и результаты считает ТОЛЬКО сервер. Данные (подарки, цены, шансы) сняты с игры в gamedata.json. */
const crypto = require('node:crypto');
const D = require('./gamedata.json');
const NF = D.NF, NT = D.NT, CASES = D.CASES;
const rnd = () => crypto.randomInt(0, 140737488355328) / 140737488355328; /* равномерное число [0,1) от криптографического генератора */
const cv = k => Math.round(NF[k][1] * 100);
const fmt = n => (Math.floor(n) / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nm = k => '[nft:' + k + '] ' + NF[k][0];

function pk() { const r = rnd() * NT; let a = 0; for (let i = 0; i < NF.length; i++) { a += NF[i][2]; if (r < a) return i; } return 4; }
function pkc(i) {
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
  st.tc = Math.floor(+st.tc) || 0; st.tb = Math.floor(+st.tb) || 0; st.srv = 1; st.v2 = 1; st.v3 = 1;
  return st;
}
const hist = (st, t) => { st.h.unshift(t); if (st.h.length > 40) st.h.length = 40; };
const addG = (st, k, n) => { st.g[k] = (st.g[k] || 0) + (n || 1); st.sn[k] = 1; };
function keepPd(st) { const k = st.pd; if (k == null) return; st.pd = null; addG(st, k); hist(st, nm(k) + ' · в инвентарь'); }
const isIdx = k => Number.isInteger(k) && k >= 0 && k < NF.length;

/* возвращает { error } или { res }. Меняет st. */
function act(st, b) {
  switch (b && b.a) {
    case 'open': { /* открыть кейс */
      const i = b.i; if (!Number.isInteger(i) || !CASES[i]) return { error: 'нет такого кейса' };
      const p = CASES[i][0]; if (st.b < p) return { error: 'Не хватает Gram' };
      keepPd(st); st.b -= p; st.tc++;
      const w = pkc(i); st.pd = w; st.sn[w] = 1; return { res: { w } };
    }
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
module.exports = { act, defaultState, normalize, cv, NF, CASES };
