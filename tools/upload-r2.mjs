// Exports all 54 live HTML5 games, covers & site_assets from local SQLite
// and uploads them directly to Cloudflare R2 bucket `playvolt-builds` (binding: BUILDS).
// Usage:
//   node tools/upload-r2.mjs --dry-run   # verify file count & sizes without uploading
//   node tools/upload-r2.mjs             # upload to Cloudflare R2 (requires `npx wrangler login`)
import { DatabaseSync } from "node:sqlite";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { homedir, tmpdir } from "node:os";

const BUCKET = process.env.R2_BUCKET || "playvolt-builds";
const DRY_RUN = process.argv.includes("--dry-run");
const DATA_DIR = process.env.DATA_DIR || resolve(homedir(), ".playvolt");
const CONCURRENCY = 6;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".wasm": "application/wasm",
  ".glb": "model/gltf-binary",
  ".txt": "text/plain; charset=utf-8",
};

const SANDBOX_SHIM = `<style id="pv-nofit-css">html,body{overflow:hidden!important;overscroll-behavior:none!important;scrollbar-width:none!important}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}</style><script>(function(){try{window.localStorage.getItem("_")}catch(e){var mk=function(){var m=new Map();var o={getItem:function(k){return m.has(String(k))?m.get(String(k)):null},setItem:function(k,v){m.set(String(k),String(v))},removeItem:function(k){m.delete(String(k))},clear:function(){m.clear()},key:function(i){return Array.from(m.keys())[i]||null},get length(){return m.size}};try{Object.setPrototypeOf(o,window.Storage.prototype)}catch(x){}return o};try{Object.defineProperty(window,"localStorage",{value:mk(),configurable:true});Object.defineProperty(window,"sessionStorage",{value:mk(),configurable:true})}catch(x){}}try{var OrigImg=window.Image;window.Image=function(w,h){var i=new OrigImg(w,h);i.crossOrigin="anonymous";return i};window.Image.prototype=OrigImg.prototype}catch(x){}function pvFit(){try{var b=document.body;if(!b)return;var vw=window.innerWidth||0,vh=window.innerHeight||0;if(vw<100||vh<100)return;b.style.transform="";b.style.marginLeft="";b.style.transformOrigin="";var sw=Math.max(b.scrollWidth||0,document.documentElement.scrollWidth||0);var sh=Math.max(b.scrollHeight||0,document.documentElement.scrollHeight||0);if(sw>vw+3||sh>vh+3){var s=Math.min(vw/sw,vh/sh);if(s<0.32)s=0.32;if(s<0.995){b.style.transformOrigin="top left";b.style.transform="scale("+s.toFixed(4)+")";var tx=Math.max(0,Math.round((vw-sw*s)/2));b.style.marginLeft=tx+"px";}}}catch(x){}}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",pvFit);else pvFit();window.addEventListener("load",pvFit);window.addEventListener("resize",pvFit);var n=0,t=setInterval(function(){pvFit();if(++n>=10)clearInterval(t);},400);})();</script>`;

const stage = process.env.R2_STAGE_DIR || resolve(".r2-stage");
mkdirSync(stage, { recursive: true });
const jobs = [];
let totalBytes = 0;

function queueFile(key, buf, contentType) {
  const localPath = join(stage, key);
  mkdirSync(dirname(localPath), { recursive: true });
  writeFileSync(localPath, buf);
  totalBytes += buf.length;
  jobs.push({ key, localPath, contentType: contentType || MIME[extname(key).toLowerCase()] || "application/octet-stream" });
}

const db = new DatabaseSync(join(DATA_DIR, "portal.db"), { readOnly: true });

// 1. Covers from live games (data:image/* -> covers/<code>.<ext> AND covers/<code>)
const liveGames = db
  .prepare("select g.id, b.code, b.cover from games g join builds b on g.live=b.id order by g.id")
  .all();
let coversCount = 0;
for (const g of liveGames) {
  if (g.cover?.startsWith("data:image/")) {
    const m = g.cover.match(/^data:image\/(webp|png|jpeg|jpg);base64,(.+)$/s);
    if (m) {
      const ext = m[1] === "jpeg" ? "jpg" : m[1];
      const ct = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
      const buf = Buffer.from(m[2], "base64");
      queueFile(`covers/${g.code}.${ext}`, buf, ct);
      coversCount++;
    }
  }
}

// 2. Hosted HTML5 game files (strictly NO Godot .pck/.godot)
const codes = [...new Set(["shared100", ...liveGames.filter((g) => !g.code.startsWith("native")).map((g) => g.code)])];
const fStmt = db.prepare("select path, content from files where code=?");
let playCount = 0;
for (const code of codes) {
  for (const row of fStmt.all(code)) {
    if (/\.(pck|godot|unityweb)$/i.test(row.path)) continue;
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
    queueFile(`play/${code}/${row.path}`, buf);
    playCount++;
  }
}
db.close();

// 3. Site assets from data/media.sqlite (art0..2.webp, posters, thumbnails)
let siteCount = 0;
if (existsSync(resolve("data/media.sqlite"))) {
  const mdb = new DatabaseSync(resolve("data/media.sqlite"), { readOnly: true });
  for (const row of mdb.prepare("select path, mime, body from site_assets").iterate()) {
    const rel = String(row.path).replace(/^\/+/, "");
    if (!rel || rel.includes("..")) continue;
    queueFile(`site-assets/${rel}`, Buffer.from(row.body), row.mime);
    siteCount++;
  }
  mdb.close();
}

console.log(
  JSON.stringify(
    {
      bucket: BUCKET,
      dryRun: DRY_RUN,
      liveGames: liveGames.length,
      gameFiles: playCount,
      covers: coversCount,
      siteAssets: siteCount,
      totalObjects: jobs.length,
      totalMB: +(totalBytes / 1024 / 1024).toFixed(2),
    },
    null,
    2,
  ),
);

if (DRY_RUN) {
  rmSync(stage, { recursive: true, force: true });
  process.exit(0);
}

// Upload concurrently using wrangler r2 object put --remote
function putOne(job) {
  return new Promise((res, rej) => {
    const cmd = process.platform === "win32" ? "npx.cmd" : "npx";
    const p = spawn(
      cmd,
      ["wrangler", "r2", "object", "put", `${BUCKET}/${job.key}`, "--file", job.localPath, "--content-type", job.contentType, "--remote"],
      { stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" },
    );
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code === 0 ? res() : rej(new Error(`${job.key}: ${err.trim() || "exit " + code}`))));
  });
}

let done = 0;
let failed = 0;
let idx = 0;
const workers = Array.from({ length: CONCURRENCY }, async () => {
  while (idx < jobs.length) {
    const cur = jobs[idx++];
    try {
      await putOne(cur);
      done++;
      if (done % 25 === 0 || done === jobs.length) console.log(`Uploaded ${done}/${jobs.length}...`);
    } catch (e) {
      failed++;
      console.error("FAIL:", e.message);
    }
  }
});
await Promise.all(workers);
rmSync(stage, { recursive: true, force: true });
console.log(JSON.stringify({ done, failed, total: jobs.length }));
process.exit(failed ? 1 : 0);
