// Builds a complete, verified Cloudflare Pages bundle directly into dist/
// Leaves public/ and Git clean while exporting all live games, covers, site_assets, feeds & headers.
import { DatabaseSync } from "node:sqlite";
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { homedir } from "node:os";

const OUT = resolve("dist");
const DATA_DIR = process.env.DATA_DIR || resolve(homedir(), ".playvolt");
const PUBLIC_URL = (process.env.PUBLIC_URL || "https://playvolt.pages.dev").replace(/\/$/, "");

// 1. Clean Vite build first
console.log("Running vite build...");
execSync("npm.cmd run build", { stdio: "inherit" });

const db = new DatabaseSync(join(DATA_DIR, "portal.db"), { readOnly: true });

// 2. Export site_assets from data/media.sqlite (art0.webp, art1.webp, art2.webp, posters, etc.)
let assetCount = 0;
if (existsSync(resolve("data/media.sqlite"))) {
  const mdb = new DatabaseSync(resolve("data/media.sqlite"), { readOnly: true });
  for (const row of mdb.prepare("SELECT path, body FROM site_assets").iterate()) {
    const rel = String(row.path).replace(/^\/+/, "");
    if (!rel || rel.includes("..")) continue;
    const outPath = join(OUT, rel);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, Buffer.from(row.body));
    assetCount++;
  }
  mdb.close();
}

const SANDBOX_SHIM = `<style id="pv-nofit-css">html,body{overflow:hidden!important;overscroll-behavior:none!important;scrollbar-width:none!important}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}</style><script>(function(){try{window.localStorage.getItem("_")}catch(e){var mk=function(){var m=new Map();var o={getItem:function(k){return m.has(String(k))?m.get(String(k)):null},setItem:function(k,v){m.set(String(k),String(v))},removeItem:function(k){m.delete(String(k))},clear:function(){m.clear()},key:function(i){return Array.from(m.keys())[i]||null},get length(){return m.size}};try{Object.setPrototypeOf(o,window.Storage.prototype)}catch(x){}return o};try{Object.defineProperty(window,"localStorage",{value:mk(),configurable:true});Object.defineProperty(window,"sessionStorage",{value:mk(),configurable:true})}catch(x){}}try{var OrigImg=window.Image;window.Image=function(w,h){var i=new OrigImg(w,h);i.crossOrigin="anonymous";return i};window.Image.prototype=OrigImg.prototype}catch(x){}function pvFit(){try{var b=document.body;if(!b)return;var vw=window.innerWidth||0,vh=window.innerHeight||0;if(vw<100||vh<100)return;b.style.transform="";b.style.marginLeft="";b.style.transformOrigin="";var sw=Math.max(b.scrollWidth||0,document.documentElement.scrollWidth||0);var sh=Math.max(b.scrollHeight||0,document.documentElement.scrollHeight||0);if(sw>vw+3||sh>vh+3){var s=Math.min(vw/sw,vh/sh);if(s<0.32)s=0.32;if(s<0.995){b.style.transformOrigin="top left";b.style.transform="scale("+s.toFixed(4)+")";var tx=Math.max(0,Math.round((vw-sw*s)/2));b.style.marginLeft=tx+"px";}}}catch(x){}}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",pvFit);else pvFit();window.addEventListener("load",pvFit);window.addEventListener("resize",pvFit);var n=0,t=setInterval(function(){pvFit();if(++n>=10)clearInterval(t);},400);})();</script>`;

function xmlEsc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// 3. Load live games, meta, ratings, credits, settings
const totals = new Map(db.prepare("select g,count(case when v=1 then 1 end) up,count(case when v=-1 then 1 end) down from votes group by g").all().map((r) => [r.g, r]));
const weekly = new Map(db.prepare("select g,sum(n) n from dailyplays where day>=date('now','-6 days') group by g").all().map((r) => [r.g, r.n]));
const metaMap = new Map(db.prepare("select * from game_meta").all().map((r) => [r.gid, r]));
const ratingMap = new Map(db.prepare("select gid, avg(stars) avgStars, count(*) ratingCount from ratings group by gid").all().map((r) => [r.gid, r]));
const creditsMap = new Map(db.prepare("select * from game_credits").all().map((r) => [r.gid, r]));
const settings = { ...db.prepare("select * from settings").get(), ...db.prepare("select * from rules").get() };

const rawGames = db
  .prepare(`select coalesce(l.stage,'Full') stage,l.controls,l.devices,l.engine,l.initial,g.id,g.plays,g.featured,g.sponsor,g.url,b.id version,b.title,b.genre,b.details,b.cover,b.code,b.created,coalesce(u.studio,'PlayVolt Originals') studio from games g join builds b on g.live=b.id left join launch l on l.code=b.code left join users u on u.id=g.uid order by g.featured desc,b.id desc`)
  .all();

