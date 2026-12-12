'use strict';
/* Тест-режим ТОЛЬКО для аккаунтов из ADMIN_IDS: отдельный ненастоящий баланс в памяти сервера.
   Настоящее сохранение не меняется; вывод и общие комнаты закрыты; после перезапуска сервера режим выключен. */
const game = require('./game');
const START = 1000000; /* 10 000 тестовых Gram */
const LUCK = 0.9;      /* как часто подбирается выигрыш */
const TRIES = 600;
const states = new Map();

const enable = id => { const s = game.defaultState(); s.b = START; s.test = 1; states.set(id, s); };
const disable = id => states.delete(id);
const get = id => states.get(id) || null;

function isWin(st, body, res) {
  switch (body.a) {
    case 'open': return game.cv(res.w) > game.CASES[body.i][0];
    case 'up': return res.win && res.sk && res.K > 0; /* сразу со стриком */
    case 'slot': return res.pay > body.bet;
    case 'dice': case 'race': return !!(res.win || res.won);
    case 'cb': return res.w === 0;
    case 'mnpick': return !res.boom;
    case 'bjump': return res.ok || res.cash;
    default: return true;
  }
}

function act(id, body, ctx) {
  if (body && (body.a === 'jbet' || body.a === 'pvbet')) return { error: 'В тест-режиме общие комнаты закрыты' };
  const cur = states.get(id), lucky = Math.random() < LUCK;
  let best = null;
  for (let i = 0; i < TRIES; i++) { /* пробуем на копии, пока не выпадет выигрыш */
    const s = structuredClone(cur), r = game.act(s, body, ctx);
    if (r.error) return r;
    best = { s, r };
    if (!lucky || isWin(s, body, r.res)) break;
  }
  states.set(id, best.s);
  return best.r;
}
module.exports = { enable, disable, get, act };
