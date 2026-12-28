// Exports PlayVolt into a 100% Cloudflare Pages-ready static build inside public/
// (plus preserves full compatibility with server.mjs Node + SQLite mode).
import { DatabaseSync } from "node:sqlite";
import {
  existsSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { homedir } from "node:os";

const DATA_DIR = process.env.DATA_DIR || resolve(homedir(), ".playvolt");
const PUBLIC_URL = (process.env.PUBLIC_URL || "https://playvolt.pages.dev").replace(/\/$/, "");
const db = new DatabaseSync(join(DATA_DIR, "portal.db"));

const SANDBOX_SHIM = `<style id="pv-nofit-css">html,body{overflow:hidden!important;overscroll-behavior:none!important;scrollbar-width:none!important}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}</style><script>(function(){try{window.localStorage.getItem("_")}catch(e){var mk=function(){var m=new Map();var o={getItem:function(k){return m.has(String(k))?m.get(String(k)):null},setItem:function(k,v){m.set(String(k),String(v))},removeItem:function(k){m.delete(String(k))},clear:function(){m.clear()},key:function(i){return Array.from(m.keys())[i]||null},get length(){return m.size}};try{Object.setPrototypeOf(o,window.Storage.prototype)}catch(x){}return o};try{Object.defineProperty(window,"localStorage",{value:mk(),configurable:true});Object.defineProperty(window,"sessionStorage",{value:mk(),configurable:true})}catch(x){}}try{var OrigImg=window.Image;window.Image=function(w,h){var i=new OrigImg(w,h);i.crossOrigin="anonymous";return i};window.Image.prototype=OrigImg.prototype}catch(x){}function pvFit(){try{var b=document.body;if(!b)return;var vw=window.innerWidth||0,vh=window.innerHeight||0;if(vw<100||vh<100)return;b.style.transform="";b.style.marginLeft="";b.style.transformOrigin="";var sw=Math.max(b.scrollWidth||0,document.documentElement.scrollWidth||0);var sh=Math.max(b.scrollHeight||0,document.documentElement.scrollHeight||0);if(sw>vw+3||sh>vh+3){var s=Math.min(vw/sw,vh/sh);if(s<0.32)s=0.32;if(s<0.995){b.style.transformOrigin="top left";b.style.transform="scale("+s.toFixed(4)+")";var tx=Math.max(0,Math.round((vw-sw*s)/2));b.style.marginLeft=tx+"px";}}}catch(x){}}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",pvFit);else pvFit();window.addEventListener("load",pvFit);window.addEventListener("resize",pvFit);var n=0,t=setInterval(function(){pvFit();if(++n>=10)clearInterval(t);},400);})();</script>`;

function xmlEsc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const view = `select coalesce(l.stage,'Full') stage,l.controls,l.devices,l.engine,l.initial,(select group_concat(name) from media where code=b.code) assets,g.id,g.uid,g.plays,g.featured,g.sponsor,g.url,b.id version,b.title,b.genre,b.details,case when b.cover like 'data:%' then '/covers/'||b.code else b.cover end cover,b.code,b.status,b.note,b.created,coalesce(u.studio,'PlayVolt Originals') studio from games g join builds b on g.id=b.gid left join launch l on l.code=b.code left join users u on u.id=g.uid`;

const totals = new Map(
  db
    .prepare(
      "select g,count(case when v=1 then 1 end) up,count(case when v=-1 then 1 end) down from votes group by g",
    )
    .all()
    .map((r) => [r.g, r]),
);
const weekly = new Map(
  db
    .prepare(
      "select g,sum(n) n from dailyplays where day>=date('now','-6 days') group by g",
    )
    .all()
    .map((r) => [r.g, r.n]),
);
const metaMap = new Map(
  db.prepare("select * from game_meta").all().map((r) => [r.gid, r]),
);
const ratingMap = new Map(
  db
    .prepare(
      "select gid, avg(stars) avgStars, count(*) ratingCount from ratings group by gid",
    )
    .all()
    .map((r) => [r.gid, r]),
);
const creditsMap = new Map(
  db.prepare("select * from game_credits").all().map((r) => [r.gid, r]),
);
const settings = {
  ...db.prepare("select * from settings").get(),
  ...db.prepare("select * from rules").get(),
};

const rawGames = db
  .prepare(view + " where b.id=g.live order by g.featured desc,b.id desc")
  .all();

const games = rawGames.map(({ uid, note, status, ...g }) => {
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
  const weekPart = Math.min(1, ((weekly.get(g.id) || 0)) / 20);
  const bonus =
    (g.featured ? 0.14 : 0) +
    (m.exclusive ? 0.08 : 0) +
    (m.collection === "Top performer" ? 0.07 : 0);
  const rkScore = Math.min(
    100,
    Math.round((starPart * 45 + playPart * 25 + weekPart * 15 + bonus * 100) * 10) /
      10,
  );
  return {
    ...g,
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
    credit: c
      ? {
          source: c.source,
          author: c.author,
          license: c.license,
          repoUrl: c.repo_url,
          copyrightNotice: c.copyright_notice,
          notes: c.notes,
        }
      : null,
  };
});

// 1. Clean & export /play/<code>/ files for all live non-native games + shared100
const playDir = resolve("public/play");
if (existsSync(playDir)) rmSync(playDir, { recursive: true, force: true });
mkdirSync(playDir, { recursive: true });

const codes = [
  ...new Set([
    "shared100",
    ...games.filter((g) => !g.code.startsWith("native")).map((g) => g.code),
  ]),
];

let fileCount = 0;
let totalBytes = 0;
let maxFile = { path: "", size: 0 };

const stmt = db.prepare("select path, content from files where code=?");
for (const code of codes) {
  const rows = stmt.all(code);
  for (const row of rows) {
    const outPath = join(playDir, code, row.path);
    mkdirSync(dirname(outPath), { recursive: true });
    let buf = Buffer.from(row.content);
    if (extname(row.path).toLowerCase() === ".html") {
      const html = buf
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
      buf = Buffer.from(
        /<head[^>]*>/i.test(html)
          ? html.replace(/<head[^>]*>/i, (m) => m + SANDBOX_SHIM)
          : SANDBOX_SHIM + html,
        "utf8",
      );
    }
    writeFileSync(outPath, buf);
    fileCount++;
    totalBytes += buf.length;
    if (buf.length > maxFile.size) maxFile = { path: `${code}/${row.path}`, size: buf.length };
  }
}

// 2. Write static catalog.json (used automatically on Cloudflare Pages!)
writeFileSync(
  resolve("public/catalog.json"),
  JSON.stringify({ games, settings, mode: "static" }),
);

// 3. Write credits.json
const creditRows = db
  .prepare(
    `select c.*, b.title, b.genre, g.id
     from game_credits c
     join games g on g.id=c.gid
     join builds b on b.id=g.live
     order by c.source, b.title`,
  )
  .all();
writeFileSync(
  resolve("public/credits.json"),
  JSON.stringify({ items: creditRows }, null, 2),
);

// 4. Write static feed.json & feed.rss
const feedItems = games.map((g) => ({
  id: g.id,
  gid: "pv-" + g.id,
  title: g.title,
  description: g.details,
  category: g.genre,
  tags: [g.genre, ...(g.extraTags || "").split(",").map((s) => s.trim()).filter(Boolean)],
  studio: g.studio,
  orientation: g.orientation,
  width: g.width,
  height: g.height,
  languages: (g.languages || "en").split(",").filter(Boolean),
  childFriendly: g.childFriendly,
  noBlood: g.noBlood,
  exclusive: g.exclusive,
  inGamePurchases: g.hasIap,
  multiplayer: g.multiplayer,
  collection: g.collection || null,
  ageRating: g.ageRating,
  rkScore: g.rkScore,
  plays: g.plays,
  rating: g.avgStars,
  thumbnailUrl: PUBLIC_URL + g.cover,
  gameUrl: `${PUBLIC_URL}/#game/${g.id}`,
  embedUrl: `${PUBLIC_URL}/embed.html?id=${g.id}`,
  embedCode: `<iframe src="${PUBLIC_URL}/embed.html?id=${g.id}" width="${g.width}" height="${g.height}" frameborder="0" allowfullscreen allow="autoplay; fullscreen; gamepad"></iframe>`,
  createdAt: g.created,
}));
writeFileSync(
  resolve("public/feed.json"),
  JSON.stringify({ provider: "PlayVolt", version: "2.1", total: feedItems.length, items: feedItems }, null, 2),
);

const rssItems = feedItems
  .map(
    (it) => `<item>
<title>${xmlEsc(it.title)}</title>
<link>${xmlEsc(it.gameUrl)}</link>
<guid isPermaLink="false">${xmlEsc(it.gid)}</guid>
<description>${xmlEsc(it.description)}</description>
<category>${xmlEsc(it.category)}</category>
</item>`,
  )
  .join("\n");
writeFileSync(
  resolve("public/feed.rss"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>\n<title>PlayVolt HTML5 Games Catalog</title>\n<link>${xmlEsc(PUBLIC_URL)}</link>\n<description>Free cross-platform HTML5 browser games from PlayVolt</description>\n${rssItems}\n</channel></rss>`,
);

// 5. Write SEO sitemap.xml & robots.txt
const urls = [
  `${PUBLIC_URL}/`,
  `${PUBLIC_URL}/#all%20games`,
  `${PUBLIC_URL}/#publishers`,
  `${PUBLIC_URL}/#developer`,
  `${PUBLIC_URL}/#credits`,
  ...games.map((g) => `${PUBLIC_URL}/#game/${g.id}`),
];
writeFileSync(
  resolve("public/sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${xmlEsc(u)}</loc></url>`).join("\n")}\n</urlset>`,
);
writeFileSync(
  resolve("public/robots.txt"),
  `User-agent: *\nAllow: /\nSitemap: ${PUBLIC_URL}/sitemap.xml\n`,
);

// 6. Write PWA manifest.webmanifest
writeFileSync(
  resolve("public/manifest.webmanifest"),
  JSON.stringify(
    {
      name: "PlayVolt — Free Browser Games",
      short_name: "PlayVolt",
      description: "Play curated HTML5 & WebGL games instantly in your browser.",
      start_url: "/",
      display: "standalone",
      background_color: "#080f19",
      theme_color: "#54efd4",
      icons: [
        {
          src: "/favicon.svg",
          sizes: "any",
          type: "image/svg+xml",
        },
      ],
    },
    null,
    2,
  ),
);

// 7. Write crisp inline SVG favicon (eliminates 404 favicon.ico!)
writeFileSync(
  resolve("public/favicon.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#080f19"/><rect x="8" y="18" width="48" height="28" rx="14" fill="none" stroke="#54efd4" stroke-width="5"/><path d="M22 27v10M17 32h10" stroke="#54efd4" stroke-width="4.5" stroke-linecap="round"/><circle cx="41" cy="29" r="3" fill="#54efd4"/><circle cx="47" cy="35" r="3" fill="#c2ff47"/></svg>`,
);

// 8. Write static embed.html player for Cloudflare Pages
writeFileSync(
  resolve("public/embed.html"),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>PlayVolt Embed Player</title>
<style>
  *{box-sizing:border-box}html,body{margin:0;padding:0;width:100%;height:100%;background:#080f19;overflow:hidden;font-family:system-ui,sans-serif;color:#fff}
  iframe{width:100%;height:100%;border:0;display:block}
  .badge{position:fixed;right:10px;bottom:10px;background:#101322cc;color:#e7ecff;border:1px solid #ffffff24;padding:6px 12px;border-radius:999px;font-size:12px;text-decoration:none;backdrop-filter:blur(6px);z-index:10;opacity:.85}
  .badge:hover{opacity:1;border-color:#54efd4}
  .msg{display:grid;place-items:center;height:100%;color:#b7c5e3}
</style>
</head>
<body>
<div id="app" class="msg">Loading game…</div>
<script>
(async function(){
  const p=new URLSearchParams(location.search);
  const id=Number(p.get("id")||0);
  const sid=p.get("sid")||"";
  const lang=p.get("lang")||p.get("locale")||"en";
  try{
    const res=await fetch("/catalog.json");
    const {games}=await res.json();
    const g=games.find(x=>x.id===id);
    if(!g){document.getElementById("app").textContent="Game not found.";return;}
    document.title=g.title+" — PlayVolt";
    const isNative=g.code.startsWith("native");
    const src=isNative?"/#embed/"+g.id+"?locale="+encodeURIComponent(lang):"/play/"+g.code+"/index.html";
    document.getElementById("app").outerHTML='<iframe id="f" title="'+g.title.replace(/"/g,"")+'" src="'+src+'" sandbox="allow-scripts" allowfullscreen allow="autoplay; fullscreen; gamepad"></iframe><a class="badge" href="/#game/'+g.id+(sid?"?sid="+encodeURIComponent(sid):"")+'" target="_blank" rel="noopener noreferrer">Play on PlayVolt ↗</a>';
    if(!isNative){
      const f=document.getElementById("f");
      const ch=new MessageChannel();
      ch.port1.onmessage=ev=>{const d=ev.data||{},r=ev.ports&&ev.ports[0];if(!r)return;try{const k="pv-emb-"+g.id;let v=null;if(d.type==="lang")v=lang;else if(d.type==="preview")v=false;else if(d.type==="load")v=JSON.parse(localStorage.getItem(k)||"null");else if(d.type==="save"){localStorage.setItem(k,JSON.stringify(d.value));v=true;}else if(d.type==="best"){const b=Math.max(Number(localStorage.getItem(k+"s")||0),Number(d.value)||0);localStorage.setItem(k+"s",String(b));v=b;}else if(d.type==="ad")v={shown:true,rewarded:d.value==="rewarded"};else v=true;r.postMessage({result:v});}catch{r.postMessage({error:"err"})}finally{r.close();}};
      f.addEventListener("load",()=>{try{f.contentWindow.postMessage("PlayVolt:connect","*",[ch.port2]);}catch{}});
    }
  }catch{document.getElementById("app").textContent="Unable to load game.";}
})();
</script>
</body>
</html>`,
);

// 9. Write Cloudflare Pages _headers and _redirects
writeFileSync(
  resolve("public/_headers"),
  `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()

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

/pv-covers/*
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
  resolve("public/_redirects"),
  `/api/feed.json /feed.json 200
/api/feed.rss /feed.rss 200
/api/credits /credits.json 200
/embed/:id /embed.html?id=:id 302
`,
);

console.log(
  JSON.stringify(
    {
      liveGames: games.length,
      exportedGameFolders: codes.length,
      exportedFiles: fileCount,
      totalPlayMB: +(totalBytes / 1024 / 1024).toFixed(2),
      largestFile: {
        path: maxFile.path,
        mb: +(maxFile.size / 1024 / 1024).toFixed(2),
      },
      cloudflareOk: fileCount < 19000 && maxFile.size < 25 * 1024 * 1024,
    },
    null,
    2,
  ),
);
