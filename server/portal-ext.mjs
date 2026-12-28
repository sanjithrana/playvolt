const ALLOWED_ORIENTATIONS = ["Landscape", "Portrait", "Both"];
const ALLOWED_COLLECTIONS = [
  "",
  "Top performer",
  "Best new",
  "Hidden gem",
  "Cannot stop playing",
  "Exclusive",
  "Staff pick",
];
const ALLOWED_AGES = ["Everyone", "7+", "12+"];
const DEFAULT_LANGS = "en,es,fr,de,hi,pt,it";

export function xmlEsc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function cleanTags(v) {
  return String(v || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12)
    .join(",");
}

export function setupPortalExt({
  db,
  one,
  all,
  run,
  check,
  field,
  key,
  limit,
  view,
}) {
  db.exec(`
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
CREATE TABLE IF NOT EXISTS affiliates(
  sid TEXT PRIMARY KEY,
  uid INTEGER,
  site_name TEXT,
  domain TEXT,
  traffic TEXT DEFAULT 'Under 50k/mo',
  views INTEGER DEFAULT 0,
  clicks INTEGER DEFAULT 0,
  plays INTEGER DEFAULT 0,
  created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS whitelabels(
  slug TEXT PRIMARY KEY,
  uid INTEGER,
  name TEXT,
  tagline TEXT DEFAULT '',
  accent TEXT DEFAULT '#48eed1',
  locale TEXT DEFAULT 'en',
  child_only INTEGER DEFAULT 0,
  no_blood INTEGER DEFAULT 0,
  show_ads INTEGER DEFAULT 1,
  categories TEXT DEFAULT '',
  sid TEXT DEFAULT '',
  created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS reports(
  id INTEGER PRIMARY KEY,
  gid INTEGER,
  uid INTEGER,
  reason TEXT,
  details TEXT,
  status TEXT DEFAULT 'Open',
  created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS ratings(
  gid INTEGER,
  visitor TEXT,
  stars INTEGER,
  PRIMARY KEY(gid, visitor)
);
CREATE TABLE IF NOT EXISTS game_credits(
  gid INTEGER PRIMARY KEY,
  source TEXT DEFAULT 'PlayVolt Originals',
  author TEXT DEFAULT 'PlayVolt',
  license TEXT DEFAULT 'Proprietary',
  repo_url TEXT DEFAULT '',
  copyright_notice TEXT DEFAULT '',
  notes TEXT DEFAULT ''
);
`);

  // Seed rich metadata for built-in originals if missing
  const seedMap = {
    native0: [
      "Landscape",
      1280,
      720,
      DEFAULT_LANGS,
      1,
      1,
      1,
      0,
      0,
      "Top performer",
      "7+",
      "Arcade,Shooter,Space,Survival",
    ],
    native1: [
      "Both",
      900,
      900,
      DEFAULT_LANGS,
      1,
      1,
      1,
      0,
      0,
      "Cannot stop playing",
      "Everyone",
      "Logic,Educational,Board,Quiz",
    ],
    native2: [
      "Landscape",
      1280,
      720,
      DEFAULT_LANGS,
      1,
      1,
      1,
      0,
      0,
      "Best new",
      "Everyone",
      "Driving,Arcade,Timing,Sports",
    ],
    "native-9": [
      "Portrait",
      540,
      960,
      DEFAULT_LANGS,
      1,
      1,
      0,
      0,
      0,
      "Hidden gem",
      "Everyone",
      "Sorting,Color,Casual,Match 3",
    ],
    "native-12": [
      "Both",
      800,
      800,
      DEFAULT_LANGS,
      1,
      1,
      0,
      0,
      0,
      "Top performer",
      "Everyone",
      "Match 3,Merge,Bubble Shooter,Girls,Casual",
    ],
    "native-11": [
      "Landscape",
      1280,
      720,
      DEFAULT_LANGS,
      1,
      1,
      1,
      0,
      0,
      "Cannot stop playing",
      "7+",
      "Strategy,Time Management,Survival",
    ],
    "native-13": [
      "Landscape",
      1280,
      720,
      DEFAULT_LANGS,
      1,
      1,
      0,
      0,
      0,
      "Best new",
      "Everyone",
      "Jump & Run,Escape,Casual,Board",
    ],
  };

  for (const [code, vals] of Object.entries(seedMap)) {
    const row = one("select gid from builds where code=?", code);
    if (row && !one("select 1 from game_meta where gid=?", row.gid)) {
      run(
        `insert into game_meta(gid,orientation,width,height,languages,child_friendly,no_blood,exclusive,has_iap,multiplayer,collection,age_rating,extra_tags)
         values(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        row.gid,
        ...vals,
      );
    }
  }

  function defaultMeta() {
    return {
      orientation: "Landscape",
      width: 1280,
      height: 720,
      languages: DEFAULT_LANGS,
      child_friendly: 1,
      no_blood: 1,
      exclusive: 0,
      has_iap: 0,
      multiplayer: 0,
      collection: "",
      age_rating: "Everyone",
      extra_tags: "",
    };
  }

  function getMetaMap() {
    return new Map(all("select * from game_meta").map((r) => [r.gid, r]));
  }

  function getRatingMap() {
    return new Map(
      all(
        "select gid, avg(stars) avgStars, count(*) ratingCount from ratings group by gid",
      ).map((r) => [r.gid, r]),
    );
  }

  function getCreditsMap() {
    return new Map(all("select * from game_credits").map((r) => [r.gid, r]));
  }

  function computeRkScore(g, meta, avgStars) {
    const voteScore = ((g.up || 0) + 1) / ((g.up || 0) + (g.down || 0) + 2);
    const starPart = avgStars ? avgStars / 5 : voteScore;
    const playPart = Math.min(1, Math.log10((g.plays || 0) + 1) / 3);
    const weekPart = Math.min(1, (g.weekly || 0) / 20);
    const bonus =
      (g.featured ? 0.14 : 0) +
      (meta.exclusive ? 0.08 : 0) +
      (meta.collection === "Top performer" ? 0.07 : 0);
    return Math.min(
      100,
      Math.round((starPart * 45 + playPart * 25 + weekPart * 15 + bonus * 100) * 10) /
        10,
    );
  }

  function enrichGames(games) {
    const metaMap = getMetaMap();
    const ratingMap = getRatingMap();
    const creditsMap = getCreditsMap();
    return games.map((g) => {
      const m = { ...defaultMeta(), ...(metaMap.get(g.id) || {}) };
      const r = ratingMap.get(g.id);
      const c = creditsMap.get(g.id);
      const avgStars = r ? Math.round(r.avgStars * 10) / 10 : 0;
      const ratingCount = r ? r.ratingCount : 0;
      return {
        ...g,
        orientation: m.orientation,
        width: m.width,
        height: m.height,
        languages: m.languages,
        childFriendly: !!m.child_friendly,
        noBlood: !!m.no_blood,
        exclusive: !!m.exclusive,
        hasIap: !!m.has_iap,
        multiplayer: !!m.multiplayer,
        collection: m.collection || "",
        ageRating: m.age_rating || "Everyone",
        extraTags: m.extra_tags || "",
        avgStars,
        ratingCount,
        rkScore: computeRkScore(g, m, avgStars),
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
  }

  function saveMeta(gid, p) {
    const cur = { ...defaultMeta(), ...(one("select * from game_meta where gid=?", gid) || {}) };
    const orientation = ALLOWED_ORIENTATIONS.includes(p.orientation)
      ? p.orientation
      : cur.orientation;
    const width =
      Number.isInteger(Number(p.width)) && Number(p.width) >= 200 && Number(p.width) <= 3840
        ? Number(p.width)
        : orientation === "Portrait"
          ? 540
          : orientation === "Both"
            ? 800
            : 1280;
    const height =
      Number.isInteger(Number(p.height)) && Number(p.height) >= 200 && Number(p.height) <= 3840
        ? Number(p.height)
        : orientation === "Portrait"
          ? 960
          : orientation === "Both"
            ? 800
            : 720;
    const langs = String(p.languages ?? cur.languages)
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter((s) => /^[a-z]{2}(-[a-z]{2})?$/.test(s))
      .slice(0, 12)
      .join(",");
    const collection = ALLOWED_COLLECTIONS.includes(p.collection)
      ? p.collection
      : cur.collection;
    const ageRating = ALLOWED_AGES.includes(p.ageRating ?? p.age_rating)
      ? (p.ageRating ?? p.age_rating)
      : cur.age_rating;
    const extraTags =
      p.extraTags !== undefined || p.extra_tags !== undefined
        ? cleanTags(p.extraTags ?? p.extra_tags)
        : cur.extra_tags;
    run(
      `insert into game_meta(gid,orientation,width,height,languages,child_friendly,no_blood,exclusive,has_iap,multiplayer,collection,age_rating,extra_tags)
       values(?,?,?,?,?,?,?,?,?,?,?,?,?)
       on conflict(gid) do update set
         orientation=excluded.orientation,
         width=excluded.width,
         height=excluded.height,
         languages=excluded.languages,
         child_friendly=excluded.child_friendly,
         no_blood=excluded.no_blood,
         exclusive=excluded.exclusive,
         has_iap=excluded.has_iap,
         multiplayer=excluded.multiplayer,
         collection=excluded.collection,
         age_rating=excluded.age_rating,
         extra_tags=excluded.extra_tags`,
      gid,
      orientation,
      width,
      height,
      langs || "en",
      p.childFriendly !== undefined ? +!!p.childFriendly : p.child_friendly !== undefined ? +!!p.child_friendly : cur.child_friendly,
      p.noBlood !== undefined ? +!!p.noBlood : p.no_blood !== undefined ? +!!p.no_blood : cur.no_blood,
      p.exclusive !== undefined ? +!!p.exclusive : cur.exclusive,
      p.hasIap !== undefined ? +!!p.hasIap : p.has_iap !== undefined ? +!!p.has_iap : cur.has_iap,
      p.multiplayer !== undefined ? +!!p.multiplayer : cur.multiplayer,
      collection,
      ageRating,
      extraTags,
    );
  }

  function liveGames() {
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
    const base = all(
      view + " where b.id=g.live order by g.featured desc,b.id desc",
    ).map((g) => ({
      ...g,
      up: totals.get(g.id)?.up || 0,
      down: totals.get(g.id)?.down || 0,
      weekly: weekly.get(g.id) || 0,
    }));
    return enrichGames(base);
  }

  function filterFeed(games, urlParams) {
    let rows = [...games];
    const cat = (urlParams.get("category") || "").trim().toLowerCase();
    const tag = (urlParams.get("tag") || "").trim().toLowerCase();
    const col = (urlParams.get("collection") || "").trim().toLowerCase();
    const ori = (urlParams.get("orientation") || "").trim().toLowerCase();
    const lang = (urlParams.get("lang") || "").trim().toLowerCase();
    const search = (urlParams.get("q") || "").trim().toLowerCase();
    const child = urlParams.get("child_friendly") === "1";
    const noBlood = urlParams.get("no_blood") === "1";
    const excl = urlParams.get("exclusive") === "1";
    const mobile = urlParams.get("mobile") === "1";
    const mp = urlParams.get("multiplayer") === "1";
    const noIap = urlParams.get("no_iap") === "1";
    if (cat)
      rows = rows.filter(
        (g) =>
          g.genre.toLowerCase() === cat ||
          (g.extraTags || "").toLowerCase().includes(cat),
      );
    if (tag)
      rows = rows.filter((g) =>
        [g.genre, g.extraTags || "", g.title, g.details]
          .join(" ")
          .toLowerCase()
          .includes(tag),
      );
    if (col)
      rows = rows.filter((g) => (g.collection || "").toLowerCase() === col);
    if (ori)
      rows = rows.filter(
        (g) =>
          g.orientation.toLowerCase() === ori ||
          g.orientation.toLowerCase() === "both",
      );
    if (lang)
      rows = rows.filter((g) =>
        (g.languages || "en")
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .includes(lang),
      );
    if (search)
      rows = rows.filter((g) =>
        [g.title, g.details, g.genre, g.studio, g.extraTags]
          .join(" ")
          .toLowerCase()
          .includes(search),
      );
    if (child) rows = rows.filter((g) => g.childFriendly);
    if (noBlood) rows = rows.filter((g) => g.noBlood);
    if (excl) rows = rows.filter((g) => g.exclusive);
    if (mobile)
      rows = rows.filter(
        (g) =>
          g.code.startsWith("native") ||
          /mobile|phone|tablet|touch/i.test(g.devices || ""),
      );
    if (mp) rows = rows.filter((g) => g.multiplayer);
    if (noIap) rows = rows.filter((g) => !g.hasIap);

    const sort = (urlParams.get("sort") || "rkscore").toLowerCase();
    if (sort === "popular") rows.sort((a, b) => b.plays - a.plays);
    else if (sort === "newest") rows.sort((a, b) => b.version - a.version);
    else if (sort === "rating")
      rows.sort(
        (a, b) =>
          b.avgStars - a.avgStars ||
          b.up - b.down - (a.up - a.down),
      );
    else if (sort === "title")
      rows.sort((a, b) => a.title.localeCompare(b.title));
    else rows.sort((a, b) => b.rkScore - a.rkScore || b.plays - a.plays);

    const limitN = Math.min(100, Math.max(1, Number(urlParams.get("limit")) || 50));
    const pageN = Math.max(1, Number(urlParams.get("page")) || 1);
    const total = rows.length;
    const paged = rows.slice((pageN - 1) * limitN, pageN * limitN);
    return { total, page: pageN, limit: limitN, rows: paged };
  }

  function trackSid(sid, col = "views") {
    if (!sid || !/^[a-zA-Z0-9_-]{3,32}$/.test(sid)) return;
    if (!["views", "clicks", "plays"].includes(col)) return;
    run(`update affiliates set ${col}=${col}+1 where sid=?`, sid);
  }

  function buildFeedItem(g, origin, sid) {
    const coverAbs = g.cover.startsWith("http") ? g.cover : origin + g.cover;
    const thumbAbs = /^\/(art|cover)\d+\.webp$/.test(g.cover)
      ? origin + "/thumb-" + g.cover.slice(1)
      : coverAbs;
    const sidQ = sid ? `?sid=${encodeURIComponent(sid)}` : "";
    const embedUrl = `${origin}/embed/${g.id}${sidQ}`;
    const gameUrl = `${origin}/${sidQ}#game/${g.id}`;
    return {
      id: g.id,
      gid: "pv-" + g.id,
      title: g.title,
      description: g.details,
      category: g.genre,
      tags: [
        g.genre,
        ...(g.extraTags || "").split(",").map((s) => s.trim()).filter(Boolean),
      ].filter((v, i, a) => a.indexOf(v) === i),
      studio: g.studio,
      orientation: g.orientation,
      width: g.width,
      height: g.height,
      devices: g.devices || "Desktop, tablet and phone",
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
      weeklyPlays: g.weekly,
      likes: g.up,
      dislikes: g.down,
      rating: g.avgStars,
      ratingCount: g.ratingCount,
      thumbnailUrl: coverAbs,
      thumbnailUrl100: thumbAbs,
      gameUrl,
      embedUrl,
      embedCode: `<iframe src="${embedUrl}" width="${g.width}" height="${g.height}" frameborder="0" allowfullscreen allow="autoplay; fullscreen; gamepad"></iframe>`,
      controls: g.controls || "",
      stage: g.stage,
      createdAt: g.created,
    };
  }

  function renderEmbedPage(g, origin, sid, lang) {
    const isNative = g.code.startsWith("native");
    const safeLang = /^[a-z]{2}$/.test(lang || "") ? lang : "en";
    const iframeSrc = isNative
      ? `${origin}/#embed/${g.id}${sid ? `?sid=${encodeURIComponent(sid)}&locale=${safeLang}` : `?locale=${safeLang}`}`
      : `${origin}/play/${g.code}/index.html`;
    return `<!doctype html>
<html lang="${safeLang}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${xmlEsc(g.title)} — PlayVolt</title>
<style>
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;width:100%;height:100%;background:#0a0b14;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;color:#fff}
  iframe{width:100%;height:100%;border:0;display:block}
  .badge{position:fixed;right:10px;bottom:10px;background:#101322cc;color:#e7ecff;border:1px solid #ffffff24;padding:6px 10px;border-radius:999px;font-size:12px;text-decoration:none;backdrop-filter:blur(6px);z-index:10;opacity:.82}
  .badge:hover{opacity:1;border-color:#48eed1}
</style>
</head>
<body>
<iframe id="pvFrame" title="${xmlEsc(g.title)}" src="${iframeSrc}" sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms" allowfullscreen allow="autoplay; fullscreen; gamepad"></iframe>
<a class="badge" href="${origin}/#game/${g.id}${sid ? `?sid=${encodeURIComponent(sid)}` : ""}" target="_blank" rel="noopener noreferrer">Play on PlayVolt ↗</a>
<script>
(function(){
  var sid=${JSON.stringify(sid || "")};
  var gid=${JSON.stringify(g.id)};
  var lang=${JSON.stringify(safeLang)};
  var isNative=${JSON.stringify(isNative)};
  var frame=document.getElementById("pvFrame");
  if(!isNative){
    var bridge=new MessageChannel();
    bridge.port1.onmessage=function(ev){
      var data=ev.data||{},reply=ev.ports&&ev.ports[0];
      if(!reply)return;
      try{
        var prefix="pv-embed-"+gid;
        var res=null;
        if(data.type==="preview")res=false;
        else if(data.type==="lang")res=lang;
        else if(data.type==="load")res=JSON.parse(localStorage.getItem(prefix)||"null");
        else if(data.type==="save"){localStorage.setItem(prefix,JSON.stringify(data.value));res=true;}
        else if(data.type==="best"){var cur=Number(localStorage.getItem(prefix+"score")||0);res=Math.max(cur,Number(data.value)||0);localStorage.setItem(prefix+"score",String(res));}
        else if(data.type==="ad"){res={shown:true,rewarded:data.value==="rewarded",type:data.value||"midroll"};}
        else res=true;
        reply.postMessage({result:res});
      }catch(e){reply.postMessage({error:"Storage unavailable"});}
      finally{reply.close();}
    };
    frame.addEventListener("load",function(){
      try{frame.contentWindow.postMessage("PlayVolt:connect","*",[bridge.port2]);}catch(e){}
    });
  }
  if(sid){
    try{fetch(${JSON.stringify(origin + "/api/affiliate/track")},{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sid:sid,event:"play",id:gid})}).catch(function(){});}catch(e){}
  }
})();
</script>
</body>
</html>`;
  }

  return {
    enrichGames,
    saveMeta,
    liveGames,
    trackSid,
    stateExtras(me, admin) {
      return {
        affiliates: me
          ? all(
              "select a.*,u.studio from affiliates a join users u on u.id=a.uid " +
                (admin ? "" : "where a.uid=? ") +
                "order by a.created desc",
              ...(admin ? [] : [me.id]),
            )
          : [],
        whitelabels: me
          ? all(
              "select * from whitelabels " +
                (admin ? "" : "where uid=? ") +
                "order by created desc",
              ...(admin ? [] : [me.id]),
            )
          : [],
        reports: admin
          ? all(
              "select r.*,b.title,u.studio from reports r left join games g on g.id=r.gid left join builds b on b.id=g.live left join users u on u.id=r.uid order by r.id desc limit 100",
            )
          : [],
      };
    },
    handleGet(path, url, origin, res, send) {
      if (path === "/api/credits") {
        const rows = all(
          `select c.*, b.title, b.genre, g.id
           from game_credits c
           join games g on g.id=c.gid
           join builds b on b.id=g.live
           order by c.source, b.title`,
        );
        send({ items: rows });
        return true;
      }
      if (path === "/api/feed.json") {
        const sid = (url.searchParams.get("sid") || "").trim();
        if (sid) trackSid(sid, "views");
        const { total, page, limit: limitN, rows } = filterFeed(
          liveGames(),
          url.searchParams,
        );
        res.setHeader("Access-Control-Allow-Origin", "*");
        send({
          provider: "PlayVolt",
          version: "2.0",
          publisherId: sid || null,
          total,
          page,
          limit: limitN,
          items: rows.map((g) => buildFeedItem(g, origin, sid)),
        });
        return true;
      }
      if (path === "/api/feed.rss") {
        const sid = (url.searchParams.get("sid") || "").trim();
        if (sid) trackSid(sid, "views");
        const { rows } = filterFeed(liveGames(), url.searchParams);
        const xmlItems = rows
          .map((g) => {
            const it = buildFeedItem(g, origin, sid);
            return `<item>
<title>${xmlEsc(it.title)}</title>
<link>${xmlEsc(it.gameUrl)}</link>
<guid isPermaLink="false">${xmlEsc(it.gid)}</guid>
<description>${xmlEsc(it.description)}</description>
<category>${xmlEsc(it.category)}</category>
<pubDate>${new Date(it.createdAt.replace(" ", "T") + "Z").toUTCString()}</pubDate>
<enclosure url="${xmlEsc(it.thumbnailUrl)}" type="image/webp" length="0" />
</item>`;
          })
          .join("\n");
        res.setHeader("Access-Control-Allow-Origin", "*");
        send(
          `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>PlayVolt HTML5 Games Catalog</title>
<link>${xmlEsc(origin)}</link>
<description>Free cross-platform HTML5 browser games from PlayVolt</description>
${xmlItems}
</channel></rss>`,
          "application/rss+xml; charset=utf-8",
        );
        return true;
      }
      if (path === "/api/oembed") {
        const target = url.searchParams.get("url") || "";
        const m = target.match(/#(?:game|embed)\/(\d+)|\/embed\/(\d+)/);
        const gid = Number(m?.[1] || m?.[2]);
        const g = liveGames().find((x) => x.id === gid);
        check(g, "Game not found", 404);
        const sid = (url.searchParams.get("sid") || "").trim();
        const it = buildFeedItem(g, origin, sid);
        res.setHeader("Access-Control-Allow-Origin", "*");
        send({
          version: "1.0",
          type: "rich",
          provider_name: "PlayVolt",
          provider_url: origin,
          title: it.title,
          author_name: it.studio,
          width: it.width,
          height: it.height,
          thumbnail_url: it.thumbnailUrl,
          html: it.embedCode,
        });
        return true;
      }
      if (path.startsWith("/api/portal/")) {
        const slug = path.slice("/api/portal/".length).toLowerCase();
        const portal = one("select * from whitelabels where slug=?", slug);
        check(portal, "Portal not found", 404);
        let rows = liveGames();
        if (portal.child_only) rows = rows.filter((g) => g.childFriendly);
        if (portal.no_blood) rows = rows.filter((g) => g.noBlood);
        if (portal.categories) {
          const cats = portal.categories
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
          if (cats.length)
            rows = rows.filter((g) => cats.includes(g.genre.toLowerCase()));
        }
        if (portal.sid) trackSid(portal.sid, "views");
        send({ portal, games: rows });
        return true;
      }
      if (path.startsWith("/embed/")) {
        const gid = Number(path.slice("/embed/".length));
        const g = liveGames().find((x) => x.id === gid);
        check(g, "Game not found", 404);
        const sid = (url.searchParams.get("sid") || "").trim();
        const lang = (url.searchParams.get("lang") || url.searchParams.get("locale") || "en").trim();
        res.removeHeader("X-Frame-Options");
        res.setHeader(
          "Content-Security-Policy",
          "frame-ancestors *",
        );
        send(renderEmbedPage(g, origin, sid, lang), "text/html; charset=utf-8");
        return true;
      }
      return false;
    },
    handlePost(path, p, me, admin, ip) {
      if (path === "/api/affiliate/track") {
        limit(ip + "aff", 120);
        const sid = String(p.sid || "").trim();
        const ev = p.event === "click" ? "clicks" : p.event === "play" ? "plays" : "views";
        trackSid(sid, ev);
        return { ok: true };
      }
      if (path === "/api/rate") {
        limit(ip + "rate", 40);
        const gid = Number(p.id);
        const stars = Number(p.stars);
        const visitor = field(p.visitor, 80);
        check(
          Number.isSafeInteger(gid) &&
            Number.isInteger(stars) &&
            stars >= 1 &&
            stars <= 5 &&
            one("select id from games where id=? and live is not null", gid),
          "Invalid rating",
          400,
        );
        run(
          "insert into ratings values(?,?,?) on conflict(gid,visitor) do update set stars=excluded.stars",
          gid,
          visitor,
          stars,
        );
        const r = one(
          "select avg(stars) avgStars, count(*) ratingCount from ratings where gid=?",
          gid,
        );
        return {
          ok: true,
          avgStars: Math.round((r?.avgStars || 0) * 10) / 10,
          ratingCount: r?.ratingCount || 0,
        };
      }
      if (path === "/api/report") {
        limit(ip + "rep", 10);
        const gid = Number(p.id);
        check(one("select id from games where id=?", gid), "Unknown game", 404);
        run(
          "insert into reports(gid,uid,reason,details) values(?,?,?,?)",
          gid,
          me?.id || null,
          field(p.reason, 60),
          field(p.details, 500),
        );
        return { ok: true };
      }
      if (path === "/api/report/resolve") {
        check(admin, "Owner access required");
        const st = ["Open", "Resolved", "Dismissed"].includes(p.status)
          ? p.status
          : "Resolved";
        run("update reports set status=? where id=?", st, Number(p.id));
        return { ok: true };
      }
      if (path === "/api/affiliate") {
        check(me, "Sign in first", 401);
        const siteName = field(p.siteName, 80);
        const domain = field(p.domain, 150);
        const traffic = field(p.traffic || "Under 50k/mo", 40);
        const sid =
          p.sid && /^[a-zA-Z0-9_-]{4,24}$/.test(p.sid)
            ? p.sid
            : "pv_" + key().slice(0, 8);
        const existing = one("select uid from affiliates where sid=?", sid);
        if (existing) check(existing.uid === me.id || admin, "Publisher ID already in use");
        run(
          `insert into affiliates(sid,uid,site_name,domain,traffic) values(?,?,?,?,?)
           on conflict(sid) do update set site_name=excluded.site_name,domain=excluded.domain,traffic=excluded.traffic`,
          sid,
          me.id,
          siteName,
          domain,
          traffic,
        );
        return { ok: true, sid };
      }
      if (path === "/api/whitelabel") {
        check(me, "Sign in first", 401);
        if (p.delete && p.slug) {
          const cur = one("select uid from whitelabels where slug=?", p.slug);
          check(cur && (cur.uid === me.id || admin));
          run("delete from whitelabels where slug=?", p.slug);
          return { ok: true };
        }
        const slug = field(p.slug, 32)
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, "-")
          .replace(/-+/g, "-")
          .replace(/^-|-$/g, "");
        check(slug.length >= 3, "Portal slug must be at least 3 characters", 400);
        const existing = one("select uid from whitelabels where slug=?", slug);
        if (existing) check(existing.uid === me.id || admin, "Slug already taken");
        const accent = /^#[0-9a-fA-F]{6}$/.test(p.accent || "")
          ? p.accent
          : "#48eed1";
        const locale = ["en", "es", "fr", "de", "hi", "pt", "it"].includes(p.locale)
          ? p.locale
          : "en";
        const cats = cleanTags(p.categories || "");
        const sid = /^[a-zA-Z0-9_-]{3,32}$/.test(p.sid || "") ? p.sid : "";
        run(
          `insert into whitelabels(slug,uid,name,tagline,accent,locale,child_only,no_blood,show_ads,categories,sid)
           values(?,?,?,?,?,?,?,?,?,?,?)
           on conflict(slug) do update set
             name=excluded.name,
             tagline=excluded.tagline,
             accent=excluded.accent,
             locale=excluded.locale,
             child_only=excluded.child_only,
             no_blood=excluded.no_blood,
             show_ads=excluded.show_ads,
             categories=excluded.categories,
             sid=excluded.sid`,
          slug,
          me.id,
          field(p.name, 60),
          String(p.tagline || "").trim().slice(0, 140),
          accent,
          locale,
          +!!p.childOnly,
          +!!p.noBlood,
          p.showAds === undefined ? 1 : +!!p.showAds,
          cats,
          sid,
        );
        return { ok: true, slug };
      }
      if (path === "/api/meta") {
        check(admin, "Owner access required");
        const gid = Number(p.id);
        check(one("select id from games where id=?", gid), "Unknown game", 404);
        saveMeta(gid, p);
        return { ok: true };
      }
      return null;
    },
  };
}
