// Idempotent importer for audited, MIT/permissive-licensed HTML5 games
// from PlayVolt-list.csv (pinned GitHub commits, non-Godot, <= 5 MB).
import { DatabaseSync } from "node:sqlite";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { extname, join, relative, resolve } from "node:path";
import sharp from "sharp";

const DATA_DIR = process.env.DATA_DIR || resolve(homedir(), ".playvolt");
const SRC_100 = process.env.SRC_100 || "";
const SRC_HUB = process.env.SRC_HUB || "";
const SRC_VENDOR = process.env.SRC_VENDOR || "";
const SELECTED_JSON = process.env.SELECTED_JSON || "";
const COVER_DIR = resolve("public/pv-covers");

// Extra conservative trademark/safety hold list beyond CSV flags
const EXTRA_HOLD_IDS = new Set([
  "PV230", // Cut the Rope (trademarked franchise name)
  "PV266", // Sniper (keep family-friendly catalog tighter)
]);

mkdirSync(DATA_DIR, { recursive: true });
mkdirSync(COVER_DIR, { recursive: true });

const db = new DatabaseSync(join(DATA_DIR, "portal.db"));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email UNIQUE,studio,salt,hash,role);
CREATE TABLE IF NOT EXISTS sessions(token PRIMARY KEY,uid,expires);
CREATE TABLE IF NOT EXISTS games(id INTEGER PRIMARY KEY,uid,live,featured DEFAULT 0,plays DEFAULT 0,sponsor DEFAULT '',url DEFAULT '');
CREATE TABLE IF NOT EXISTS builds(id INTEGER PRIMARY KEY,gid,title,genre,details,cover,code UNIQUE,status,note DEFAULT '',created DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS files(code,path,content BLOB,PRIMARY KEY(code,path));
CREATE TABLE IF NOT EXISTS launch(code primary key,stage,engine,controls,devices,initial);
CREATE TABLE IF NOT EXISTS game_meta(
  gid INTEGER PRIMARY KEY,
  orientation TEXT DEFAULT 'Landscape',
  width INTEGER DEFAULT 1280,
  height INTEGER DEFAULT 720,
  languages TEXT DEFAULT 'en,es,fr,de,hi,pt,it',
  child_friendly INTEGER DEFAULT 1,
  no_blood INTEGER DEFAULT 1,
  exclusive INTEGER DEFAULT 0,
  has_iap INTEGER DEFAULT 0,
  multiplayer INTEGER DEFAULT 0,
  collection TEXT DEFAULT '',
  age_rating TEXT DEFAULT 'Everyone',
  extra_tags TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS game_credits(
  gid INTEGER PRIMARY KEY,
  source TEXT DEFAULT 'PlayVolt Originals',
  author TEXT DEFAULT 'PlayVolt',
  license TEXT DEFAULT 'Proprietary',
  repo_url TEXT DEFAULT '',
  copyright_notice TEXT DEFAULT '',
  notes TEXT DEFAULT ''
);`);

// Also ensure original 3+4 PlayVolt house games exist if DB is brand new
import { seedOriginals } from "../server/seed-catalog.mjs";
if (!db.prepare("select id from games").get()) {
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
    db.prepare(
      "insert into games(id,uid,live,featured) values(?,0,?,?)",
    ).run(i + 1, i + 1, i === 0 ? 1 : 0);
    db.prepare(
      "insert into builds(gid,title,genre,details,cover,code,status) values(?,?,?,?,?,?,'Live')",
    ).run(i + 1, name, genre, desc, "/art" + i + ".webp", "native" + i);
  }
}
seedOriginals(db);

const CATEGORY_MAP = {
  Sports: "Sports",
  Board: "Strategy",
  Brain: "Puzzle",
  Creative: "Arcade",
  Arcade: "Arcade",
  Action: "Action",
  Adventure: "Adventure",
  Racing: "Racing",
  Puzzle: "Puzzle",
  Casual: "Arcade",
  Strategy: "Strategy",
  "3D": "Action",
  Simulation: "Simulation",
  Platformer: "Adventure",
  Shooter: "Action",
  Education: "Puzzle",
  Card: "Puzzle",
  Word: "Puzzle",
  Music: "Arcade",
  Idle: "Simulation",
};

const PALETTES = {
  Sports: ["#0c3b2e", "#1b8a5a", "#5ef2b6"],
  Action: ["#2b1038", "#9c1f5d", "#ff6ea8"],
  Arcade: ["#10204a", "#3153b8", "#57e8ff"],
  Puzzle: ["#143340", "#1e7c7d", "#6bffde"],
  Strategy: ["#272047", "#5c3ca8", "#ffd466"],
  Adventure: ["#2d2412", "#9e6b1b", "#ffe27d"],
  Racing: ["#152b47", "#0f788a", "#59fff2"],
  Simulation: ["#1c2d29", "#3c7a52", "#c3ff78"],
};

function xmlEsc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function hashNum(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

async function generateCover(code, title, genre, origCat, badgeText) {
  const file = join(COVER_DIR, `${code}.webp`);
  if (existsSync(file)) return `/pv-covers/${code}.webp`;
  const [c1, c2, acc] = PALETTES[genre] || PALETTES.Arcade;
  const h = hashNum(code + title);
  const cx = 460 + (h % 130);
  const cy = 90 + (h % 160);
  const rot = (h % 50) - 25;
  const r1 = 55 + (h % 50);
  const r2 = 28 + (h % 32);

  // Split title into at most 2 crisp lines
  const words = title.split(/\s+/);
  let line1 = "";
  let line2 = "";
  for (const w of words) {
    if ((line1 + " " + w).trim().length <= 16 || !line1)
      line1 = (line1 + " " + w).trim();
    else line2 = (line2 + " " + w).trim();
  }
  if (line2.length > 18) line2 = line2.slice(0, 17) + "…";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="334" viewBox="0 0 640 334">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="65%" stop-color="${c2}"/>
      <stop offset="100%" stop-color="${c1}"/>
    </linearGradient>
    <radialGradient id="glow" cx="76%" cy="48%" r="50%">
      <stop offset="0%" stop-color="${acc}" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="${acc}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#ffffff" stroke-opacity="0.06" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="640" height="334" fill="url(#bg)"/>
  <rect width="640" height="334" fill="url(#grid)"/>
  <rect width="640" height="334" fill="url(#glow)"/>
  <g transform="translate(${cx},${cy}) rotate(${rot})" opacity="0.9">
    <rect x="${-r1}" y="${-r1}" width="${r1 * 2}" height="${r1 * 2}" rx="22" fill="${acc}" fill-opacity="0.18" stroke="${acc}" stroke-opacity="0.55" stroke-width="3"/>
    <circle cx="0" cy="0" r="${r2}" fill="${acc}" fill-opacity="0.35" stroke="#ffffff" stroke-opacity="0.7" stroke-width="3"/>
    <polygon points="0,${-r2 + 8} ${r2 - 10},${r2 - 10} ${-r2 + 10},${r2 - 10}" fill="#ffffff" fill-opacity="0.85"/>
  </g>
  <rect x="34" y="42" width="${Math.max(88, (badgeText || origCat).length * 9 + 26)}" height="28" rx="14" fill="#0d101ecc" stroke="${acc}" stroke-opacity="0.6"/>
  <text x="48" y="61" fill="${acc}" font-family="system-ui,Segoe UI,sans-serif" font-size="13" font-weight="700" letter-spacing="1">${xmlEsc((badgeText || origCat).toUpperCase())}</text>
  <text x="34" y="${line2 ? 178 : 206}" fill="#ffffff" font-family="system-ui,Segoe UI,sans-serif" font-size="${line1.length > 13 ? 40 : 48}" font-weight="900">${xmlEsc(line1)}</text>
  ${line2 ? `<text x="34" y="228" fill="#e9f4ff" font-family="system-ui,Segoe UI,sans-serif" font-size="40" font-weight="800">${xmlEsc(line2)}</text>` : ""}
  <text x="34" y="286" fill="#d9e8ff" fill-opacity="0.8" font-family="system-ui,Segoe UI,sans-serif" font-size="15" font-weight="600">PLAYVOLT · INSTANT HTML5 · ${xmlEsc(origCat.toUpperCase())}</text>
</svg>`;

  await sharp(Buffer.from(svg)).webp({ quality: 82 }).toFile(file);
  return `/pv-covers/${code}.webp`;
}

function walkFiles(dir, base = dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".")) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walkFiles(full, base, out);
    else {
      out.push({
        rel: relative(base, full).replace(/\\/g, "/"),
        full,
        size: st.size,
      });
    }
  }
  return out;
}

