// Importer for 9 verified permissive-licensed classic GitHub HTML5/WebGL games.
import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join, relative, resolve } from "node:path";

const DATA_DIR = process.env.DATA_DIR || resolve(homedir(), ".playvolt");
const BASE = process.env.GH_BASE || "";
const db = new DatabaseSync(join(DATA_DIR, "portal.db"));
db.exec("PRAGMA journal_mode=WAL;");

const GAMES = [
  {
    dir: "underrun",
    code: "gh-underrun",
    title: "Underrun",
    genre: "Action",
    author: "Dominic Szablewski (phoboslab)",
    license: "MIT License",
    licFile: "LICENSE.md",
    repoUrl: "https://github.com/phoboslab/underrun",
    entry: "index-debug.html",
    desc: "Atmospheric WebGL twin-stick sci-fi shooter inside an underground research base. Fight off swarms of crawling machines and reboot all terminals.",
    controls: "WASD / Arrow keys to move, mouse to aim & shoot.",
    devices: "Desktop",
    engine: "WebGL",
    tags: "Action,Shooter,3D,WebGL,Sci-Fi,Survival,Top performer",
    collection: "Top performer",
    age: "7+",
    featured: 1,
  },
  {
    dir: "radius-raid",
    code: "gh-radius-raid",
    title: "Radius Raid",
    genre: "Action",
    author: "Jack Rugile",
    license: "MIT License",
    licFile: "LICENSE.md",
    repoUrl: "https://github.com/jackrugile/radius-raid-js13k",
    entry: "index.html",
    desc: "High-intensity neon twin-stick space shooter featuring 13 distinct enemy types, weapon power-ups, screen-shaking explosions, and synth audio.",
    controls: "WASD / Arrow keys to move, mouse to aim & fire, P to pause, M to mute.",
    devices: "Desktop",
    engine: "HTML5",
    tags: "Action,Shooter,Space,Arcade,Retro,Survival",
    collection: "Top performer",
    age: "7+",
    featured: 1,
  },
  {
    dir: "astray",
    code: "gh-astray",
    title: "Astray 3D Maze",
    genre: "Puzzle",
    author: "Rye Terrell (wwwtyro)",
    license: "Unlicense (Public Domain)",
    licFile: "License.md",
    repoUrl: "https://github.com/wwwtyro/Astray",
    entry: "index.html",
    desc: "Roll a gleaming steel ball through atmospheric 3D mazes built with Three.js and Box2D physics.",
    controls: "Arrow keys / WASD to tilt and roll the ball through the maze.",
    devices: "Desktop",
    engine: "Three.js",
    tags: "Puzzle,3D,Maze,Physics,Logic",
    collection: "Best new",
    age: "Everyone",
    featured: 1,
  },
  {
    dir: "hexgl",
    code: "gh-hexgl",
    title: "HexGL 3D Racing",
    genre: "Racing",
    author: "Thibaut Despoulain (BKcore)",
    license: "MIT License",
    licFile: "LICENSE",
    repoUrl: "https://github.com/BKcore/HexGL",
    entry: "index.html",
    desc: "Futuristic high-speed anti-gravity 3D WebGL racing game inspired by classic arcade hover-racers.",
    controls: "Arrow keys / WASD to steer, A/D for airbrakes, click Play to launch.",
    devices: "Desktop, tablet and phone",
    engine: "WebGL",
    tags: "Racing,3D,WebGL,Sci-Fi,Driving,Arcade",
    collection: "Top performer",
    age: "Everyone",
    featured: 1,
  },
  {
    dir: "javascript-racer",
    code: "gh-js-racer",
    title: "OutRun Highway Racer",
    genre: "Racing",
    author: "Jake Gordon",
    license: "MIT License",
    licFile: "LICENSE",
    repoUrl: "https://github.com/jakesgordon/javascript-racer",
    entry: "v4.final.html",
    desc: "Classic retro pseudo-3D highway racing with rolling hills, sharp curves, rival traffic, and blazing coastal roads.",
    controls: "Up / W to accelerate, Down / S to brake, Left/Right or A/D to steer.",
    devices: "Desktop",
    engine: "HTML5",
    tags: "Racing,Driving,Retro,Arcade,Timing",
    collection: "Top performer",
    age: "Everyone",
    featured: 1,
  },
  {
    dir: "tower-game",
    code: "gh-tower-game",
    title: "Tower Bloxx Sky",
    genre: "Arcade",
    author: "BMQB, Inc (iamkun)",
    license: "MIT License",
    licFile: "LICENSE",
    repoUrl: "https://github.com/iamkun/tower_game",
    entry: "index.html",
    desc: "Time each swinging floor drop with precision to stack a towering skyscraper and chain perfect combo bonuses.",
    controls: "Tap, click, or press Space to drop each floor block.",
    devices: "Desktop, tablet and phone",
    engine: "HTML5",
    tags: "Arcade,Timing,Casual,Creative,Skill",
    collection: "Best new",
    age: "Everyone",
    featured: 0,
  },
  {
    dir: "particle-clicker",
    code: "gh-particle-clicker",
    title: "Particle Clicker",
    genre: "Simulation",
    author: "CERN Summer Students (Igor Babuschkin et al.)",
    license: "MIT License",
    licFile: "LICENSE",
    repoUrl: "https://github.com/particle-clicker/particle-clicker",
    entry: "index.html",
    desc: "Run a CERN-style particle physics lab! Click the detector to collect events, publish research, hire physicists, and discover real particles.",
    controls: "Click or tap the particle detector and lab upgrades.",
    devices: "Desktop, tablet and phone",
    engine: "HTML5",
    tags: "Simulation,Educational,Idle,Science,Casual",
    collection: "Hidden gem",
    age: "Everyone",
    featured: 0,
  },
  {
    dir: "hyperspace-gc",
    code: "gh-hyperspace-gc",
    title: "Hyperspace Garbage Collector",
    genre: "Action",
    author: "razh (GitHub Game Off 2013)",
    license: "MIT License",
    licFile: "LICENSE",
    repoUrl: "https://github.com/razh/game-off-2013",
    entry: "index.html",
    desc: "GitHub Game Off classic — pilot a nimble orbital cleanup ship through deep space to collect debris and dodge cosmic hazards.",
    controls: "WASD / Arrow keys to steer, mouse or Space to interact.",
    devices: "Desktop",
    engine: "HTML5",
    tags: "Action,Space,Arcade,Retro,Survival",
    collection: "Hidden gem",
    age: "Everyone",
    featured: 0,
  },
  {
    dir: "ns-shaft",
    code: "gh-ns-shaft",
    title: "NS-Shaft",
    genre: "Action",
    author: "iPel",
    license: "Apache License 2.0",
    licFile: "LICENSE",
    repoUrl: "https://github.com/iPel/NS-SHAFT",
    entry: "index.html",
    desc: "Retro vertical descent survival game — leap down endless moving platforms while avoiding ceiling spikes and crumbling ledges.",
    controls: "Left / Right arrow keys or tap left/right side of screen.",
    devices: "Desktop, tablet and phone",
    engine: "HTML5",
    tags: "Action,Jump & Run,Arcade,Retro,Survival",
    collection: "",
    age: "Everyone",
    featured: 0,
  },
];

