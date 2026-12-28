import http from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { gzipSync } from "node:zlib";
import { homedir } from "node:os";
import {
  mkdirSync,
  existsSync,
  writeFileSync,
  readFileSync,
  unlinkSync,
} from "node:fs";
import { extname, resolve } from "node:path";
import { unzipSync } from "fflate";
const port = Number(process.env.PORT || 5174),
  dir = process.env.DATA_DIR || resolve(homedir(), ".playvolt");
const publicOrigin = process.env.PUBLIC_ORIGIN;
if (
  publicOrigin &&
  (!publicOrigin.startsWith("https://") ||
    new URL(publicOrigin).origin !== publicOrigin)
)
  throw Error("PUBLIC_ORIGIN must be an HTTPS origin without a trailing slash");
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(dir + "/portal.db"),
  key = () => randomBytes(24).toString("hex"),
  tokenFile = dir + "/owner-key.txt";
import { installMedia } from "./media.mjs";
import {installFeed} from "./feed.mjs";
installMedia(db);
const feed=installFeed(db);
const run = (sql, ...a) => db.prepare(sql).run(...a),
  one = (sql, ...a) => db.prepare(sql).get(...a),
  all = (sql, ...a) => db.prepare(sql).all(...a);
db.exec(`PRAGMA journal_mode=WAL;
PRAGMA synchronous=NORMAL;
PRAGMA busy_timeout=5000;
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email UNIQUE,studio,salt,hash,role);
CREATE TABLE IF NOT EXISTS sessions(token PRIMARY KEY,uid,expires);
CREATE TABLE IF NOT EXISTS games(id INTEGER PRIMARY KEY,uid,live,featured DEFAULT 0,plays DEFAULT 0,sponsor DEFAULT '',url DEFAULT '');
CREATE TABLE IF NOT EXISTS builds(id INTEGER PRIMARY KEY,gid,title,genre,details,cover,code UNIQUE,status,note DEFAULT '',created DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS files(code,path,content BLOB,PRIMARY KEY(code,path));
CREATE TABLE IF NOT EXISTS settings(id PRIMARY KEY,share,ads,uploads);
INSERT OR IGNORE INTO settings VALUES(1,70,0,1);
CREATE TABLE IF NOT EXISTS income(id INTEGER PRIMARY KEY,gid,gross,share,earned,reference,created DEFAULT CURRENT_TIMESTAMP);`);
if (!one("select id from users where role='owner'") && !existsSync(tokenFile))
  writeFileSync(tokenFile, key(), { mode: 0o600 });
