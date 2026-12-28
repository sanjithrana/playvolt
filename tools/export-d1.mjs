// Generates seed-d1.sql for Cloudflare D1 from PlayVolt's live curated SQLite catalog.
// Usage: node export-d1.mjs && npx wrangler d1 execute playvolt-db --remote --file=seed-d1.sql
import { DatabaseSync } from "node:sqlite";
import { writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const DATA_DIR = process.env.DATA_DIR || resolve(homedir(), ".playvolt");
const db = new DatabaseSync(join(DATA_DIR, "portal.db"));

function sqlVal(v) {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "0";
  return "'" + String(v).replace(/'/g, "''") + "'";
}

const lines = [
  "-- Auto-generated PlayVolt D1 seed (curated live catalog, metadata & open-source credits)",
  "-- Game binaries are served directly from Cloudflare Pages /play/* or R2.",
  "",
];

const games = db
  .prepare("select id, uid, live, featured, plays, sponsor, url from games where live is not null order by id")
  .all();
const gameIds = new Set(games.map((g) => g.id));

for (const g of games) {
  lines.push(
    `INSERT OR IGNORE INTO games(id,uid,live,featured,plays,sponsor,url) VALUES(${[g.id, 0, g.live, g.featured, g.plays, g.sponsor, g.url].map(sqlVal).join(",")});`,
  );
}

const builds = db
  .prepare("select id, gid, title, genre, details, cover, code, status, note, created from builds where status='Live' order by id")
  .all()
  .filter((b) => gameIds.has(b.gid));

const liveCodes = new Set(builds.map((b) => b.code));

for (const b of builds) {
  lines.push(
    `INSERT OR IGNORE INTO builds(id,gid,title,genre,details,cover,code,status,note,created) VALUES(${[b.id, b.gid, b.title, b.genre, b.details, b.cover, b.code, b.status, b.note, b.created].map(sqlVal).join(",")});`,
  );
}

for (const l of db.prepare("select code, stage, engine, controls, devices, initial from launch").all()) {
  if (!liveCodes.has(l.code)) continue;
  lines.push(
    `INSERT OR IGNORE INTO launch(code,stage,engine,controls,devices,initial) VALUES(${[l.code, l.stage, l.engine, l.controls, l.devices, l.initial].map(sqlVal).join(",")});`,
  );
}

for (const m of db.prepare("select * from game_meta").all()) {
  if (!gameIds.has(m.gid)) continue;
  lines.push(
    `INSERT OR REPLACE INTO game_meta(gid,orientation,width,height,languages,child_friendly,no_blood,exclusive,has_iap,multiplayer,collection,age_rating,extra_tags) VALUES(${[m.gid, m.orientation, m.width, m.height, m.languages, m.child_friendly, m.no_blood, m.exclusive, m.has_iap, m.multiplayer, m.collection, m.age_rating, m.extra_tags].map(sqlVal).join(",")});`,
  );
}

for (const c of db.prepare("select * from game_credits").all()) {
  if (!gameIds.has(c.gid)) continue;
  lines.push(
    `INSERT OR REPLACE INTO game_credits(gid,source,author,license,repo_url,copyright_notice,notes) VALUES(${[c.gid, c.source, c.author, c.license, c.repo_url, c.copyright_notice, c.notes].map(sqlVal).join(",")});`,
  );
}

writeFileSync(resolve("seed-d1.sql"), lines.join("\n") + "\n", "utf8");
console.log(
  JSON.stringify({
    file: "seed-d1.sql",
    games: games.length,
    builds: builds.length,
    statements: lines.length - 3,
  }),
);