const SKIP_DIRS = new Set([".git", "node_modules", "sass", "src"]);
const SKIP_EXT = new Set([".md", ".txt", ".yml", ".yaml", ".coffee", ".scss", ".sh", ".zip", ".appcache", ".htaccess"]);

function walk(dir, root = dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".")) continue;
    const fp = join(dir, name);
    const st = statSync(fp);
    if (st.isDirectory()) {
      if (SKIP_DIRS.has(name)) continue;
      walk(fp, root, out);
    } else {
      if (SKIP_EXT.has(extname(name).toLowerCase())) continue;
      if (/^(Rakefile|package|bootstrap-config|build\.sh|shrinkit)/i.test(name)) continue;
      out.push({ rel: relative(root, fp).replace(/\\/g, "/"), full: fp, size: st.size });
    }
  }
  return out;
}

function cleanHtml(html) {
  // Remove external analytics / tracking scripts and external fonts that fail CSP
  html = html.replace(/<script[^>]+googletagmanager[^>]*><\/script>/gi, "");
  html = html.replace(/<script[^>]*>[^<]*gtag\([^<]*<\/script>/gi, "");
  html = html.replace(/<script[^>]+google-analytics[^>]*><\/script>/gi, "");
  html = html.replace(/<link[^>]+href=["']https?:\/\/[^"']+["'][^>]*>/gi, "");
  return html;
}

let imported = 0;
for (const g of GAMES) {
  const folder = join(BASE, g.dir);
  if (!existsSync(folder)) {
    console.log("SKIP missing:", g.dir);
    continue;
  }
  if (db.prepare("select 1 from builds where code=?").get(g.code)) {
    console.log("ALREADY IMPORTED:", g.title);
    continue;
  }
  const files = walk(folder);
  const totalBytes = files.reduce((a, f) => a + f.size, 0);
  if (totalBytes > 45000000) {
    console.log("SKIP too large:", g.title, totalBytes);
    continue;
  }
  const entryFull = join(folder, g.entry);
  if (!existsSync(entryFull)) {
    console.log("SKIP missing entry:", g.title, g.entry);
    continue;
  }
  const licPath = join(folder, g.licFile);
  const licText = existsSync(licPath) ? readFileSync(licPath, "utf8").trim() : g.license;

  const entryHtml = cleanHtml(readFileSync(entryFull, "utf8"));
  const cover = `/pv-covers/${g.code}.webp`;

  db.exec("begin immediate");
  try {
    const gid = db.prepare("insert into games(uid,featured) values(0,?)").run(g.featured).lastInsertRowid;
    const bid = db
      .prepare(
        "insert into builds(gid,title,genre,details,cover,code,status) values(?,?,?,?,?,?,'Live')",
      )
      .run(gid, g.title, g.genre, g.desc, cover, g.code).lastInsertRowid;
    db.prepare("update games set live=? where id=?").run(bid, gid);

    // Insert index.html from chosen entry
    db.prepare("insert or replace into files(code,path,content) values(?,?,?)").run(
      g.code,
      "index.html",
      Buffer.from(entryHtml, "utf8"),
    );
    for (const f of files) {
      if (f.rel === "index.html") continue;
      let buf = readFileSync(f.full);
      if (f.rel.endsWith(".html")) {
        buf = Buffer.from(cleanHtml(buf.toString("utf8")), "utf8");
      }
      db.prepare("insert or replace into files(code,path,content) values(?,?,?)").run(
        g.code,
        f.rel,
        buf,
      );
    }

    db.prepare(
      "insert into launch(code,stage,engine,controls,devices,initial) values(?,?,?,?,?,?)",
    ).run(g.code, "Full", g.engine, g.controls, g.devices, totalBytes);
    db.prepare(
      `insert into game_meta(gid,orientation,width,height,languages,child_friendly,no_blood,exclusive,has_iap,multiplayer,collection,age_rating,extra_tags)
       values(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      gid,
      g.code === "gh-tower-game" || g.code === "gh-ns-shaft" ? "Portrait" : "Landscape",
      g.code === "gh-tower-game" || g.code === "gh-ns-shaft" ? 540 : 1280,
      g.code === "gh-tower-game" || g.code === "gh-ns-shaft" ? 960 : 720,
      "en",
      1,
      g.code === "gh-underrun" ? 0 : 1,
      0,
      0,
      0,
      g.collection,
      g.age,
      g.tags,
    );
    db.prepare(
      `insert into game_credits(gid,source,author,license,repo_url,copyright_notice,notes)
       values(?,?,?,?,?,?,?)`,
    ).run(
      gid,
      "GitHub Open Source",
      g.author,
      g.license,
      g.repoUrl,
      licText,
      "Verified permissive open-source HTML5/WebGL game. Analytics removed for strict sandbox compatibility.",
    );
    db.exec("commit");
    imported++;
    console.log(`IMPORTED: ${g.title} (${(totalBytes / 1024).toFixed(0)} KB, ${files.length} files, ${g.license})`);
  } catch (e) {
    db.exec("rollback");
    console.error("FAIL:", g.title, e.message);
  }
}

const totalLive = db.prepare("select count(*) n from games where live is not null").get().n;
console.log({ imported, totalLive });