if (!one("select id from games")) {
  for (let [i, [name, genre, desc]] of [
    [
      "Starfall Vanguard",
      "Action",
      "Pilot a starfighter through six waves. Collect upgrades and destroy the flagship.",
    ],
    [
      "Sunstone Circuit",
      "Puzzle",
      "Rotate ancient conduits to restore power to every shrine in 12 temples.",
    ],
    [
      "Flux Rider",
      "Racing",
      "Thread the gates, build a streak and beat the clock on three sky courses.",
    ],
  ].entries()) {
    run(
      "insert into games(id,uid,live,featured) values(?,0,?,?)",
      i + 1,
      i + 1,
      i === 0 ? 1 : 0,
    );
    run(
      "insert into builds(gid,title,genre,details,cover,code,status) values(?,?,?,?,?,?,'Live')",
      i + 1,
      name,
      genre,
      desc,
      "/art" + i + ".webp",
      "native" + i,
    );
  }
}
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".wasm": "application/wasm",
};
import { setupAds } from "./ads.mjs";
const adManager=setupAds(db,check);
function check(ok, m = "Access denied", status = 403) {
  if (!ok) throw Object.assign(Error(m), { status });
}
function field(v, n = 100) {
  check(
    typeof v === "string" && v.trim() && v.length <= n,
    "Check text fields and lengths",
    400,
  );
  return v.trim();
}
import { setupRewards } from "./wallet.mjs";
const rewards = setupRewards({
  db,
  one,
  all,
  run,
  transaction,
  check,
  field,
  key,
  limit,
});
db.exec(
  "create table if not exists licenses(id integer primary key, uid integer, titles text, kind text, brief text, status text default 'Pending', reply text default '')",
);
db.exec(
  "create table if not exists dailyplays(day text,g integer,n integer,primary key(day,g))",
);
import { setupStore } from "./store.mjs";
const shop = setupStore({
  db,
  one,
  all,
  run,
  check,
  field,
  transaction,
  limit,
  rewards,
});
const limits = new Map();
function limit(k, max) {
  let t = Date.now(),
    a = limits.get(k) || [0, t + 60000];
  if (t > a[1]) a = [0, t + 60000];
  limits.set(k, a);
  check(++a[0] <= max, "Try again in one minute", 429);
}
function transaction(fn) {
  db.exec("begin immediate");
  try {
    fn();
    db.exec("commit");
  } catch (e) {
    db.exec("rollback");
    throw e;
  }
}
function unpack(p) {
  const data = p.raw || Buffer.from(field(p.data, 14500000), "base64");
  check(
    data.length > 0 && data.length <= p.max,
    "Build exceeds launch limit",
    400,
  );
  if (!p.zip) return { "index.html": data };
  let total = 0,
    count = 0,
    files;
  try {
    files = unzipSync(data, {
      filter: (f) => {
        if (f.name.endsWith("/")) return false;
        total += f.originalSize;
        if (
          total > p.max ||
          ++count > 1500 ||
          f.name.length > 200 ||
          /[:\\?#%]/.test(f.name) ||
          f.name.split("/").some((n) => !n || n.startsWith("."))
        )
          throw Error();
        return true;
      },
    });
  } catch {
    check(false, "Invalid ZIP, unsupported filename or archive too large", 400);
  }
  check(files["index.html"]?.length, "Put index.html at the ZIP root", 400);
  return files;
}
import sharp from "sharp";
import { universe } from "./universe.mjs";
import { firstEditions } from "./first-editions.mjs";
const worlds = universe({
  db,
  run,
  one,
  all,
  field,
  check,
  transaction,
  limit,
  key,
});
await firstEditions(db);
import { execFileSync } from "node:child_process";
db.exec(`create table if not exists rules(days,players,score);
insert into rules select 7,500,16 where not exists(select * from rules);
create table if not exists launch(code primary key,stage,engine,controls,devices,initial);
create table if not exists media(code,name,type,data blob,primary key(code,name));
create table if not exists trials(gid primary key,start);
create table if not exists visits(gid,visitor,first,last,primary key(gid,visitor));
create table if not exists metrics(gid primary key,views default 0,clicks default 0,sessions default 0,seconds default 0,errors default 0,loads default 0,ms default 0,loaded default 0,started default 0);
create table if not exists paid(receipt primary key,ref);`);
try {
  db.exec("alter table metrics add column loaded integer default 0");
} catch {}
try {
  db.exec("alter table metrics add column started integer default 0");
} catch {}
import { seedOriginals } from "./seed-catalog.mjs";
seedOriginals(db);
import { setupPortalExt } from "./portal-ext.mjs";
function stats(id) {
  const rule = one("select * from rules"),
    t = one("select start from trials where gid=?", id);
  const days = t ? Math.floor((Date.now() - t.start) / 86400000) : 0;
  const { players, returns } = one(
    "select count(*) players,count(case when last-first>=86400000 then 1 end) returns from visits where gid=?",
    id,
  );
  const m = one("select * from metrics where gid=?", id) || {};
  let ctr = Math.min(100, (100 * m.clicks) / m.views || 0),
    retention = (100 * returns) / players || 0,
    avg = m.seconds / m.sessions || 0,
    load = m.ms / m.loads / 1000 || 0,
    crash = Math.min(100, (100 * m.errors) / m.sessions || 0),
    loaded = m.loaded || 0,
    started = m.started || 0,
    c2p = loaded
      ? Math.min(100, (100 * started) / loaded)
      : m.loads
        ? Math.min(100, (100 * m.sessions) / m.loads)
        : 0;
  let score = m.sessions
    ? Math.floor(
        Math.min(4, ctr / 2) +
          Math.min(4, retention / 5) +
          Math.min(4, avg / 30) +
          (m.loads ? Math.min(4, 20 / load) : 0) +
          Math.max(0, 4 - crash / 2),
      )
    : 0;
  return {
    days,
    players,
    ctr,
    retention,
    avg,
    load,
    crash,
    loaded,
    started,
    c2p,
    score,
    eligible:
      days >= rule.days && players >= rule.players && score >= rule.score,
  };
}
function log(p) {
  const id = p.id;
  check(one("select id from games where live is not null and id=?", id));
  run("insert or ignore into metrics(gid) values(?)", id);
  const add = (col, n = 1) =>
    run("update metrics set " + col + "=" + col + "+? where gid=?", n, id);
  if (p.event === "view") add("views");
  if (p.event === "click") add("clicks");
  if (p.event === "time") add("seconds", 10);
  if (p.event === "error") add("errors");
  if (p.event === "loaded") add("loaded");
  if (p.event === "gameplay") add("started");
  if (p.event === "load") {
    add("loads");
    add("ms", Math.min(120000, Math.max(1, Number(p.ms) || 1)));
    add("started");
  }
  if (p.event === "start") {
    const visitor = field(p.visitor);
    run(
      "insert into visits values(?,?,?,?) on conflict(gid,visitor) do update set last=excluded.last",
      id,
      visitor,
      Date.now(),
      Date.now(),
    );
    add("sessions");
  }
}
async function assets(p, form, full) {
  let items = [];
  for (const name of ["portrait", "square", "wideVideo", "tallVideo"]) {
    const file = form?.get(name);
    if (!file?.size) {
      check(!full, "Full launch requires all covers and both videos", 400);
      continue;
    }
    const video = name.endsWith("Video");
    check(
      file.size < (video ? 50000000 : 10000000),
      "Media size exceeded",
      400,
    );
    const data = Buffer.from(await file.arrayBuffer());
    if (video) {
      const streams = JSON.parse(
        execFileSync(
          "ffprobe",
          [
            "-v",
            "error",
            "-protocol_whitelist",
            "pipe",
            "-f",
            "mov",
            "-show_streams",
            "-of",
            "json",
            "pipe:0",
          ],
          { input: data, timeout: 12000, windowsHide: true },
        ),
      ).streams;
      const v = streams[0];
      check(
        streams.length === 1 &&
          v.codec_type === "video" &&
          v.duration >= 15 &&
          v.duration <= 20 &&
          (name === "wideVideo" ? v.width > v.height : v.height > v.width),
        "Use silent 15–20 second landscape and portrait MP4s",
        400,
      );
      items.push([name, "video/mp4", data]);
    } else {
      const m = await sharp(data).metadata();
      check(
        ["jpeg", "png", "webp"].includes(m.format) &&
          (name === "square" ? m.width === m.height : m.height > m.width),
        "Check portrait and square cover dimensions",
        400,
      );
      items.push([name, "image/" + m.format, data]);
    }
  }
  return items;
}
const view = `select coalesce(l.stage,'Full') stage,l.controls,l.devices,l.engine,l.initial,(select group_concat(name) from media where code=b.code) assets,g.id,g.uid,g.plays,g.featured,g.sponsor,g.url,b.id version,b.title,b.genre,b.details,case when b.cover like 'data:%' then '/covers/'||b.code else b.cover end cover,b.code,b.status,b.note,b.created,coalesce(u.studio,'PlayVolt Originals') studio from games g join builds b on g.id=b.gid left join launch l on l.code=b.code left join users u on u.id=g.uid`;
const ext = setupPortalExt({
  db,
  one,
  all,
  run,
  check,
  field,
  key,
  limit,
  view,
});
db.exec(`
CREATE INDEX IF NOT EXISTS idx_sessions_uid ON sessions(uid);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires);
CREATE INDEX IF NOT EXISTS idx_games_live ON games(live);
CREATE INDEX IF NOT EXISTS idx_games_featured ON games(featured DESC, plays DESC);
CREATE INDEX IF NOT EXISTS idx_builds_gid ON builds(gid);
CREATE INDEX IF NOT EXISTS idx_builds_status ON builds(status);
CREATE INDEX IF NOT EXISTS idx_builds_genre ON builds(genre);
CREATE INDEX IF NOT EXISTS idx_meta_collection ON game_meta(collection);
CREATE INDEX IF NOT EXISTS idx_meta_safe ON game_meta(child_friendly, no_blood);
CREATE INDEX IF NOT EXISTS idx_dailyplays_day ON dailyplays(day);
CREATE INDEX IF NOT EXISTS idx_ratings_gid ON ratings(gid);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status, id DESC);
`);
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  try {
    run("delete from sessions where expires<?", now);
  } catch {}
  for (const [k, v] of limits) {
    if (now > v[1]) limits.delete(k);
  }
}, 600000);
cleanupTimer.unref();
const COMPRESSIBLE =
  /^(application\/(json|xml|rss\+xml|javascript)|text\/|image\/svg\+xml)/i;