// Export data:image/* covers to dist/covers/<code>.<ext> so static Cloudflare serves proper MIME types!
const coversDir = join(OUT, "covers");
mkdirSync(coversDir, { recursive: true });
let coverCount = 0;

const games = rawGames.map((g) => {
  let cover = g.cover || "";
  if (cover.startsWith("data:image/")) {
    const m = cover.match(/^data:image\/(webp|png|jpeg|jpg);base64,(.+)$/s);
    if (m) {
      const ext = m[1] === "jpeg" ? "jpg" : m[1];
      writeFileSync(join(coversDir, `${g.code}.${ext}`), Buffer.from(m[2], "base64"));
      cover = `/covers/${g.code}.${ext}`;
      coverCount++;
    }
  }
  const m = metaMap.get(g.id) || {};
  const r = ratingMap.get(g.id);
  const c = creditsMap.get(g.id);
  const up = totals.get(g.id)?.up || 0;
  const down = totals.get(g.id)?.down || 0;
  const avgStars = r ? Math.round(r.avgStars * 10) / 10 : 0;
  const ratingCount = r ? r.ratingCount : 0;
  const voteScore = (up + 1) / (up + down + 2);
  const starPart = avgStars ? avgStars / 5 : voteScore;
  const playPart = Math.min(1, Math.log10((g.plays || 0) + 1) / 3);
  const weekPart = Math.min(1, (weekly.get(g.id) || 0) / 20);
  const bonus = (g.featured ? 0.14 : 0) + (m.exclusive ? 0.08 : 0) + (m.collection === "Top performer" ? 0.07 : 0);
  const rkScore = Math.min(100, Math.round((starPart * 45 + playPart * 25 + weekPart * 15 + bonus * 100) * 10) / 10);
  return {
    ...g,
    cover,
    sponsor: settings.ads && g.stage === "Full" ? g.sponsor : "",
    url: settings.ads && g.stage === "Full" ? g.url : "",
    up,
    down,
    weekly: weekly.get(g.id) || 0,
    orientation: m.orientation || "Landscape",
    width: m.width || 1280,
    height: m.height || 720,
    languages: m.languages || "en",
    childFriendly: m.child_friendly !== 0,
    noBlood: m.no_blood !== 0,
    exclusive: !!m.exclusive,
    hasIap: !!m.has_iap,
    multiplayer: !!m.multiplayer,
    collection: m.collection || "",
    ageRating: m.age_rating || "Everyone",
    extraTags: m.extra_tags || "",
    avgStars,
    ratingCount,
    rkScore,
    credit: c ? { source: c.source, author: c.author, license: c.license, repoUrl: c.repo_url, copyrightNotice: c.copyright_notice, notes: c.notes } : null,
  };
});

// 4. Export /play/<code>/ files for all live non-native games + shared100
const playDir = join(OUT, "play");
if (existsSync(playDir)) rmSync(playDir, { recursive: true, force: true });
mkdirSync(playDir, { recursive: true });

const codes = [...new Set(["shared100", ...games.filter((g) => !g.code.startsWith("native")).map((g) => g.code)])];
let playFiles = 0;
let totalBytes = 0;
let maxFile = { path: "", size: 0 };

const stmt = db.prepare("select path, content from files where code=?");
for (const code of codes) {
  for (const row of stmt.all(code)) {
    // Hard safety guard: never export Godot .pck/.godot files
    if (/\.(pck|godot|unityweb)$/i.test(row.path)) continue;
    const outPath = join(playDir, code, row.path);
    mkdirSync(dirname(outPath), { recursive: true });
    let buf = Buffer.from(row.content);
    if (extname(row.path).toLowerCase() === ".html") {
      const html = buf
        .toString("utf8")
        .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.\d+\.\d+\/build\/three\.min\.js/gi, "/play/shared100/three-0.160.0.min.js")
        .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/phaser@3\.60\.0\/dist\/phaser\.min\.js/gi, "/play/shared100/phaser-3.60.0.min.js")
        .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/phaser@3\.55\.2\/dist\/phaser\.min\.js/gi, "/play/shared100/phaser-3.55.2.min.js")
        .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/phaser@3\.70\.0\/dist\/phaser\.min\.js/gi, "/play/shared100/phaser-3.70.0.min.js")
        .replace(/<link[^>]+href=["']https?:\/\/fonts\.googleapis\.com[^"']*["'][^>]*>/gi, "");
      buf = Buffer.from(/<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + SANDBOX_SHIM) : SANDBOX_SHIM + html, "utf8");
    }
    writeFileSync(outPath, buf);
    playFiles++;
    totalBytes += buf.length;
    if (buf.length > maxFile.size) maxFile = { path: `${code}/${row.path}`, size: buf.length };
  }
}