const SKIP_EXT = new Set([".md", ".txt", ".yml", ".yaml", ".map", ".ts", ".tsx", ".scss"]);
function shouldSkipFile(rel) {
  if (/^(README|LICENSE|CHANGELOG|package\.json|package-lock\.json|tsconfig)/i.test(rel.split("/").pop()))
    return true;
  if (/^node_modules\//.test(rel)) return true;
  if (SKIP_EXT.has(extname(rel).toLowerCase())) return true;
  return false;
}

function sanitize100Html(html) {
  // Rewrite shared asset paths to local sandboxed PlayVolt route
  html = html.replace(/\.\.\/assets\//g, "/play/shared100/");
  // Strip optional external Three.js CDN tag (guarded in game code, avoids CSP errors)
  html = html.replace(
    /<script[^>]+src=["']https?:\/\/cdn\.jsdelivr\.net\/npm\/three[^"']*["'][^>]*><\/script>/gi,
    "<!-- optional CDN removed for sandbox compatibility -->",
  );
  // Strip any other external font/stylesheet CDN links
  html = html.replace(
    /<link[^>]+href=["']https?:\/\/[^"']+["'][^>]*>/gi,
    "",
  );
  return html;
}

function sanitizeGenericHtml(html) {
  // Strip external Google Fonts / analytics / ad scripts that fail CSP or violate policy
  html = html.replace(
    /<script[^>]+src=["']https?:\/\/(?:www\.googletagmanager|pagead2\.googlesyndication|cdn\.jsdelivr\.net\/npm\/phaser)[^"']*["'][^>]*><\/script>/gi,
    (m) => {
      // Only strip analytics/ads — keep info comment
      if (/phaser/i.test(m)) return m;
      return "";
    },
  );
  return html;
}

function inferExtraTags(item) {
  const cat = item.Category || "";
  const title = (item["Group title"] || "").toLowerCase();
  const tags = new Set();
  if (cat) tags.add(cat);
  if (/bubble/.test(title)) tags.add("Bubble Shooter");
  if (/match|merge|flood/.test(title)) tags.add("Match 3");
  if (/golf|soccer|penalty|basketball|bowling|curling|hockey|darts|pool|pinball|ski|archery/.test(title))
    tags.add("Sports");
  if (/quiz|capital|flag|math|word|hangman|typing/.test(title)) {
    tags.add("Educational");
    tags.add("Quiz");
  }
  if (/solitaire|card|uno|dice|reversi|checkers|gomoku|connect/.test(title))
    tags.add("Cards");
  if (/puzzle|sudoku|tangram|maze|sliding|lights|laser|knight|minesweeper/.test(title))
    tags.add("Logic");
  if (/runner|jump|flip|climb|escape|dive/.test(title)) tags.add("Jump & Run");
  tags.add("Casual");
  return [...tags].slice(0, 8).join(",");
}

async function run() {
  const selected = JSON.parse(readFileSync(SELECTED_JSON, "utf8"));
  let imported100 = 0;
  let importedHub = 0;
  let skipped = [];

  // 1. Store 100-games shared MIT assets once under code = 'shared100'
  if (SRC_100 && existsSync(join(SRC_100, "assets"))) {
    const sharedNames = [
      "audio-lifecycle.js",
      "stage-light.js",
      "stage-light.css",
      "aaa-arcade.js",
      "features.js",
      "missions.js",
    ];
    for (const name of sharedNames) {
      const f = join(SRC_100, "assets", name);
      if (existsSync(f)) {
        let buf = readFileSync(f);
        if (name.endsWith(".js") || name.endsWith(".css")) {
          // Ensure no broken links to parent portal
          const txt = buf.toString("utf8").replace(/\.\.\/index\.html/g, "#");
          buf = Buffer.from(txt, "utf8");
        }
        db.prepare(
          "insert or replace into files(code,path,content) values('shared100',?,?)",
        ).run(name, buf);
      }
    }
    const lic100 = readFileSync(join(SRC_100, "LICENSE"), "utf8").trim();

    const list100 = selected.filter((x) => x.Source === "100 Games");
    for (const it of list100) {
      const folder = it.Link.split("/").pop();
      const code = "pv100-" + it.ID.toLowerCase();
      if (db.prepare("select 1 from builds where code=?").get(code)) {
        imported100++;
        continue;
      }
      const htmlPath = join(SRC_100, folder, "index.html");
      if (!existsSync(htmlPath)) {
        skipped.push({ id: it.ID, title: it["Group title"], reason: "Missing index.html" });
        continue;
      }
      const rawHtml = readFileSync(htmlPath, "utf8");
      const cleanHtml = sanitize100Html(rawHtml);
      const genre = CATEGORY_MAP[it.Category] || "Arcade";
      const title = it["Group title"];
      const desc = (it.Notes || title)
        .replace(/· Input keywords:.*$/i, "")
        .replace(/Check shared assets\.?/i, "")
        .trim() || `${title} — fast, lightweight HTML5 browser game.`;
      const cover = await generateCover(code, title, genre, it.Category, it.Category);
      const orderNum = Number(it["Suggested order"]) || 999;
      const collection =
        orderNum <= 10
          ? "Top performer"
          : orderNum <= 20
            ? "Best new"
            : orderNum <= 30
              ? "Cannot stop playing"
              : orderNum % 5 === 0
                ? "Hidden gem"
                : "";
      const isPortrait = /piano-tiles|gravity-flip|falling-sand|rhythm-tap|color-flood|sudoku/i.test(folder);
      const orient = isPortrait ? "Portrait" : "Landscape";
      const [w, h] = orient === "Portrait" ? [540, 960] : [960, 640];
      const hasAi = /vs AI/i.test(title);
      const details = `${desc} Plays smoothly on desktop and touch devices.${hasAi ? " Single-player vs built-in AI." : ""}`;
      const controls = /Input keywords:\s*([^.]+)/i.exec(it.Notes || "")?.[1]
        ? `Controls: ${/Input keywords:\s*([^.]+)/i.exec(it.Notes)[1]}`
        : "Mouse, touch or keyboard controls.";

      db.exec("begin immediate");
      try {
        const gid = db.prepare("insert into games(uid,featured) values(0,?)").run(orderNum <= 6 ? 1 : 0).lastInsertRowid;
        const bid = db.prepare(
          "insert into builds(gid,title,genre,details,cover,code,status) values(?,?,?,?,?,?,'Live')",
        ).run(gid, title.slice(0, 60), genre, details.slice(0, 600), cover, code).lastInsertRowid;
        db.prepare("update games set live=? where id=?").run(bid, gid);
        db.prepare("insert into files(code,path,content) values(?,?,?)").run(
          code,
          "index.html",
          Buffer.from(cleanHtml, "utf8"),
        );
        db.prepare(
          "insert into launch(code,stage,engine,controls,devices,initial) values(?,?,?,?,?,?)",
        ).run(code, "Full", "HTML5", controls, "Desktop, tablet and phone", Buffer.byteLength(cleanHtml));
        db.prepare(
          `insert into game_meta(gid,orientation,width,height,languages,child_friendly,no_blood,exclusive,has_iap,multiplayer,collection,age_rating,extra_tags)
           values(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        ).run(
          gid,
          orient,
          w,
          h,
          "en",
          1,
          1,
          0,
          0,
          0,
          collection,
          "Everyone",
          inferExtraTags(it),
        );
        db.prepare(
          `insert into game_credits(gid,source,author,license,repo_url,copyright_notice,notes)
           values(?,?,?,?,?,?,?)`,
        ).run(
          gid,
          "100 Games (NnopponS)",
          "Worapon Sangsasri (NnopponS)",
          "MIT License",
          it.Link,
          lic100,
          "Pinned commit 56fccaa09b157859dfd688fa5bf1d06e2555a910. Shared assets bundled locally under /play/shared100/.",
        );
        db.exec("commit");
        imported100++;
      } catch (e) {
        db.exec("rollback");
        skipped.push({ id: it.ID, title, reason: e.message });
      }
    }
  }

  // 2. Store MIT-licensed Phaser 3 runtime builds once under code = 'shared100'
  if (SRC_VENDOR && existsSync(SRC_VENDOR)) {
    for (const vname of [
      "phaser-3.60.0.min.js",
      "phaser-3.55.2.min.js",
      "phaser-3.70.0.min.js",
    ]) {
      const vf = join(SRC_VENDOR, vname);
      if (existsSync(vf)) {
        db.prepare(
          "insert or replace into files(code,path,content) values('shared100',?,?)",
        ).run(vname, readFileSync(vf));
      }
    }
  }

  // 3. Import verified self-contained MIT games from Games Hub (sausi-7/games)
  if (SRC_HUB && existsSync(SRC_HUB)) {
    const licPath = join(SRC_HUB, "LICENSE");
    const licHub = existsSync(licPath) ? readFileSync(licPath, "utf8").trim() : "MIT License (repo)";
    const listHub = selected.filter(
      (x) => x.Source === "Games Hub" && !EXTRA_HOLD_IDS.has(x.ID),
    );

    for (const it of listHub) {
      const m = it.Link.match(/\/tree\/[^/]+\/games\/(.+)$/);
      if (!m) continue;
      const relFolder = "games/" + m[1];
      const fullFolder = join(SRC_HUB, relFolder);
      if (!existsSync(fullFolder)) {
        skipped.push({ id: it.ID, title: it["Group title"], reason: "Folder missing" });
        continue;
      }
      const code = "pvhub-" + it.ID.toLowerCase();
      if (db.prepare("select 1 from builds where code=?").get(code)) {
        importedHub++;
        continue;
      }
      const files = walkFiles(fullFolder).filter((f) => !shouldSkipFile(f.rel));
      if (files.some((f) => /\.(pck|godot)$/i.test(f.rel))) {
        skipped.push({ id: it.ID, title: it["Group title"], reason: "Godot build excluded" });
        continue;
      }
      const totalBytes = files.reduce((a, f) => a + f.size, 0);
      if (totalBytes > 5000000 || files.length > 300) {
        skipped.push({ id: it.ID, title: it["Group title"], reason: `Too large (${totalBytes}B / ${files.length} files)` });
        continue;
      }
      const indexFile = files.find((f) => f.rel === "index.html");
      if (!indexFile) {
        skipped.push({ id: it.ID, title: it["Group title"], reason: "No root index.html" });
        continue;
      }
      let indexHtml = readFileSync(indexFile.full, "utf8");
      // Rewrite jsDelivr Phaser 3 CDN scripts to our local MIT vendored copies
      indexHtml = indexHtml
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
        );
      // Skip any remaining game that still depends on external CDN scripts
      if (/<script[^>]+src=["']https?:\/\//i.test(indexHtml)) {
        skipped.push({
          id: it.ID,
          title: it["Group title"],
          reason: "Depends on external CDN script (not self-contained)",
        });
        continue;
      }
      // Strip external font/CSS CDN links
      indexHtml = indexHtml.replace(
        /<link[^>]+href=["']https?:\/\/[^"']+["'][^>]*>/gi,
        "",
      );
      // Skip if any JS/HTML references ../../ outside its folder
      if (/\.\.\/\.\.\//.test(indexHtml)) {
        skipped.push({
          id: it.ID,
          title: it["Group title"],
          reason: "References parent repository assets",
        });
        continue;
      }

      const genre = CATEGORY_MAP[it.Category] || "Arcade";
      const title = it["Group title"];
      const desc = (it.Notes || `${title} — open-source HTML5 browser game.`).trim();
      const cover = await generateCover(code, title, genre, it.Category, it.Tech || it.Category);
      const isNoBlood = !/blood|demon|mafia|zombie|gore|murder|kill/i.test(title + " " + desc);
      const isChild = isNoBlood && !/demon|mafia|horror|war|kill|gun|casino|devil|assassin/i.test(title + " " + desc);

      db.exec("begin immediate");
      try {
        const gid = db.prepare("insert into games(uid,featured) values(0,0)").run().lastInsertRowid;
        const bid = db.prepare(
          "insert into builds(gid,title,genre,details,cover,code,status) values(?,?,?,?,?,?,'Live')",
        ).run(gid, title.slice(0, 60), genre, desc.slice(0, 600), cover, code).lastInsertRowid;
        db.prepare("update games set live=? where id=?").run(bid, gid);
        for (const f of files) {
          let buf = readFileSync(f.full);
          if (f.rel === "index.html") {
            buf = Buffer.from(sanitizeGenericHtml(indexHtml), "utf8");
          }
          db.prepare("insert into files(code,path,content) values(?,?,?)").run(
            code,
            f.rel,
            buf,
          );
        }
        db.prepare(
          "insert into launch(code,stage,engine,controls,devices,initial) values(?,?,?,?,?,?)",
        ).run(
          code,
          "Full",
          it.Tech === "three" ? "Three.js" : it.Tech === "phaser" ? "Phaser" : "HTML5",
          "Mouse, touch or keyboard controls.",
          "Desktop, tablet and phone",
          totalBytes,
        );
        db.prepare(
          `insert into game_meta(gid,orientation,width,height,languages,child_friendly,no_blood,exclusive,has_iap,multiplayer,collection,age_rating,extra_tags)
           values(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        ).run(
          gid,
          "Landscape",
          1280,
          720,
          "en",
          isChild ? 1 : 0,
          isNoBlood ? 1 : 0,
          0,
          0,
          0,
          it.Category === "3D" ? "Best new" : "",
          isChild ? "Everyone" : "12+",
          inferExtraTags(it),
        );
        db.prepare(
          `insert into game_credits(gid,source,author,license,repo_url,copyright_notice,notes)
           values(?,?,?,?,?,?,?)`,
        ).run(
          gid,
          "Games Hub (sausi-7)",
          "sausi-7 & contributors",
          "MIT License",
          it.Link,
          licHub,
          "Pinned commit c97ef8bec4a4ce3154b4345a79aeda3ea2a6a465. Verified self-contained & <= 5 MB.",
        );
        db.exec("commit");
        importedHub++;
      } catch (e) {
        db.exec("rollback");
        skipped.push({ id: it.ID, title, reason: e.message });
      }
    }
  }

  const totalLive = db.prepare("select count(*) n from games where live is not null").get().n;
  console.log(JSON.stringify({ imported100, importedHub, totalLive, skippedCount: skipped.length, skipped }, null, 2));
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
