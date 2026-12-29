// PlayVolt Serverless Edge API (Cloudflare Pages Functions + D1 + Web Crypto)
// Bindings expected in wrangler.toml / Cloudflare Dashboard:
//   env.DB      -> Cloudflare D1 database (schema.sql + seed-d1.sql)
//   env.BUILDS  -> (Optional) Cloudflare R2 bucket for uploaded game builds
//   env.OWNER_SETUP_KEY -> (Optional) Secret for first-time owner account creation

const ALLOWED_LOCALES = ["en", "es", "fr", "de", "hi", "pt", "it"];
const RATE_LIMIT_MAP = new Map();

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function xmlEsc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function field(v, max = 100) {
  if (typeof v !== "string" || !v.trim() || v.trim().length > max) {
    throw Object.assign(new Error("Check text fields and lengths"), { status: 400 });
  }
  return v.trim();
}

function randHex(bytes = 24) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: enc.encode(saltHex),
      iterations: 100000,
      hash: "SHA-256",
    },
    keyMat,
    256,
  );
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Persistent D1 sliding-window rate limiter with fast in-isolate cache
async function checkRateLimit(db, bucket, maxPerMin) {
  const now = Date.now();
  const windowEnd = Math.floor(now / 60000) * 60000 + 60000;
  const mem = RATE_LIMIT_MAP.get(bucket);
  if (mem && mem.reset > now && mem.count >= maxPerMin) {
    throw Object.assign(new Error("Rate limit exceeded. Try again shortly."), {
      status: 429,
      retryAfter: Math.max(1, Math.ceil((mem.reset - now) / 1000)),
    });
  }
  const row = await db
    .prepare("SELECT count, reset_at FROM rate_limits WHERE bucket = ?")
    .bind(bucket)
    .first();
  if (!row || row.reset_at <= now) {
    await db
      .prepare("INSERT OR REPLACE INTO rate_limits(bucket, count, reset_at) VALUES (?, 1, ?)")
      .bind(bucket, windowEnd)
      .run();
    RATE_LIMIT_MAP.set(bucket, { count: 1, reset: windowEnd });
    return;
  }
  if (row.count >= maxPerMin) {
    RATE_LIMIT_MAP.set(bucket, { count: row.count, reset: row.reset_at });
    throw Object.assign(new Error("Rate limit exceeded. Try again shortly."), {
      status: 429,
      retryAfter: Math.max(1, Math.ceil((row.reset_at - now) / 1000)),
    });
  }
  await db
    .prepare("UPDATE rate_limits SET count = count + 1 WHERE bucket = ?")
    .bind(bucket)
    .run();
  RATE_LIMIT_MAP.set(bucket, { count: row.count + 1, reset: row.reset_at });
}