// 5. Write catalog.json, credits.json, feed.json, feed.rss, sitemap.xml
writeFileSync(join(OUT, "catalog.json"), JSON.stringify({ games, settings, mode: "static" }));

const creditRows = db
  .prepare("select c.*, b.title, b.genre, g.id from game_credits c join games g on g.id=c.gid join builds b on b.id=g.live order by c.source, b.title")
  .all();
writeFileSync(join(OUT, "credits.json"), JSON.stringify({ items: creditRows }, null, 2));

const feedItems = games.map((g) => ({
  id: g.id,
  gid: "pv-" + g.id,
  title: g.title,
  description: g.details,
  category: g.genre,
  studio: g.studio,
  orientation: g.orientation,
  width: g.width,
  height: g.height,
  rkScore: g.rkScore,
  plays: g.plays,
  thumbnailUrl: g.cover.startsWith("http") ? g.cover : PUBLIC_URL + g.cover,
  gameUrl: `${PUBLIC_URL}/#game/${g.id}`,
  embedUrl: `${PUBLIC_URL}/embed.html?id=${g.id}`,
  createdAt: g.created,
}));
writeFileSync(join(OUT, "feed.json"), JSON.stringify({ provider: "PlayVolt", version: "2.2", total: feedItems.length, items: feedItems }, null, 2));
writeFileSync(
  join(OUT, "feed.rss"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>\n<title>PlayVolt HTML5 Games</title>\n<link>${xmlEsc(PUBLIC_URL)}</link>\n<description>Free instant-play HTML5 browser games</description>\n${feedItems
    .map((it) => `<item><title>${xmlEsc(it.title)}</title><link>${xmlEsc(it.gameUrl)}</link><guid isPermaLink="false">${xmlEsc(it.gid)}</guid><description>${xmlEsc(it.description)}</description><category>${xmlEsc(it.category)}</category></item>`)
    .join("\n")}\n</channel></rss>`,
);
const smUrls = [`${PUBLIC_URL}/`, `${PUBLIC_URL}/#profile`, `${PUBLIC_URL}/#all%20games`, `${PUBLIC_URL}/#publishers`, `${PUBLIC_URL}/#credits`, ...games.map((g) => `${PUBLIC_URL}/#game/${g.id}`)];
writeFileSync(
  join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${smUrls.map((u) => `  <url><loc>${xmlEsc(u)}</loc></url>`).join("\n")}\n</urlset>`,
);

// 6. Write _headers & _redirects with /covers/* cache rule
writeFileSync(
  join(OUT, "_headers"),
  `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()

/embed.html
  ! X-Frame-Options
  Content-Security-Policy: frame-ancestors *

/embed/*
  ! X-Frame-Options
  Content-Security-Policy: frame-ancestors *

/play/*
  ! X-Frame-Options
  Content-Security-Policy: sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' 'self'; style-src 'unsafe-inline' 'self'; img-src data: blob: 'self'; media-src data: blob: 'self'; font-src data: 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors *
  Cache-Control: public, max-age=86400

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/covers/*
  Cache-Control: public, max-age=604800

/catalog.json
  Cache-Control: public, max-age=300
  Access-Control-Allow-Origin: *

/feed.json
  Cache-Control: public, max-age=300
  Access-Control-Allow-Origin: *

/feed.rss
  Cache-Control: public, max-age=300
  Access-Control-Allow-Origin: *
`,
);
writeFileSync(
  join(OUT, "_redirects"),
  `/api/feed.json /feed.json 200
/api/feed.rss /feed.rss 200
/api/credits /credits.json 200
/embed/:id /embed.html?id=:id 302
`,
);

db.close();
console.log(
  JSON.stringify(
    {
      liveGames: games.length,
      gameFolders: codes.length,
      playFiles,
      exportedCovers: coverCount,
      exportedSiteAssets: assetCount,
      totalPlayMB: +(totalBytes / 1024 / 1024).toFixed(2),
      largestFile: { path: maxFile.path, mb: +(maxFile.size / 1024 / 1024).toFixed(2) },
      cloudflareLimitsOk: playFiles < 19000 && maxFile.size < 25 * 1024 * 1024,
    },
    null,
    2,
  ),
);