const server = http.createServer(async (req, res) => {
  const send = (v, type = "application/json") => {
    res.setHeader("Content-Type", type);
    let body =
      type === "application/json" && !(v instanceof Uint8Array)
        ? Buffer.from(JSON.stringify(v), "utf8")
        : typeof v === "string"
          ? Buffer.from(v, "utf8")
          : Buffer.isBuffer(v)
            ? v
            : Buffer.from(v);
    const ae = String(req.headers["accept-encoding"] || "");
    if (
      body.length >= 1024 &&
      COMPRESSIBLE.test(type) &&
      /\bgzip\b/i.test(ae) &&
      !res.getHeader("Content-Encoding")
    ) {
      body = gzipSync(body, { level: 6 });
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
    }
    res.setHeader("Content-Length", body.length);
    res.end(body);
  };
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  );
  if (publicOrigin)
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains; preload",
    );
  try {
    check((req.url || "").length <= 4096, "URI too long", 414);
    const origin = publicOrigin || "http://" + req.headers.host;
    check(
      publicOrigin
        ? req.headers.host === new URL(publicOrigin).host
        : [
            "localhost:" + port,
            "127.0.0.1:" + port,
            ...(port === 5174 ? ["localhost:5173", "127.0.0.1:5173"] : []),
          ].includes(req.headers.host),
    );
    const parsedUrl = new URL(req.url, origin);
    const path = decodeURIComponent(parsedUrl.pathname);
    if(path==="/api/arcade" && req.method==="GET")return send(feed(parsedUrl.searchParams));
    const poster = path.match(/^\/api\/poster\/(\d+)$/);
    if (poster && req.method === "GET") {
      const part = one(
        "select digest from hostedParts join hosted on item=hosted.id join directory d on item=d.id where item=? and seq=1 and format='comic' and state='Listed' and redistribution=1",
        +poster[1],
      );
      check(part, "Unavailable", 404);
      res.setHeader("Cache-Control", "private,max-age=3600");
      const key = part.digest + "-portrait1";
      let image = one("select image from portraits where digest=?", key)?.image;
      if (!image) {
        const src = one(
          "select body from hostedParts where item=? and seq=1",
          +poster[1],
        );
        image = await sharp(src.body)
          .resize(460, 610, {
            fit: "cover",
            position: sharp.strategy.attention,
          })
          .webp({ quality: 83 })
          .toBuffer();
        run("insert or ignore into portraits values(?,?)", key, image);
      }
      return send(image, "image/webp");
    }
    const media = path.match(/^\/api\/media\/(\d+)\/(\d+)$/);
    if (media && ["GET", "HEAD"].includes(req.method)) {
      const args = [+media[1], +media[2]];
      const part = one(
        "select format,length(body) n,digest from hostedParts p join hosted h on p.item=h.id join directory d on d.id=h.id where p.item=? and p.seq=? and d.state='Listed' and d.redistribution=1",
        ...args,
      );
      check(part, "Unavailable", 404);
      const mime = {
        text: "text/plain; charset=utf-8",
        comic: "image/jpeg",
        audio: "audio/mpeg",
      }[part.format];
      check(mime, "Invalid format", 404);
      res.setHeader("Content-Type", mime);
      res.setHeader("Cache-Control", "private, max-age=0, must-revalidate");
      const etag = '"' + part.digest + '"';
      res.setHeader("ETag", etag);
      if (req.headers["if-none-match"] === etag) {
        res.writeHead(304);
        return res.end();
      }
      let start = 0,
        end = part.n - 1;
      res.setHeader("Accept-Ranges", "bytes");
      if (req.headers.range) {
        const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
        if (m) {
          start = m[1] ? Number(m[1]) : Math.max(0, part.n - Number(m[2]));
          if (m[1] && m[2]) end = Math.min(end, Number(m[2]));
        }
        if (!m || start > end) {
          res.writeHead(416, { "Content-Range": "bytes */" + part.n });
          return res.end();
        }
        res.statusCode = 206;
        res.setHeader(
          "Content-Range",
          "bytes " + start + "-" + end + "/" + part.n,
        );
      }
      res.setHeader("Content-Length", end - start + 1);
      if (req.method === "HEAD") return res.end();
      function stream() {
        while (start <= end && !res.destroyed) {
          const size = Math.min(262144, end - start + 1);
          const chunk = one(
            "select substr(body,?,?) data from hostedParts where item=? and seq=?",
            start + 1,
            size,
            ...args,
          );
          if (!chunk || chunk.data.length !== size) return res.destroy();
          start += size;
          if (!res.write(chunk.data)) {
            res.once("drain", () => {
              try {
                stream();
              } catch {
                res.destroy();
              }
            });
            return;
          }
        }
        res.end();
      }
      return stream();
    }
    if (path === "/api/health" && req.method === "GET") {
      one("select 1 as ok");
      const gamesCount =
        one("select count(*) as n from games where live is not null")?.n || 0;
      res.setHeader("Cache-Control", "no-store");
      return send({
        ok: true,
        db: "ok",
        uptime: Math.floor(process.uptime()),
        games: gamesCount,
        version: "2.1.0",
      });
    }
    if (
      req.method === "GET" &&
      ["/api/feed.json", "/api/feed.rss", "/api/credits"].includes(path)
    ) {
      res.setHeader(
        "Cache-Control",
        "public, max-age=180, s-maxage=300, stale-while-revalidate=600",
      );
    }
    if (
      req.method === "GET" &&
      ext.handleGet(path, parsedUrl, origin, res, send)
    )
      return;
    if (/^\/(covers|media|play)\//.test(path)) {
      const code = path.split("/")[2];
      check(
        !one("select 1 from retired where code=?", code) &&
        !one("select 1 from builds where code=? and status='Hidden'", code),
        "Unavailable",
        404,
      );
    }
    if (path.startsWith("/covers/")) {
      const img = one(
        "select cover from builds where code=?",
        path.slice(8),
      )?.cover;
      check(img?.startsWith("data:image/"), "Missing cover", 404);
      res.setHeader("Cache-Control", "private,max-age=86400");
      const [mime, payload] = img.split(",");
      return send(Buffer.from(payload, "base64"), mime.slice(5, -7));
    }
    if (path.startsWith("/media/")) {
      const [, , code, name] = path.split("/"),
        m = one("select * from media where code=? and name=?", code, name);
      check(m, "Missing media", 404);
      return send(m.data, m.type);
    }
    if (path.startsWith("/play/")) {
      let [, , code, ...rest] = path.split("/"),
        f = one(
          "select content from files where code=? and path=?",
          code,
          rest.join("/"),
        );
      check(f, "Missing game file", 404);
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader(
        "Content-Security-Policy",
        `sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' ${origin}/play/${code}/ ${origin}/play/shared100/; style-src 'unsafe-inline' ${origin}/play/${code}/ ${origin}/play/shared100/; img-src data: blob: ${origin}/play/${code}/ ${origin}/play/shared100/; media-src blob: data: ${origin}/play/${code}/; font-src data: ${origin}/play/${code}/ ${origin}/play/shared100/; connect-src ${origin}/play/${code}/; base-uri 'none'; form-action 'none'; frame-ancestors ${origin}`,
      );
      let body = f.content;
      const mime = types[extname(path)] || "application/octet-stream";
      if (extname(path) === ".html") {
        const shim = `<style id="pv-nofit-css">html,body{overflow:hidden!important;overscroll-behavior:none!important;scrollbar-width:none!important}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}</style><script>(function(){try{window.localStorage.getItem("_")}catch(e){var mk=function(){var m=new Map();var o={getItem:function(k){return m.has(String(k))?m.get(String(k)):null},setItem:function(k,v){m.set(String(k),String(v))},removeItem:function(k){m.delete(String(k))},clear:function(){m.clear()},key:function(i){return Array.from(m.keys())[i]||null},get length(){return m.size}};try{Object.setPrototypeOf(o,window.Storage.prototype)}catch(x){}return o};try{Object.defineProperty(window,"localStorage",{value:mk(),configurable:true});Object.defineProperty(window,"sessionStorage",{value:mk(),configurable:true})}catch(x){}}try{var OrigImg=window.Image;window.Image=function(w,h){var i=new OrigImg(w,h);i.crossOrigin="anonymous";return i};window.Image.prototype=OrigImg.prototype}catch(x){}function pvFit(){try{var b=document.body;if(!b)return;var vw=window.innerWidth||0,vh=window.innerHeight||0;if(vw<100||vh<100)return;b.style.transform="";b.style.marginLeft="";b.style.transformOrigin="";var sw=Math.max(b.scrollWidth||0,document.documentElement.scrollWidth||0);var sh=Math.max(b.scrollHeight||0,document.documentElement.scrollHeight||0);if(sw>vw+3||sh>vh+3){var s=Math.min(vw/sw,vh/sh);if(s<0.32)s=0.32;if(s<0.995){b.style.transformOrigin="top left";b.style.transform="scale("+s.toFixed(4)+")";var tx=Math.max(0,Math.round((vw-sw*s)/2));b.style.marginLeft=tx+"px";}}}catch(x){}}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",pvFit);else pvFit();window.addEventListener("load",pvFit);window.addEventListener("resize",pvFit);var n=0,t=setInterval(function(){pvFit();if(++n>=10)clearInterval(t);},400);})();</script>`;
        let html = Buffer.from(body)
          .toString("utf8")
          .replace(
            /https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.\d+\.\d+\/build\/three\.min\.js/gi,
            "/play/shared100/three-0.160.0.min.js",
          )
          .replace(
            /https:\/\/cdn\.jsdelivr\.net\/npm\/phaser@3\.60\.0\/dist\/phaser\.min\.js/gi,
            "/play/shared100/phaser-3.60.0.min.js",
          )
          .replace(
            /https:\/\/cdn\.jsdelivr\.net\/npm\/phaser@3\.55\.2\/dist\/phaser\.min\.js/gi,
            "/play/shared100/phaser-3.55.2.min.js",
          )
          .replace(
            /https:\/\/cdn\.jsdelivr\.net\/npm\/phaser@3\.70\.0\/dist\/phaser\.min\.js/gi,
            "/play/shared100/phaser-3.70.0.min.js",
          )
          .replace(
            /<link[^>]+href=["']https?:\/\/fonts\.googleapis\.com[^"']*["'][^>]*>/gi,
            "",
          );
        body = Buffer.from(
          /<head[^>]*>/i.test(html)
            ? html.replace(/<head[^>]*>/i, (m) => m + shim)
            : shim + html,
          "utf8",
        );
      }
      return send(body, mime);
    }
    res.setHeader("X-Frame-Options", /^\/originals\/(bobbin|meltdown|aquacolor|huelift|skystack|explorers|moonpost|favorite|jigpic)\/index\.html$/.test(path) ? "SAMEORIGIN" : "DENY");
    if (!path.startsWith("/embed/"))
      res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    if(path==="/ads.txt" && ["GET","HEAD"].includes(req.method)){
      res.setHeader("Cache-Control","public,max-age=300");
      return send(adManager.sellers(),"text/plain; charset=utf-8");
    }
    if (!path.startsWith("/api/")) {
      if (["GET","HEAD"].includes(req.method) && (/\.(webp|webm)$/.test(path)||path.startsWith("/originals/"))) {
        const asset = one("SELECT mime,body,digest FROM site_assets WHERE path=?", path);
        check(asset,"Missing artwork",404);
        const tag = '"' + asset.digest + '"';
        res.setHeader("ETag", tag);
        res.setHeader("Cache-Control","public,max-age=3600");
        if (req.headers["if-none-match"] === tag) {
          res.statusCode = 304;
          return res.end();
        }
        return send(asset.body,asset.mime);
      }
      const adminPage = ["/admin","/admin/","/admin/store","/admin/ads"].includes(path);
      if (adminPage) {
        res.setHeader("Cache-Control","no-store");
        res.setHeader("X-Robots-Tag","noindex, nofollow");
      }
      const file = resolve("dist", adminPage || path === "/" ? "index.html" : "." + path);
      check(
        file.startsWith(
          resolve("dist") + (process.platform === "win32" ? "\\" : "/"),
        ) &&
          types[extname(file)] &&
          existsSync(file),
        "Missing page",
        404,
      );
      if (path.startsWith("/assets/"))
        res.setHeader("Cache-Control", "public,max-age=31536000,immutable");
      else if (extname(file) === ".webp")
        res.setHeader("Cache-Control", "private,max-age=3600");
      return send(readFileSync(file), types[extname(file)]);
    }
    const token =
      req.headers.cookie?.match(/(?:^|; )pv=([a-f0-9]+)/)?.[1] || "";
    const me = one(
        "select u.id,studio,email,role from users u join sessions s on s.uid=u.id where token=? and expires>?",
        token,
        Date.now(),
      ),
      admin = me?.role === "owner";
    const settings = {
        ...one("select * from settings"),
        ...one("select * from rules"),
      },
      ip =
        publicOrigin && process.env.TRUST_PROXY === "1"
          ? req.headers["x-real-ip"] || req.socket.remoteAddress
          : req.socket.remoteAddress;
    const storeRoute =
      /^\/api\/(rewards(?:\/|$)|wallet\/|affiliate\/redirect\/|admin\/(rewards|sponsors)\/|ads\/events$)/.test(
        path,
      );
    if (path === "/api/state") res.setHeader("Cache-Control","private,no-store");
    if (storeRoute && req.method === "GET") {
      limit(ip + "shop", 180);
      return await shop({ path, me, admin, ip, req, res, send });
    }
    if (path === "/api/state") {
      const totals = new Map(
        all(
          "select g,count(case when v=1 then 1 end) up,count(case when v=-1 then 1 end) down from votes group by g",
        ).map((row) => [row.g, row]),
      );
      const weekly = new Map(
        all(
          "select g,sum(n) n from dailyplays where day>=date('now','-6 days') group by g",
        ).map((row) => [row.g, row.n]),
      );
      const games = ext.enrichGames(
        all(view + " where b.id=g.live order by g.featured desc,b.id desc").map(
          ({ uid, note, status, ...g }) => ({
            ...(settings.ads && g.stage === "Full"
              ? g
              : { ...g, sponsor: "", url: "" }),
            up: totals.get(g.id)?.up || 0,
            down: totals.get(g.id)?.down || 0,
            weekly: weekly.get(g.id) || 0,
          }),
        ),
      );
      return send({
        games,
        adsManager: admin ? adManager.read() : undefined,
        delivery: publicOrigin && settings.ads && !worlds.capabilities(me).premium && worlds.capabilities(me).display
          ? adManager.delivery(new URL(publicOrigin).hostname) : null,
        worlds: worlds.capabilities(me),
        requests: me
          ? all(
              "select l.*,u.email from licenses l join users u on u.id=l.uid " +
                (admin ? "" : "where l.uid=? ") +
                "order by l.id desc",
              ...(admin ? [] : [me.id]),
            )
          : [],
        wallet: me ? rewards(me).wallet : null,
        settings,
        me,
        setup: existsSync(tokenFile),
        builds: me
          ? ext.enrichGames(
              all(
                view + (admin ? "" : " where g.uid=?") + " order by b.id desc",
                ...(admin ? [] : [me.id]),
              ).map((b) => ({ ...b, stats: stats(b.id) })),
            )
          : [],
        income: me
          ? all(
              "select (select ref from paid where receipt=i.id) paid,i.*,g.uid from income i join games g on g.id=i.gid " +
                (admin ? "" : "where g.uid=? ") +
                "order by i.id desc",
              ...(admin ? [] : [me.id]),
            )
          : [],
        developers: admin
          ? all("select studio,email,id from users where role='developer'")
          : [],
        ...ext.stateExtras(me, admin),
      });
    }
    check(
      req.method === "POST" &&
        req.headers.origin === origin &&
        (req.headers["content-type"] === "application/json" ||
          (me &&
            path === "/api/upload" &&
            req.headers["content-type"]?.startsWith("multipart/form-data"))),
    );
    if (path === "/api/ads/events" || path === "/api/event")
      limit(ip + path, 600);
    else limit(ip, 180);
    let p, form;
    if (req.headers["content-type"].startsWith("multipart")) {
      check(
        Number(req.headers["content-length"]) < 355000000,
        "Upload too large",
        413,
      );
      form = await new Request(origin, {
        method: "POST",
        body: req,
        headers: { "content-type": req.headers["content-type"] },
        duplex: "half",
      }).formData();
      p = JSON.parse(form.get("meta"));
      p.raw = Buffer.from(await form.get("build").arrayBuffer());
    } else {
      let chunks = [],
        bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        check(bytes < 16500000, "Request too large", 413);
        chunks.push(chunk);
      }
      p = JSON.parse(Buffer.concat(chunks).toString());
    }
    if(path === "/api/admin/ads"){
      check(admin);
      adManager.save(p);
      return send({ok:true});
    }
    if (storeRoute && path !== "/api/rewards")
      return await shop({ path, p, me, admin, ip, req, res, send });
    if (path === "/api/worlds") return send(await worlds.handle(me, p, ip));
    if (path === "/api/rewards")
      return send(rewards(me, p.action === "register" ? {} : p));
    if (
      [
        "/api/affiliate/track",
        "/api/rate",
        "/api/report",
        "/api/report/resolve",
        "/api/affiliate",
        "/api/whitelabel",
        "/api/meta",
      ].includes(path)
    ) {
      const out = ext.handlePost(path, p, me, admin, ip);
      return send(out);
    }
    if (path === "/api/license") {
      check(me, "Sign in first", 401);
      if (p.id) {
        check(
          admin &&
            ["Reviewing", "Follow up", "Declined", "Closed"].includes(p.status),
        );
        check(
          run(
            "update licenses set status=?,reply=? where id=?",
            p.status,
            field(p.reply, 500),
            p.id,
          ).changes,
        );
      } else {
        limit("license" + me.id, 5);
        check(
          [
            "License",
            "Rental",
            "Custom branding",
            "Advergame / Reskin",
            "Exclusive distribution",
          ].includes(p.kind) &&
            Array.isArray(p.games) &&
            p.games.length > 0 &&
            p.games.length <= 100,
        );
        const titles = [...new Set(p.games)]
          .map((id) => {
            const game = one(
              "select title from builds b join games g on b.id=g.live where g.id=?",
              id,
            );
            check(game, "Game unavailable", 400);
            return game.title + " (#" + id + ")";
          })
          .join(", ");
        run(
          "insert into licenses(uid,titles,kind,brief) values(?,?,?,?)",
          me.id,
          titles,
          p.kind,
          field(p.brief, 500),
        );
      }
      return send({ ok: true });
    }
    if (path === "/api/account") {
      limit(ip + "auth", 15);
      const email = field(p.email).toLowerCase();
      check(
        /^\S+@\S+\.\S+$/.test(email) &&
          typeof p.password === "string" &&
          p.password.length >= 10 &&
          p.password.length <= 150,
        "Valid email and 10–150 character password required",
        400,
      );
      let u = one("select * from users where email=?", email),
        salt = u?.salt || key(),
        hash = await promisify(scrypt)(p.password, salt, 64);
      if (p.mode === "login") {
        check(
          u && timingSafeEqual(hash, u.hash),
          "Incorrect email or password",
        );
      } else {
        check(
          !one("select id from users where email=?", email),
          "Email already registered",
          409,
        );
        let owner = p.mode === "owner";
        if (owner)
          check(
            existsSync(tokenFile) &&
              p.key?.trim() === readFileSync(tokenFile, "utf8"),
            "Invalid owner key",
          );
        let id = run(
          "insert into users(email,studio,salt,hash,role) values(?,?,?,?,?)",
          email,
          field(p.studio, 48),
          salt,
          hash,
          owner ? "owner" : p.mode === "player" ? "player" : "developer",
        ).lastInsertRowid;
        if (owner) unlinkSync(tokenFile);
        u = { id };
        rewards(u, { action: "register", ref: p.ref });
      }
      const session = key();
      run("delete from sessions where expires<?", Date.now());
      run(
        "insert into sessions values(?,?,?)",
        session,
        u.id,
        Date.now() + 604800000,
      );
      res.setHeader(
        "Set-Cookie",
        "pv=" +
          session +
          "; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800" +
          (publicOrigin ? "; Secure" : ""),
      );
    } else if (path === "/api/logout") {
      run("delete from sessions where token=?", token);
      res.setHeader("Set-Cookie", "pv=; Max-Age=0; Path=/");
    } else if (path === "/api/event") {
      log(p);
    } else if (path === "/api/play") {
      run(
        "insert into dailyplays select date('now'),id,1 from games where id=? and live is not null on conflict(day,g) do update set n=n+1",
        p.id,
      );
      run(
        "update games set plays=plays+1 where id=? and live is not null",
        p.id,
      );
    } else {
      check(me, "Sign in first", 401);
      check(me.role !== "player");
      const game = one("select * from games where id=?", p.id || 0);
      if (path === "/api/upload") {
        check(settings.uploads || admin, "Submissions are paused");
        check(!p.id || (game && (game.uid === me.id || admin)));
        check(p.rights, "Confirm publishing rights", 400);
        limit(ip + "upload", 12);
        const full = p.stage === "Full";
        if (full)
          check(
            game &&
              (stats(game.id).eligible ||
                one(
                  "select id from games where id=? and live is not null and coalesce((select stage from launch where code=(select code from builds where id=games.live)),'Full')='Full'",
                  game.id,
                )),
            "Basic launch targets not met",
          );
        p.max = full ? 250000000 : 50000000;
        const items = await assets(p, form, full);
        const files = unpack(p),
          code = key();
        let cover = field(p.cover, 8000000);
        check(
          !/godot/i.test(p.engine || "") &&
            !Object.keys(files).some((k) => /\.(pck|godot)$/i.test(k)),
          "Godot builds are not accepted",
          400,
        );
        if (cover.startsWith("/covers/"))
          cover =
            one(
              "select cover from builds where code=? and gid=?",
              cover.slice(8),
              p.id || 0,
            )?.cover || "";
        check(
          /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(cover) ||
            cover ===
              one(
                "select cover from builds where gid=? order by id desc",
                p.id || 0,
              )?.cover,
          "PNG, JPG or WebP cover required",
          400,
        );
        if (!cover.startsWith("/")) {
          const m = await sharp(
            Buffer.from(cover.split(",")[1], "base64"),
          ).metadata();
          check(
            m.width > m.height && ["jpeg", "png", "webp"].includes(m.format),
            "Landscape cover required",
            400,
          );
        }
        transaction(() => {
          let id =
            p.id ||
            run("insert into games(uid) values(?)", me.id).lastInsertRowid;
          run(
            "insert into builds(gid,title,genre,details,cover,code,status) values(?,?,?,?,?,?,'Pending')",
            id,
            field(p.title, 60),
            field(p.genre, 30),
            field(p.details, 600),
            cover,
            code,
          );
          const size = Object.values(files).reduce((n, f) => n + f.length, 0);
          const initial = full ? Number(p.initial) * 1000000 : size;
          check(
            initial > 0 && initial <= 50000000,
            "Initial download must be at most 50 MB",
            400,
          );
          if (full)
            check(
              Object.keys(files).some((k) => k.endsWith("playvolt.js")) &&
                Object.entries(files).some(
                  ([k, v]) =>
                    /\.(js|html)$/.test(k) &&
                    Buffer.from(v).includes("PlayVolt.gameplay.start("),
                ),
              "Bundle playvolt.js and call PlayVolt.gameplay.start()",
              400,
            );
          run(
            "insert into launch values(?,?,?,?,?,?)",
            code,
            full ? "Full" : "Basic",
            field(p.engine || "HTML5"),
            field(p.controls || p.details, 600),
            field(p.devices || "Desktop"),
            initial,
          );
          for (const item of items)
            run("insert into media values(?,?,?,?)", code, ...item);
          for (const [path, data] of Object.entries(files))
            run("insert into files values(?,?,?)", code, path, data);
          ext.saveMeta(id, p);
        });
      } else {
        check(admin, "Owner access required");
        if (path === "/api/paid") {
          check(
            one("select id from income where id=? and earned>0", p.receipt),
          );
          run("insert into paid values(?,?)", p.receipt, field(p.ref));
        } else if (path === "/api/settings") {
          if (p.days !== undefined) {
            let vals = [+p.days, +p.players, +p.score];
            check(
              vals.every((n) => Number.isSafeInteger(n) && n >= 0) &&
                vals[2] <= 20 &&
                Number.isInteger(p.share) &&
                p.share >= 0 &&
                p.share <= 100,
              "Invalid thresholds",
              400,
            );
            run("update rules set days=?,players=?,score=?", ...vals);
          }

          check(
            Number.isInteger(p.share) && p.share >= 0 && p.share <= 100,
            "Share must be 0–100%",
            400,
          );
          run(
            "update settings set share=?,ads=?,uploads=?",
            p.share,
            +!!p.ads,
            +!!p.uploads,
          );
        } else {
          check(game, "Unknown game", 404);
          let id = game.id;
          if (path === "/api/review") {
            const b = one(
              "select * from builds where id=? and gid=?",
              p.version,
              id,
            );
            check(b);
            transaction(() => {
              if (p.action === "reset") {
                run("delete from visits where gid=?", id);
                run("delete from metrics where gid=?", id);
                run(
                  "insert or replace into trials values(?,?)",
                  id,
                  Date.now(),
                );
              } else if (p.action === "publish") {
                check(
                  !one(
                    "select 1 from launch where code=? and lower(engine)='godot'",
                    b.code,
                  ),
                  "Godot games are disabled",
                );
                const stage = one(
                  "select stage from launch where code=?",
                  b.code,
                )?.stage;
                if (stage === "Basic")
                  run(
                    "insert or ignore into trials values(?,?)",
                    id,
                    Date.now(),
                  );
                if (
                  stage === "Full" &&
                  b.status === "Pending" &&
                  one("select gid from trials where gid=?", id) &&
                  !one(
                    "select 1 from builds join launch using(code) where gid=? and stage='Full' and status in ('Live','Archived','Hidden')",
                    id,
                  )
                )
                  check(stats(id).eligible, "Targets no longer met");

                run(
                  "update builds set status='Archived' where gid=? and status='Live'",
                  id,
                );
                run("update builds set status='Live',note='' where id=?", b.id);
                run("update games set live=? where id=?", b.id, id);
              } else if (p.action === "hide" && game.live === b.id) {
                run("update builds set status='Hidden' where id=?", b.id);
                run("update games set live=null where id=?", id);
              } else {
                check(p.action === "return" && game.live !== b.id);
                run(
                  "update builds set status='Changes requested',note=? where id=?",
                  field(p.note, 500),
                  b.id,
                );
              }
            });
          } else if (path === "/api/edit") {
            check(
              !p.sponsor ||
                (/^https:\/\//i.test(p.url) && new URL(p.url).hostname),
              "Use an HTTPS sponsor link",
              400,
            );
            transaction(() => {
              run(
                "update games set featured=?,sponsor=?,url=? where id=?",
                +!!p.featured,
                p.sponsor ? field(p.sponsor, 80) : "",
                p.sponsor ? field(p.url, 500) : "",
                id,
              );
              run(
                "update builds set title=?,genre=?,details=? where gid=? and id=?",
                field(p.title, 60),
                field(p.genre, 30),
                field(p.details, 600),
                id,
                p.version,
              );
              ext.saveMeta(id, p);
            });
          } else if (path === "/api/income") {
            check(
              game.live &&
                !one(
                  "select 1 from builds join launch using(code) where id=? and stage='Basic'",
                  game.live,
                ),
              "Only full launches earn revenue",
            );
            check(
              Number.isSafeInteger(p.gross) &&
                p.gross > 0 &&
                p.gross <= 1000000000,
              "Invalid payment amount",
              400,
            );
            const traffic=p.traffic ?? "platform";
            check(["direct","platform"].includes(traffic),"Invalid source",400);
            const share=game.uid ? (traffic==="direct"?100:settings.share) : 0;
            const ref=field(p.reference).trim();
            check(ref && !one("select id from income where gid=? and reference=? and traffic=?",id,ref,traffic),"Duplicate or missing reference",409);
            run(
              "insert into income(gid,gross,share,earned,reference,traffic) values(?,?,?,?,?,?)",
              id,p.gross,share,Number((BigInt(p.gross)*BigInt(share)+50n)/100n),ref,traffic,
            );
          } else check(false, "Unknown operation", 404);
        }
      }
    }
    send({ ok: true });
  } catch (e) {
    res.statusCode = e.status || 400;
    if (res.statusCode === 429) res.setHeader("Retry-After", "60");
    send({ error: e.status ? e.message : "Invalid request" });
  }
});
server.requestTimeout = 60000;
server.headersTimeout = 15000;
server.keepAliveTimeout = 65000;
server.listen(
  port,
  publicOrigin || process.env.BIND_CONTAINER === "1" ? "0.0.0.0" : "127.0.0.1",
  () => console.log("PlayVolt on http://localhost:" + port),
);
let shuttingDown = false;
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    if (shuttingDown) return;
    shuttingDown = true;
    clearInterval(cleanupTimer);
    server.close(() => {
      try {
        db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
        db.close();
      } catch {}
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  });
}
