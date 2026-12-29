// Exports all 54 live HTML5 games (no Godot), covers & site_assets into
// chunked SQL batch files for Cloudflare D1 (`d1_files` + `d1_chunks`).
// 100% free — no R2 or payment card required!
//
// Usage (in Git Bash):
//   export DATA_DIR=/d/playvolt-data
//   node tools/export-d1-files.mjs
//   # then upload each generated batch file:
//   for f in .d1-upload/batch-*.sql; do npx wrangler d1 execute playvolt-db --remote --file="$f"; done
//   rm -rf .d1-upload
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { homedir } from "node:os";

const DATA_DIR = process.env.DATA_DIR || resolve(homedir(), ".playvolt");
const OUT_DIR = resolve(".d1-upload");
const CHUNK_RAW_BYTES = 60 * 1024; // ~80 KB base64 per row (strictly under D1's 100 KB statement limit)
const BATCH_MAX_BYTES = 25 * 1024 * 1024; // ~25 MB SQL per batch file (fewer uploads)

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

const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";

if (existsSync(OUT_DIR)) rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(OUT_DIR, { recursive: true });

let batchIdx = 1;
let curLines = [];
let curBytes = 0;
let totalObjects = 0;
let totalChunks = 0;
let totalRawBytes = 0;

function flush() {
  if (!curLines.length) return;
  const name = `batch-${String(batchIdx).padStart(2, "0")}.sql`;
  writeFileSync(join(OUT_DIR, name), curLines.join("\n") + "\n", "utf8");
  batchIdx++;
  curLines = [];
  curBytes = 0;
}

function addLine(sql) {
  const len = Buffer.byteLength(sql, "utf8") + 1;
  if (curBytes > 0 && curBytes + len > BATCH_MAX_BYTES) flush();
  curLines.push(sql);
  curBytes += len;
}

function addObject(key, buf, mime) {
  const ct = mime || MIME[extname(key).toLowerCase()] || "application/octet-stream";
  const nChunks = Math.max(1, Math.ceil(buf.length / CHUNK_RAW_BYTES));
  addLine(`INSERT OR REPLACE INTO d1_files(key,mime,size,chunks) VALUES(${q(key)},${q(ct)},${buf.length},${nChunks});`);
  for (let i = 0; i < nChunks; i++) {
    const slice = buf.subarray(i * CHUNK_RAW_BYTES, (i + 1) * CHUNK_RAW_BYTES);
    addLine(`INSERT OR REPLACE INTO d1_chunks(key,idx,data) VALUES(${q(key)},${i},${q(slice.toString("base64"))});`);
    totalChunks++;
  }
  totalObjects++;
  totalRawBytes += buf.length;
}

const db = new DatabaseSync(join(DATA_DIR, "portal.db"), { readOnly: true });

// 1. Covers from live games
const liveGames = db
  .prepare("select g.id, b.code, b.cover from games g join builds b on g.live=b.id order by g.id")
  .all();
for (const g of liveGames) {
  if (g.cover?.startsWith("data:image/")) {
    const m = g.cover.match(/^data:image\/(webp|png|jpeg|jpg);base64,(.+)$/s);
    if (m) {
      const ext = m[1] === "jpeg" ? "jpg" : m[1];
      const ct = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
      addObject(`covers/${g.code}.${ext}`, Buffer.from(m[2], "base64"), ct);
    }
  }
}

// 2. Live HTML5 game files (strictly NO Godot)
const codes = [...new Set(["shared100", ...liveGames.filter((g) => !g.code.startsWith("native")).map((g) => g.code)])];
const fStmt = db.prepare("select path, content from files where code=?");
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
    addObject(`play/${code}/${row.path}`, buf);
  }
}
db.close();

// 3. Site assets from data/media.sqlite
if (existsSync(resolve("data/media.sqlite"))) {
  const mdb = new DatabaseSync(resolve("data/media.sqlite"), { readOnly: true });
  for (const row of mdb.prepare("select path, mime, body from site_assets").iterate()) {
    const rel = String(row.path).replace(/^\/+/, "");
    if (!rel || rel.includes("..")) continue;
    addObject(`site-assets/${rel}`, Buffer.from(row.body), row.mime);
  }
  mdb.close();
}

flush();
console.log(
  JSON.stringify(
    {
      liveGames: liveGames.length,
      objects: totalObjects,
      chunks: totalChunks,
      rawMB: +(totalRawBytes / 1024 / 1024).toFixed(2),
      batchFiles: batchIdx - 1,
      outDir: OUT_DIR,
    },
    null,
    2,
  ),
);
