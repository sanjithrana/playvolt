export function setupRewards({
  db,
  one,
  all,
  run,
  transaction,
  check,
  field,
  key,
  limit,
}) {
  db.exec(`CREATE TABLE IF NOT EXISTS wallets(uid INTEGER PRIMARY KEY,code TEXT UNIQUE,info TEXT);
CREATE TABLE IF NOT EXISTS votes(g INTEGER,u INTEGER,v INTEGER,primary key(g,u));
CREATE TABLE IF NOT EXISTS comments(id INTEGER PRIMARY KEY,g INTEGER,u INTEGER,body TEXT);
CREATE INDEX IF NOT EXISTS threads ON comments(g,id);`);
  function read(uid) {
    const row = one("select * from wallets where uid=?", uid);
    return row
      ? JSON.parse(row.info)
      : {
          code: key().slice(0, 16),
          earned: 0,
          cells: {},
          days: [],
          awards: {},
          games: [],
          invited: 0,
          played: 0,
        };
  }
  function save(uid, w) {
    run(
      "insert into wallets values(?,?,?) on conflict(uid) do update set info=excluded.info",
      uid,
      w.code,
      JSON.stringify(w),
    );
  }
  function credit(w, id, n) {
    if (!Object.hasOwn(w.awards, id)) {
      w.awards[id] = n;
      w.earned += n;
    }
  }
  return function rewards(me, p = {}) {
    let result = {};
    transaction(() => {
      const uid = me?.id,
        g = p.game,
        a = p.action;
      if (g) {
        check(
          Number.isSafeInteger(g) &&
            one("select id from games where id=? and live is not null", g),
        );
        if (a === "vote" && uid) {
          check([1, -1, 0].includes(p.vote));
          run("insert or replace into votes values(?,?,?)", g, uid, p.vote);
        }
        if (a === "comment" && uid) {
          limit("comment" + uid, 6);
          run(
            "insert into comments(g,u,body) values(?,?,?)",
            g,
            uid,
            field(p.body, 300),
          );
        }
        result.social = {
          ...one(
            "select count(case when v=1 then 1 end) as up,count(case when v=-1 then 1 end) as down from votes where g=?",
            g,
          ),
          vote:
            one("select v from votes where g=? and u=?", g, uid || 0)?.v || 0,
          comments: all(
            "select c.id,studio,body from comments c join users on users.id=u where g=? order by c.id desc limit 50",
            g,
          ),
        };
      }
      if (!uid) {
        check(!a, "Sign in first", 401);
        return;
      }
      const w = read(uid),
        now = Date.now(),
        day = Math.floor(now / 86400000),
        week = Math.floor((day + 3) / 7);
      if (
        a === "register" &&
        !one("select uid from wallets where uid=?", uid) &&
        typeof p.ref === "string"
      ) {
        const parent = one("select uid from wallets where code=?", p.ref);
        if (parent && parent.uid !== uid) {
          w.parent = parent.uid;
          const r = read(parent.uid);
          r.invited++;
          save(parent.uid, r);
        }
      }
      if (w.day !== day) {
        w.day = day;
        w.time = {};
        delete w.tick;
      }
      if (w.week !== week) {
        w.week = week;
        w.days = [];
      }
      if (!w.days.includes(day)) w.days.push(day);
      if (a === "pulse" && g) {
        if (!w.games.includes(g)) w.games.push(g);
        if (w.parent) {
          const r = read(w.parent);
          credit(r, "Friend " + ++r.played, 50);
          save(w.parent, r);
          delete w.parent;
        }
        if (w.tick && w.last === g && now - w.tick < 16000)
          w.time[g] = (w.time[g] || 0) + Math.max(0, now - w.tick);
        w.tick = now;
        w.last = g;
      }
      const times = Object.values(w.time),
        minutes = Math.floor(times.reduce((x, y) => x + y, 0) / 60000);
      const quests = [
        ["Welcome aboard", "Create a PlayVolt account", 1, 1, 60],
        [
          "Daily reader",
          "Open a chapter in the library",
          Number(
            !!one(
              "select 1 from readingdays where uid=? and day=date('now')",
              uid,
            ),
          ),
          1,
          5,
          day,
        ],
        ["First flight", "Play your first game", w.games.length, 1, 10],
        ["Explorer", "Try five games", w.games.length, 5, 50],
        [
          "Critic",
          "Vote on three games",
          one("select count(*) n from votes where u=? and v!=0", uid).n,
          3,
          25,
        ],
        [
          "Conversation",
          "Leave a game comment",
          Number(!!one("select id from comments where u=?", uid)),
          1,
          15,
        ],
        [
          "Variety",
          "Play three games for a minute each",
          times.filter((t) => t >= 60000).length,
          3,
          40,
          day,
        ],
        ["Warm up", "Play for five minutes", minutes, 5, 20, day],
        ["Marathon", "Play for twenty minutes", minutes, 20, 75, day],
        ["Regular", "Visit on three days", w.days.length, 3, 80, week],
        [
          "Collector",
          "Complete a canvas",
          Object.entries(w.cells).filter(
            ([i, c]) => c.length === (7 + Number(i)) ** 2,
          ).length,
          1,
          30,
        ],
      ].map(([name, desc, n, max, value, period]) => {
        const id = name + (period ?? "");
        if (n >= max) {
          if (
            !w.awards[id] &&
            ["Daily reader", "Warm up", "Variety"].includes(String(name))
          )
            w.loyalty = (w.loyalty || 0) + (name === "Variety" ? 20 : 10);
          credit(w, id, value);
        }
        return {
          name,
          desc,
          n: w.awards[id] ? max : Math.min(n, max),
          max,
          value,
          cycle: period === week ? "Weekly" : period === day ? "Daily" : "Once",
        };
      });
      const balance = () =>
        w.earned - (w.storeSpent || 0) - Object.values(w.cells).flat().length;
      if (a === "reveal") {
        check(Number.isInteger(p.card) && p.card >= 0 && p.card < 11);
        const cells = (w.cells[p.card] ??= []);
        check(Array.isArray(p.indices) && p.indices.length <= 289);
        for (const i of p.indices) {
          check(Number.isInteger(i) && i >= 0 && i < (7 + p.card) ** 2);
          if (!cells.includes(i)) {
            if (balance() <= 0) break;
            cells.push(i);
          }
        }
        if (cells.length === (7 + p.card) ** 2) {
          credit(w, "Collector", 30);
          quests.at(-1).n = 1;
        }
      }
      if (a === "seen") w.seen = w.earned;
      save(uid, w);
      result.wallet = {
        quests,
        balance: balance(),
        loyalty: w.loyalty || 0,
        earned: w.earned,
        cells: w.cells,
        code: w.code,
        invited: w.invited,
        played: w.played,
        unread: w.earned - (w.seen || 0),
      };
    });
    return result;
  };
}