function getCookie(req, name) {
  const cookie = req.headers.get("Cookie") || "";
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${name}=([a-f0-9]+)`));
  return m ? m[1] : "";
}

async function getLiveGames(db) {
  const sql = `
    SELECT
      g.id, g.plays, g.featured, g.sponsor, g.url,
      b.id AS version, b.title, b.genre, b.details, b.cover, b.code, b.created,
      COALESCE(u.studio, 'PlayVolt Originals') AS studio,
      COALESCE(l.stage, 'Full') AS stage, l.engine, l.controls, l.devices, l.initial,
      COALESCE(m.orientation, 'Landscape') AS orientation,
      COALESCE(m.width, 1280) AS width,
      COALESCE(m.height, 720) AS height,
      COALESCE(m.languages, 'en') AS languages,
      COALESCE(m.child_friendly, 1) AS child_friendly,
      COALESCE(m.no_blood, 1) AS no_blood,
      COALESCE(m.exclusive, 0) AS exclusive,
      COALESCE(m.has_iap, 0) AS has_iap,
      COALESCE(m.multiplayer, 0) AS multiplayer,
      COALESCE(m.collection, '') AS collection,
      COALESCE(m.age_rating, 'Everyone') AS age_rating,
      COALESCE(m.extra_tags, '') AS extra_tags,
      COALESCE((SELECT COUNT(*) FROM votes v WHERE v.g = g.id AND v.v = 1), 0) AS up,
      COALESCE((SELECT COUNT(*) FROM votes v WHERE v.g = g.id AND v.v = -1), 0) AS down,
      COALESCE((SELECT SUM(n) FROM dailyplays d WHERE d.g = g.id AND d.day >= date('now','-6 days')), 0) AS weekly,
      COALESCE((SELECT AVG(stars) FROM ratings r WHERE r.gid = g.id), 0) AS avg_stars,
      COALESCE((SELECT COUNT(*) FROM ratings r WHERE r.gid = g.id), 0) AS rating_count,
      c.source AS credit_source, c.author AS credit_author, c.license AS credit_license,
      c.repo_url AS credit_repo, c.copyright_notice AS credit_notice, c.notes AS credit_notes
    FROM games g
    JOIN builds b ON g.live = b.id
    LEFT JOIN users u ON u.id = g.uid
    LEFT JOIN launch l ON l.code = b.code
    LEFT JOIN game_meta m ON m.gid = g.id
    LEFT JOIN game_credits c ON c.gid = g.id
    ORDER BY g.featured DESC, b.id DESC
  `;
  const { results } = await db.prepare(sql).all();
  return (results || []).map((g) => {
    const avgStars = Math.round((Number(g.avg_stars) || 0) * 10) / 10;
    const voteScore = (g.up + 1) / (g.up + g.down + 2);
    const starPart = avgStars ? avgStars / 5 : voteScore;
    const playPart = Math.min(1, Math.log10((g.plays || 0) + 1) / 3);
    const weekPart = Math.min(1, (g.weekly || 0) / 20);
    const bonus = (g.featured ? 0.14 : 0) + (g.exclusive ? 0.08 : 0) + (g.collection === "Top performer" ? 0.07 : 0);
    const rkScore = Math.min(100, Math.round((starPart * 45 + playPart * 25 + weekPart * 15 + bonus * 100) * 10) / 10);
    return {
      id: g.id,
      version: g.version,
      title: g.title,
      genre: g.genre,
      details: g.details,
      cover: g.cover,
      code: g.code,
      created: g.created,
      studio: g.studio,
      plays: g.plays,
      featured: g.featured,
      sponsor: g.sponsor,
      url: g.url,
      stage: g.stage,
      engine: g.engine,
      controls: g.controls,
      devices: g.devices,
      initial: g.initial,
      orientation: g.orientation,
      width: g.width,
      height: g.height,
      languages: g.languages,
      childFriendly: !!g.child_friendly,
      noBlood: !!g.no_blood,
      exclusive: !!g.exclusive,
      hasIap: !!g.has_iap,
      multiplayer: !!g.multiplayer,
      collection: g.collection,
      ageRating: g.age_rating,
      extraTags: g.extra_tags,
      up: g.up,
      down: g.down,
      weekly: g.weekly,
      avgStars,
      ratingCount: g.rating_count,
      rkScore,
      credit: g.credit_license
        ? {
            source: g.credit_source,
            author: g.credit_author,
            license: g.credit_license,
            repoUrl: g.credit_repo,
            copyrightNotice: g.credit_notice,
            notes: g.credit_notes,
          }
        : null,
    };
  });
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const db = env.DB;
  if (!db) {
    return json({ error: "D1 database binding (DB) not configured" }, 503);
  }

  const url = new URL(request.url);
  const origin = url.origin;
  const subPath = Array.isArray(params.path) ? params.path.join("/") : String(params.path || "");
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";

  try {
    // Public Health Check
    if (request.method === "GET" && subPath === "health") {
      const row = await db.prepare("SELECT COUNT(*) AS games FROM games WHERE live IS NOT NULL").first();
      return json({ ok: true, db: "ok", edge: request.cf?.colo || "global", games: row?.games || 0, version: "2.1.0" });
    }

    // Session resolution
    const token = getCookie(request, "pv");
    const me = token
      ? await db
          .prepare(
            "SELECT u.id, u.studio, u.email, u.role FROM users u JOIN sessions s ON s.uid = u.id WHERE s.token = ? AND s.expires > ?",
          )
          .bind(token, Date.now())
          .first()
      : null;
    const admin = me?.role === "owner";

    // Public Edge-Cached GET Endpoints
    if (request.method === "GET") {
      if (subPath === "arcade") {
        const games = await getLiveGames(db);
        const genres = [...new Set(games.map((g) => g.genre))].sort();
        if (url.searchParams.has("originals")) {
          return json([], 200, { "Cache-Control": "public, max-age=120, s-maxage=300" });
        }
        if (url.searchParams.has("shelves")) {
          const mapItem = (g) => ({
            id: g.id,
            title: g.title,
            genre: g.genre,
            cover: g.cover,
            provider: "PlayVolt",
            rating: g.avgStars || null,
          });
          const top = [...games].sort((a, b) => b.rkScore - a.rkScore || b.plays - a.plays).slice(0, 10).map(mapItem);
          const shelves = [
            { title: "Top Games", items: top },
            ...genres
              .map((title) => ({
                title,
                items: games.filter((g) => g.genre === title).slice(0, 10).map(mapItem),
              }))
              .filter((s) => s.items.length),
          ];
          return json(shelves, 200, { "Cache-Control": "public, max-age=120, s-maxage=300" });
        }
        const id = Number(url.searchParams.get("id") || 0);
        if (id) {
          const g = games.find((x) => x.id === id) || null;
          return json({ game: g }, 200, { "Cache-Control": "public, max-age=60" });
        }
        const genre = (url.searchParams.get("genre") || "").trim();
        const q = (url.searchParams.get("q") || "").trim().toLowerCase();
        const offset = Math.max(0, Math.min(100000, parseInt(url.searchParams.get("offset") || "0", 10) || 0));
        const filtered = games.filter(
          (g) =>
            (!genre || g.genre === genre) &&
            (!q || `${g.title} ${g.extraTags || ""} ${g.genre}`.toLowerCase().includes(q)),
        );
        return json(
          {
            genres,
            total: filtered.length,
            rows: filtered.slice(offset, offset + 30).map((g) => ({
              id: g.id,
              title: g.title,
              genre: g.genre,
              cover: g.cover,
              provider: "PlayVolt",
              rating: g.avgStars || null,
            })),
          },
          200,
          { "Cache-Control": "public, max-age=120, s-maxage=300" },
        );
      }

      if (subPath === "credits") {
        const { results } = await db
          .prepare(
            "SELECT c.*, b.title, b.genre, g.id FROM game_credits c JOIN games g ON g.id = c.gid JOIN builds b ON b.id = g.live ORDER BY c.source, b.title",
          )
          .all();
        return json({ items: results || [] }, 200, {
          "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600",
          "Access-Control-Allow-Origin": "*",
        });
      }

      if (subPath === "feed.json" || subPath === "feed.rss") {
        const sid = (url.searchParams.get("sid") || "").trim();
        if (/^[a-zA-Z0-9_-]{3,32}$/.test(sid)) {
          await db.prepare("UPDATE affiliates SET views = views + 1 WHERE sid = ?").bind(sid).run();
        }
        let rows = await getLiveGames(db);
        const cat = (url.searchParams.get("category") || "").trim().toLowerCase();
        const col = (url.searchParams.get("collection") || "").trim().toLowerCase();
        const ori = (url.searchParams.get("orientation") || "").trim().toLowerCase();
        const lang = (url.searchParams.get("lang") || "").trim().toLowerCase();
        const q = (url.searchParams.get("q") || "").trim().toLowerCase();
        if (cat) rows = rows.filter((g) => g.genre.toLowerCase() === cat || (g.extraTags || "").toLowerCase().includes(cat));
        if (col) rows = rows.filter((g) => (g.collection || "").toLowerCase() === col);
        if (ori) rows = rows.filter((g) => g.orientation.toLowerCase() === ori || g.orientation.toLowerCase() === "both");
        if (lang) rows = rows.filter((g) => (g.languages || "en").split(",").map((s) => s.trim().toLowerCase()).includes(lang));
        if (q) rows = rows.filter((g) => [g.title, g.details, g.genre, g.studio, g.extraTags].join(" ").toLowerCase().includes(q));
        if (url.searchParams.get("child_friendly") === "1") rows = rows.filter((g) => g.childFriendly);
        if (url.searchParams.get("no_blood") === "1") rows = rows.filter((g) => g.noBlood);
        if (url.searchParams.get("exclusive") === "1") rows = rows.filter((g) => g.exclusive);
        if (url.searchParams.get("mobile") === "1") rows = rows.filter((g) => g.code.startsWith("native") || /mobile|phone|tablet|touch/i.test(g.devices || ""));
        const sort = (url.searchParams.get("sort") || "rkscore").toLowerCase();
        if (sort === "popular") rows.sort((a, b) => b.plays - a.plays);
        else if (sort === "newest") rows.sort((a, b) => b.version - a.version);
        else if (sort === "rating") rows.sort((a, b) => b.avgStars - a.avgStars || b.up - b.down - (a.up - a.down));
        else if (sort === "title") rows.sort((a, b) => a.title.localeCompare(b.title));
        else rows.sort((a, b) => b.rkScore - a.rkScore || b.plays - a.plays);
        const limitN = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));
        const pageN = Math.max(1, Number(url.searchParams.get("page")) || 1);
        const total = rows.length;
        const paged = rows.slice((pageN - 1) * limitN, pageN * limitN);

        if (subPath === "feed.rss") {
          const items = paged
            .map(
              (g) => `<item><title>${xmlEsc(g.title)}</title><link>${xmlEsc(origin + "/#game/" + g.id)}</link><guid isPermaLink="false">pv-${g.id}</guid><description>${xmlEsc(g.details)}</description><category>${xmlEsc(g.genre)}</category></item>`,
            )
            .join("\n");
          return new Response(
            `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>PlayVolt HTML5 Games</title><link>${xmlEsc(origin)}</link><description>Curated instant-play HTML5 & WebGL games</description>${items}</channel></rss>`,
            {
              headers: {
                "Content-Type": "application/rss+xml; charset=utf-8",
                "Cache-Control": "public, max-age=180, s-maxage=300, stale-while-revalidate=600",
                "Access-Control-Allow-Origin": "*",
              },
            },
          );
        }

        return json(
          {
            provider: "PlayVolt",
            version: "2.2",
            publisherId: sid || null,
            total,
            page: pageN,
            limit: limitN,
            items: paged.map((g) => ({
              ...g,
              thumbnailUrl: g.cover.startsWith("http") ? g.cover : origin + g.cover,
              gameUrl: `${origin}/#game/${g.id}${sid ? "?sid=" + encodeURIComponent(sid) : ""}`,
              embedUrl: `${origin}/embed.html?id=${g.id}${sid ? "&sid=" + encodeURIComponent(sid) : ""}`,
            })),
          },
          200,
          {
            "Cache-Control": "public, max-age=180, s-maxage=300, stale-while-revalidate=600",
            "Access-Control-Allow-Origin": "*",
          },
        );
      }

      if (subPath === "oembed") {
        const target = url.searchParams.get("url") || "";
        const m = target.match(/#(?:game|embed)\/(\d+)|\/embed\/(\d+)|[?&]id=(\d+)/);
        const gid = Number(m?.[1] || m?.[2] || m?.[3]);
        const games = await getLiveGames(db);
        const g = games.find((x) => x.id === gid);
        if (!g) return json({ error: "Game not found" }, 404);
        const embedUrl = `${origin}/embed.html?id=${g.id}`;
        return json(
          {
            version: "1.0",
            type: "rich",
            provider_name: "PlayVolt",
            provider_url: origin,
            title: g.title,
            author_name: g.studio,
            width: g.width,
            height: g.height,
            thumbnail_url: g.cover.startsWith("http") ? g.cover : origin + g.cover,
            html: `<iframe src="${embedUrl}" width="${g.width}" height="${g.height}" frameborder="0" allowfullscreen allow="autoplay; fullscreen; gamepad"></iframe>`,
          },
          200,
          {
            "Cache-Control": "public, max-age=300, s-maxage=600",
            "Access-Control-Allow-Origin": "*",
          },
        );
      }

      if (subPath.startsWith("portal/")) {
        const slug = subPath.slice(7).toLowerCase();
        const portal = await db.prepare("SELECT * FROM whitelabels WHERE slug = ?").bind(slug).first();
        if (!portal) return json({ error: "Portal not found" }, 404);
        let games = await getLiveGames(db);
        if (portal.child_only) games = games.filter((g) => g.childFriendly);
        if (portal.no_blood) games = games.filter((g) => g.noBlood);
        return json({ portal, games }, 200, { "Cache-Control": "public, max-age=60, s-maxage=120" });
      }

      if (subPath === "state") {
        const games = await getLiveGames(db);
        const settingsRow = (await db.prepare("SELECT * FROM settings WHERE id = 1").first()) || { share: 70, ads: 0, uploads: 1 };
        const rulesRow = (await db.prepare("SELECT days, players, score FROM rules WHERE id = 1").first()) || { days: 7, players: 500, score: 16 };
        const settings = { ...settingsRow, ...rulesRow };
        const affiliates = me
          ? (
              await db
                .prepare(
                  admin
                    ? "SELECT a.*, u.studio FROM affiliates a JOIN users u ON u.id = a.uid ORDER BY a.created DESC"
                    : "SELECT a.*, u.studio FROM affiliates a JOIN users u ON u.id = a.uid WHERE a.uid = ? ORDER BY a.created DESC",
                )
                .bind(...(admin ? [] : [me.id]))
                .all()
            ).results || []
          : [];
        const whitelabels = me
          ? (
              await db
                .prepare(
                  admin
                    ? "SELECT * FROM whitelabels ORDER BY created DESC"
                    : "SELECT * FROM whitelabels WHERE uid = ? ORDER BY created DESC",
                )
                .bind(...(admin ? [] : [me.id]))
                .all()
            ).results || []
          : [];
        const reports = admin
          ? (
              await db
                .prepare(
                  "SELECT r.*, b.title, u.studio FROM reports r LEFT JOIN games g ON g.id = r.gid LEFT JOIN builds b ON b.id = g.live LEFT JOIN users u ON u.id = r.uid ORDER BY r.id DESC LIMIT 100",
                )
                .all()
            ).results || []
          : [];
        const requests = me
          ? (
              await db
                .prepare(
                  admin
                    ? "SELECT l.*, u.email FROM licenses l JOIN users u ON u.id = l.uid ORDER BY l.id DESC"
                    : "SELECT l.*, u.email FROM licenses l JOIN users u ON u.id = l.uid WHERE l.uid = ? ORDER BY l.id DESC",
                )
                .bind(...(admin ? [] : [me.id]))
                .all()
            ).results || []
          : [];
        return json(
          {
            games: settings.ads ? games : games.map((g) => ({ ...g, sponsor: "", url: "" })),
            settings,
            me,
            setup: !!env.OWNER_SETUP_KEY && !(await db.prepare("SELECT id FROM users WHERE role = 'owner'").first()),
            wallet: null,
            requests,
            builds: [],
            income: [],
            developers: [],
            affiliates,
            whitelabels,
            reports,
          },
          200,
          me ? {} : { "Cache-Control": "public, max-age=30, s-maxage=120, stale-while-revalidate=300" },
        );
      }

      return json({ error: "Not found" }, 404);
    }

    // Strict Origin Check (CSRF Protection) on ALL POST requests
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    if (request.headers.get("Origin") !== origin) {
      return json({ error: "Invalid origin" }, 403);
    }
    const contentLen = Number(request.headers.get("Content-Length") || 0);
    if (contentLen > 1000000) return json({ error: "Request too large" }, 413);

    await checkRateLimit(db, `${ip}:api`, 120);
    const p = await request.json();

    if (subPath === "play") {
      const id = Number(p.id);
      if (!Number.isSafeInteger(id)) return json({ error: "Invalid game ID" }, 400);
      await db.batch([
        db
          .prepare("INSERT INTO dailyplays(day, g, n) VALUES(date('now'), ?, 1) ON CONFLICT(day, g) DO UPDATE SET n = n + 1")
          .bind(id),
        db.prepare("UPDATE games SET plays = plays + 1 WHERE id = ? AND live IS NOT NULL").bind(id),
      ]);
      return json({ ok: true });
    }

    if (subPath === "event") {
      const id = Number(p.id);
      if (!Number.isSafeInteger(id)) return json({ error: "Invalid game ID" }, 400);
      const exists = await db.prepare("SELECT id FROM games WHERE id = ? AND live IS NOT NULL").bind(id).first();
      if (!exists) return json({ error: "Game not found" }, 404);
      await db.prepare("INSERT OR IGNORE INTO metrics(gid) VALUES(?)").bind(id).run();
      if (p.event === "view") await db.prepare("UPDATE metrics SET views = views + 1 WHERE gid = ?").bind(id).run();
      else if (p.event === "click") await db.prepare("UPDATE metrics SET clicks = clicks + 1 WHERE gid = ?").bind(id).run();
      else if (p.event === "time") await db.prepare("UPDATE metrics SET seconds = seconds + 10 WHERE gid = ?").bind(id).run();
      else if (p.event === "error") await db.prepare("UPDATE metrics SET errors = errors + 1 WHERE gid = ?").bind(id).run();
      else if (p.event === "loaded") await db.prepare("UPDATE metrics SET loaded = loaded + 1 WHERE gid = ?").bind(id).run();
      else if (p.event === "gameplay") await db.prepare("UPDATE metrics SET started = started + 1 WHERE gid = ?").bind(id).run();
      else if (p.event === "load") {
        const ms = Math.min(120000, Math.max(1, Number(p.ms) || 1));
        await db.prepare("UPDATE metrics SET loads = loads + 1, ms = ms + ?, started = started + 1 WHERE gid = ?").bind(ms, id).run();
      } else if (p.event === "start") {
        await db.prepare("UPDATE metrics SET sessions = sessions + 1 WHERE gid = ?").bind(id).run();
      }
      return json({ ok: true });
    }

    if (subPath === "worlds") {
      if (p.action === "shelves") return json([]);
      if (p.action === "directory") return json({ groups: [], total: 0, rows: [] });
      return json({ ok: true, rows: [], total: 0 });
    }

    if (subPath === "rewards") {
      const gid = Number(p.game || 0);
      if (!gid) return json({ social: { up: 0, down: 0, vote: 0, comments: [] } });
      if (p.action === "vote" && me && [1, -1, 0].includes(Number(p.vote))) {
        await db.prepare("INSERT OR REPLACE INTO votes(g, u, v) VALUES(?, ?, ?)").bind(gid, me.id, Number(p.vote)).run();
      }
      if (p.action === "comment" && me) {
        await checkRateLimit(db, `${me.id}:comment`, 10);
        await db.prepare("INSERT INTO comments(g, u, body) VALUES(?, ?, ?)").bind(gid, me.id, field(p.text || p.body, 300)).run();
      }
      const tally = await db.prepare("SELECT COUNT(CASE WHEN v=1 THEN 1 END) AS up, COUNT(CASE WHEN v=-1 THEN 1 END) AS down FROM votes WHERE g = ?").bind(gid).first();
      const myVote = me ? await db.prepare("SELECT v FROM votes WHERE g = ? AND u = ?").bind(gid, me.id).first() : null;
      const { results: comments } = await db
        .prepare("SELECT c.id, c.body, u.studio FROM comments c JOIN users u ON u.id = c.u WHERE c.g = ? ORDER BY c.id DESC LIMIT 30")
        .bind(gid)
        .all();
      return json({ social: { up: tally?.up || 0, down: tally?.down || 0, vote: myVote?.v || 0, comments: comments || [] } });
    }

    if (subPath === "rate") {
      await checkRateLimit(db, `${ip}:rate`, 30);
      const gid = Number(p.id);
      const stars = Number(p.stars);
      const visitor = field(p.visitor, 80);
      if (!Number.isSafeInteger(gid) || !Number.isInteger(stars) || stars < 1 || stars > 5) {
        return json({ error: "Invalid rating" }, 400);
      }
      await db
        .prepare("INSERT INTO ratings(gid, visitor, stars) VALUES(?, ?, ?) ON CONFLICT(gid, visitor) DO UPDATE SET stars = excluded.stars")
        .bind(gid, visitor, stars)
        .run();
      const r = await db.prepare("SELECT AVG(stars) AS avgStars, COUNT(*) AS ratingCount FROM ratings WHERE gid = ?").bind(gid).first();
      return json({ ok: true, avgStars: Math.round((r?.avgStars || 0) * 10) / 10, ratingCount: r?.ratingCount || 0 });
    }

    if (subPath === "report") {
      await checkRateLimit(db, `${ip}:report`, 5);
      await db
        .prepare("INSERT INTO reports(gid, uid, reason, details) VALUES(?, ?, ?, ?)")
        .bind(Number(p.id), me?.id || null, field(p.reason, 60), field(p.details, 500))
        .run();
      return json({ ok: true });
    }

    if (subPath === "affiliate/track") {
      const sid = String(p.sid || "").trim();
      if (/^[a-zA-Z0-9_-]{3,32}$/.test(sid)) {
        const col = p.event === "click" ? "clicks" : p.event === "play" ? "plays" : "views";
        await db.prepare(`UPDATE affiliates SET ${col} = ${col} + 1 WHERE sid = ?`).bind(sid).run();
      }
      return json({ ok: true });
    }

    if (subPath === "account") {
      await checkRateLimit(db, `${ip}:auth`, 10);
      const email = field(p.email, 120).toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email) || typeof p.password !== "string" || p.password.length < 10 || p.password.length > 150) {
        return json({ error: "Valid email and 10–150 character password required" }, 400);
      }
      let u = await db.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
      if (p.mode === "login") {
        if (!u) return json({ error: "Incorrect email or password" }, 403);
        const h = await hashPassword(p.password, u.salt);
        if (!timingSafeEqualStr(h, u.hash)) return json({ error: "Incorrect email or password" }, 403);
      } else {
        if (u) return json({ error: "Email already registered" }, 409);
        const isOwner = p.mode === "owner";
        if (isOwner) {
          const existsOwner = await db.prepare("SELECT id FROM users WHERE role = 'owner'").first();
          if (existsOwner || !env.OWNER_SETUP_KEY || !timingSafeEqualStr(String(p.key || "").trim(), env.OWNER_SETUP_KEY)) {
            return json({ error: "Invalid owner setup key" }, 403);
          }
        }
        const salt = randHex(16);
        const hash = await hashPassword(p.password, salt);
        const role = isOwner ? "owner" : p.mode === "player" ? "player" : "developer";
        const res = await db
          .prepare("INSERT INTO users(email, studio, salt, hash, role) VALUES(?, ?, ?, ?, ?)")
          .bind(email, field(p.studio, 48), salt, hash, role)
          .run();
        u = { id: res.meta.last_row_id };
      }
      const session = randHex(24);
      await db.batch([
        db.prepare("DELETE FROM sessions WHERE expires < ?").bind(Date.now()),
        db.prepare("INSERT INTO sessions(token, uid, expires) VALUES(?, ?, ?)").bind(session, u.id, Date.now() + 604800000),
      ]);
      return json(
        { ok: true },
        200,
        {
          "Set-Cookie": `pv=${session}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=604800`,
        },
      );
    }

    if (subPath === "logout") {
      if (token) await db.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
      return json({ ok: true }, 200, { "Set-Cookie": "pv=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Strict" });
    }

    // Authenticated endpoints
    if (!me) return json({ error: "Sign in first" }, 401);

    if (subPath === "affiliate") {
      const sid = p.sid && /^[a-zA-Z0-9_-]{4,24}$/.test(p.sid) ? p.sid : "pv_" + randHex(4);
      const existing = await db.prepare("SELECT uid FROM affiliates WHERE sid = ?").bind(sid).first();
      if (existing && existing.uid !== me.id && !admin) return json({ error: "Publisher ID taken" }, 403);
      await db
        .prepare(
          "INSERT INTO affiliates(sid, uid, site_name, domain, traffic) VALUES(?, ?, ?, ?, ?) ON CONFLICT(sid) DO UPDATE SET site_name = excluded.site_name, domain = excluded.domain, traffic = excluded.traffic",
        )
        .bind(sid, me.id, field(p.siteName, 80), field(p.domain, 150), field(p.traffic || "Under 50k/mo", 40))
        .run();
      return json({ ok: true, sid });
    }

    if (subPath === "whitelabel") {
      if (p.delete && p.slug) {
        const cur = await db.prepare("SELECT uid FROM whitelabels WHERE slug = ?").bind(p.slug).first();
        if (!cur || (cur.uid !== me.id && !admin)) return json({ error: "Access denied" }, 403);
        await db.prepare("DELETE FROM whitelabels WHERE slug = ?").bind(p.slug).run();
        return json({ ok: true });
      }
      const slug = field(p.slug, 32).toLowerCase().replace(/[^a-z0-9-]/g, "-");
      const existing = await db.prepare("SELECT uid FROM whitelabels WHERE slug = ?").bind(slug).first();
      if (existing && existing.uid !== me.id && !admin) return json({ error: "Portal slug already taken" }, 403);
      const accent = /^#[0-9a-fA-F]{6}$/.test(p.accent || "") ? p.accent : "#48eed1";
      const locale = ALLOWED_LOCALES.includes(p.locale) ? p.locale : "en";
      await db
        .prepare(
          "INSERT INTO whitelabels(slug, uid, name, tagline, accent, locale, child_only, no_blood, show_ads, categories, sid) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(slug) DO UPDATE SET name = excluded.name, tagline = excluded.tagline, accent = excluded.accent, locale = excluded.locale, child_only = excluded.child_only, no_blood = excluded.no_blood, show_ads = excluded.show_ads, categories = excluded.categories, sid = excluded.sid",
        )
        .bind(
          slug,
          me.id,
          field(p.name, 60),
          String(p.tagline || "").slice(0, 140),
          accent,
          locale,
          +!!p.childOnly,
          +!!p.noBlood,
          p.showAds === undefined ? 1 : +!!p.showAds,
          String(p.categories || "").slice(0, 200),
          String(p.sid || "").slice(0, 32),
        )
        .run();
      return json({ ok: true, slug });
    }

    if (subPath === "license") {
      if (p.id) {
        if (!admin) return json({ error: "Owner access required" }, 403);
        if (!["Reviewing", "Follow up", "Declined", "Closed"].includes(p.status)) {
          return json({ error: "Invalid status" }, 400);
        }
        await db.prepare("UPDATE licenses SET status = ?, reply = ? WHERE id = ?").bind(p.status, field(p.reply, 500), Number(p.id)).run();
        return json({ ok: true });
      }
      await checkRateLimit(db, `${me.id}:license`, 5);
      const allowedKinds = ["License", "Rental", "Custom branding", "Advergame / Reskin", "Exclusive distribution"];
      if (!allowedKinds.includes(p.kind) || !Array.isArray(p.games) || !p.games.length || p.games.length > 100) {
        return json({ error: "Invalid license request" }, 400);
      }
      const titles = [];
      for (const id of [...new Set(p.games)]) {
        const g = await db.prepare("SELECT b.title FROM builds b JOIN games g ON b.id = g.live WHERE g.id = ?").bind(Number(id)).first();
        if (!g) return json({ error: "Game unavailable" }, 400);
        titles.push(`${g.title} (#${id})`);
      }
      await db.prepare("INSERT INTO licenses(uid, titles, kind, brief) VALUES(?, ?, ?, ?)").bind(me.id, titles.join(", "), p.kind, field(p.brief, 500)).run();
      return json({ ok: true });
    }

    // Owner / Admin-only endpoints
    if (!admin) return json({ error: "Owner access required" }, 403);

    if (subPath === "report/resolve") {
      const st = ["Open", "Resolved", "Dismissed"].includes(p.status) ? p.status : "Resolved";
      await db.prepare("UPDATE reports SET status = ? WHERE id = ?").bind(st, Number(p.id)).run();
      return json({ ok: true });
    }

    if (subPath === "settings") {
      const share = Number(p.share);
      if (!Number.isInteger(share) || share < 0 || share > 100) {
        return json({ error: "Share must be 0–100%" }, 400);
      }
      if (p.days !== undefined) {
        const vals = [Number(p.days), Number(p.players), Number(p.score)];
        if (!vals.every((n) => Number.isSafeInteger(n) && n >= 0) || vals[2] > 20) {
          return json({ error: "Invalid thresholds" }, 400);
        }
        await db.prepare("UPDATE rules SET days = ?, players = ?, score = ? WHERE id = 1").bind(...vals).run();
      }
      await db
        .prepare("UPDATE settings SET share = ?, ads = ?, uploads = ? WHERE id = 1")
        .bind(share, +!!p.ads, +!!p.uploads)
        .run();
      return json({ ok: true });
    }

    return json({ error: "Unknown endpoint" }, 404);
  } catch (e) {
    const status = e.status || 400;
    const extra = e.retryAfter ? { "Retry-After": String(e.retryAfter) } : {};
    return json({ error: e.status ? e.message : "Invalid request" }, status, extra);
  }
}
