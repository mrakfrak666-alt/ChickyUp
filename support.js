'use strict';
/* Переписка с поддержкой: вопросы игроков из бота и ответы админа. dir: 'in' — от игрока, 'out' — от админа. */
module.exports = ({ getB, now }) => {
  const q = async (sql, args) => (await getB().batch([[sql, args || []]]))[0];
  const add = (player, dir, text, name, username) => q('INSERT INTO support_msgs(player,dir,text,ts,seen,name,username) VALUES(?,?,?,?,?,?,?)', [String(player), dir, String(text).slice(0, 3500), now(), dir === 'out' ? 1 : 0, name || '', username || '']);
  const chats = async () => (await q(`SELECT g.player id, g.total, g.unread, l.text, l.ts, l.dir,
      (SELECT name FROM support_msgs n WHERE n.player=g.player AND n.dir='in' ORDER BY n.id DESC LIMIT 1) name,
      (SELECT username FROM support_msgs n WHERE n.player=g.player AND n.dir='in' ORDER BY n.id DESC LIMIT 1) username
    FROM (SELECT player, SUM(CASE WHEN dir='in' THEN 1 ELSE 0 END) total, SUM(CASE WHEN dir='in' AND seen=0 THEN 1 ELSE 0 END) unread, MAX(id) last FROM support_msgs GROUP BY player) g
    JOIN support_msgs l ON l.id=g.last ORDER BY g.last DESC LIMIT 200`)).rows;
  const thread = async player => (await q('SELECT id,dir,text,ts,seen,name,username FROM support_msgs WHERE player=? ORDER BY id DESC LIMIT 300', [player])).rows.reverse();
  const seen = (player, upTo) => q("UPDATE support_msgs SET seen=1 WHERE player=? AND dir='in' AND seen=0 AND id<=?", [player, upTo || Number.MAX_SAFE_INTEGER]);
  return { add, chats, thread, seen };
};
