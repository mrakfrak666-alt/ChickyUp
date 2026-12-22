'use strict';
/* Хранилище. Два варианта с одним и тем же SQL:
   1) локальный файл SQLite (по умолчанию) — для своего компьютера/VPS с диском;
   2) Turso (бесплатная облачная SQLite-база) по HTTP — когда на хостинге нет постоянного диска.
   Включается, если заданы TURSO_URL и TURSO_TOKEN. */
const fs = require('node:fs');
const path = require('node:path');

function sqliteBackend(dir) {
  const { DatabaseSync } = require('node:sqlite');
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'fanup.db'));
  db.exec('PRAGMA journal_mode=WAL');
  return {
    name: 'sqlite',
    async batch(list) {
      return list.map(([sql, args]) => {
        const st = db.prepare(sql);
        if (/^\s*(select|pragma|with)/i.test(sql)) return { rows: st.all(...(args || [])), changes: 0 };
        const r = st.run(...(args || []));
        return { rows: [], changes: Number(r.changes) };
      });
    },
    close() { try { db.close(); } catch (e) {} },
  };
}

function tursoBackend(url, token) {
  const base = url.replace(/^libsql:\/\//, 'https://').replace(/\/+$/, '');
  const enc = v => v === null || v === undefined ? { type: 'null' }
    : typeof v === 'number' ? (Number.isInteger(v) ? { type: 'integer', value: String(v) } : { type: 'float', value: v })
    : typeof v === 'bigint' ? { type: 'integer', value: String(v) }
    : { type: 'text', value: String(v) };
  const dec = c => !c || c.type === 'null' ? null : (c.type === 'integer' || c.type === 'float') ? Number(c.value) : c.value;
  async function once(list) {
    const body = { requests: list.map(([sql, args]) => ({ type: 'execute', stmt: { sql, args: (args || []).map(enc) } })).concat([{ type: 'close' }]) };
    const r = await fetch(base + '/v2/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('turso http ' + r.status + ' ' + (await r.text()).slice(0, 200));
    const j = await r.json();
    return list.map((_, i) => {
      const x = j.results[i];
      if (!x || x.type !== 'ok') throw new Error('turso: ' + JSON.stringify((x && x.error) || x).slice(0, 300));
      const res = x.response.result, cols = res.cols.map(c => c.name);
      return { rows: res.rows.map(row => Object.fromEntries(row.map((c, k) => [cols[k], dec(c)]))), changes: res.affected_row_count || 0 };
    });
  }
  return {
    name: 'turso',
    async batch(list) {
      try { return await once(list); }
      catch (e) { if (/turso http 4/.test(e.message)) throw e; await new Promise(r => setTimeout(r, 400)); return once(list); } /* одна повторная попытка при сетевой ошибке */
    },
    close() {},
  };
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY, name TEXT, username TEXT, state TEXT, banned INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, updated INTEGER NOT NULL, last_seen INTEGER NOT NULL, saves INTEGER NOT NULL DEFAULT 0, arev INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS support_msgs(id INTEGER PRIMARY KEY AUTOINCREMENT, player TEXT NOT NULL, dir TEXT NOT NULL, text TEXT NOT NULL, ts INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0, name TEXT, username TEXT)`,
  `CREATE INDEX IF NOT EXISTS support_msgs_player ON support_msgs(player, id)`,
  `CREATE TABLE IF NOT EXISTS bot_users(id TEXT PRIMARY KEY, created INTEGER NOT NULL)`, /* кто писал боту, даже если не открывал игру */
  `CREATE TABLE IF NOT EXISTS config(key TEXT PRIMARY KEY, value TEXT NOT NULL, updated INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS deposits(hash TEXT PRIMARY KEY, lt TEXT, player TEXT, nano INTEGER NOT NULL, coins INTEGER NOT NULL, ts INTEGER NOT NULL, comment TEXT, status TEXT NOT NULL, created INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS deposits_player ON deposits(player)`,
  `CREATE TABLE IF NOT EXISTS withdrawals(id INTEGER PRIMARY KEY AUTOINCREMENT, player TEXT NOT NULL, coins INTEGER NOT NULL, nano INTEGER NOT NULL, addr TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, done INTEGER, note TEXT)`,
  `CREATE INDEX IF NOT EXISTS withdrawals_player ON withdrawals(player)`,
  `CREATE TABLE IF NOT EXISTS gift_withdrawals(id INTEGER PRIMARY KEY AUTOINCREMENT, player TEXT NOT NULL, k INTEGER NOT NULL, name TEXT NOT NULL, coins INTEGER NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, done INTEGER, note TEXT)`,
  `CREATE INDEX IF NOT EXISTS gift_withdrawals_player ON gift_withdrawals(player)`,
  `CREATE TABLE IF NOT EXISTS chick_withdrawals(id INTEGER PRIMARY KEY AUTOINCREMENT, player TEXT NOT NULL, amount INTEGER NOT NULL, addr TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, done INTEGER)`,
  `CREATE TABLE IF NOT EXISTS pay_invoices(id TEXT PRIMARY KEY, provider TEXT NOT NULL, player TEXT NOT NULL, coins INTEGER NOT NULL, amt REAL NOT NULL, url TEXT, ext_id TEXT, status TEXT NOT NULL, created INTEGER NOT NULL, paid_at INTEGER)`,
  `CREATE INDEX IF NOT EXISTS pay_invoices_player ON pay_invoices(player)`,
  `CREATE INDEX IF NOT EXISTS pay_invoices_status ON pay_invoices(status)`,
  `CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, admin TEXT, action TEXT, target TEXT, details TEXT)`,
  `CREATE TABLE IF NOT EXISTS promo_codes(code TEXT PRIMARY KEY, coins INTEGER NOT NULL, max_uses INTEGER NOT NULL DEFAULT 0, used INTEGER NOT NULL DEFAULT 0, expires INTEGER, active INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS promo_uses(code TEXT NOT NULL, player TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(code, player))`,
];

async function open(env) {
  const be = env.TURSO_URL && env.TURSO_TOKEN ? tursoBackend(env.TURSO_URL, env.TURSO_TOKEN) : sqliteBackend(env.DATA_DIR);
  await be.batch(SCHEMA.map(s => [s, []]));
  try { await be.batch([['ALTER TABLE players ADD COLUMN photo TEXT', []]]); } catch (e) { /* колонка уже есть */ }
  try { await be.batch([['ALTER TABLE players ADD COLUMN arev INTEGER NOT NULL DEFAULT 0', []]]); } catch (e) { /* колонка уже есть */ }
  try { await be.batch([["ALTER TABLE withdrawals ADD COLUMN cur TEXT NOT NULL DEFAULT 'gram'", []]]); } catch (e) { /* колонка уже есть */ }
  try { await be.batch([['ALTER TABLE withdrawals ADD COLUMN amount REAL', []]]); } catch (e) { /* колонка уже есть */ }
  return be;
}
module.exports = { open, sqliteBackend, tursoBackend };
