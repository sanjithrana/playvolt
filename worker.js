// Native Cloudflare Worker entrypoint for PlayVolt (100% Free: D1 + Edge Cache + Static Assets)
// Later you can swap serveD1 -> R2 with zero URL changes (/play/* and /covers/* stay identical).
import { onRequest as middleware } from "./functions/_middleware.js";
import { onRequest as apiHandler } from "./functions/api/[[path]].js";

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function serveD1(db, key, request, ctx, cacheControl = "public, max-age=604800") {
  if (!db || !key || key.includes("..")) return null;

  // 1. Check Cloudflare Edge Cache first (0 D1 reads on cache hit!)
  const cache = caches.default;
  const cacheKey = new Request(request.url, { method: "GET" });
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  // 2. Read file metadata + base64 chunks from D1
  let meta;
  try {
    meta = await db
      .prepare("SELECT mime, size, chunks FROM d1_files WHERE key = ?")
      .bind(key)
      .first();
  } catch {
    return null;
  }
  if (!meta) return null;

  const { results } = await db
    .prepare("SELECT data FROM d1_chunks WHERE key = ? ORDER BY idx ASC")
    .bind(key)
    .all();
  if (!results || results.length !== meta.chunks) return null;

  let body;
  if (results.length === 1) {
    body = b64ToBytes(results[0].data);
  } else {
    const parts = results.map((r) => b64ToBytes(r.data));
    const total = parts.reduce((s, p) => s + p.length, 0);
    body = new Uint8Array(total);
    let offset = 0;
    for (const p of parts) {
      body.set(p, offset);
      offset += p.length;
    }
  }

  const res = new Response(body, {
    status: 200,
    headers: {
      "Content-Type": meta.mime || "application/octet-stream",
      "Content-Length": String(body.length),
      "Cache-Control": cacheControl,
    },
  });

  if (ctx?.waitUntil) ctx.waitUntil(cache.put(cacheKey, res.clone()));
  return res;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = decodeURIComponent(url.pathname);

    const next = async () => {
      // 1. Serverless API backed by D1 (env.DB)
      if (path.startsWith("/api/")) {
        const sub = path.slice(5).replace(/\/+$/, "");
        return apiHandler({
          request,
          env,
          ctx,
          params: { path: sub ? sub.split("/") : [] },
        });
      }

      // 2. Serve SPA index.html directly for /admin routes (src/main.tsx uses location.pathname === "/admin"!)
      if (["/admin", "/admin/", "/admin/store", "/admin/ads"].includes(path.toLowerCase())) {
        return env.ASSETS.fetch(new Request(new URL("/", url.origin), { method: "GET" }));
      }
      // Clean redirects for hash-routed pages
      const hashRoutes = {
        "/developer": "/#Developer",
        "/profile": "/#profile",
        "/publishers": "/#Publishers",
        "/credits": "/#credits",
        "/store": "/#store",
        "/wallet": "/#wallet",
      };
      if (hashRoutes[path.toLowerCase()]) {
        return Response.redirect(url.origin + hashRoutes[path.toLowerCase()], 302);
      }
      if (path.startsWith("/embed/")) {
        const id = path.slice(7).split("/")[0];
        const target = new URL("/embed.html", url.origin);
        if (id) target.searchParams.set("id", id);
        return Response.redirect(target.toString(), 302);
      }

      // 3. Hosted HTML5 game files from D1 (play/<code>/...) + Edge Cache
      if (path.startsWith("/play/")) {
        const key = path.slice(1);
        const d1Res = await serveD1(env.DB, key, request, ctx, "public, max-age=86400, s-maxage=604800");
        if (d1Res) return d1Res;
        return env.ASSETS.fetch(request);
      }

      // 4. Game covers from D1 (covers/<code> or covers/<code>.<ext>) + Edge Cache
      if (path.startsWith("/covers/")) {
        const rawKey = path.slice(1);
        const d1Res =
          (await serveD1(env.DB, rawKey, request, ctx, "public, max-age=604800, s-maxage=2592000")) ||
          (await serveD1(env.DB, `${rawKey}.webp`, request, ctx, "public, max-age=604800, s-maxage=2592000")) ||
          (await serveD1(env.DB, `${rawKey}.png`, request, ctx, "public, max-age=604800, s-maxage=2592000")) ||
          (await serveD1(env.DB, `${rawKey}.jpg`, request, ctx, "public, max-age=604800, s-maxage=2592000"));
        if (d1Res) return d1Res;
        return new Response("Cover not found", { status: 404 });
      }

      // 5. Frontend static assets (with D1 site-assets fallback for art*.webp / posters)
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status !== 404) return assetRes;

      if (/\.(webp|png|jpg|jpeg|svg|gif)$/i.test(path)) {
        const rel = path.replace(/^\/+/, "");
        const d1Res = await serveD1(env.DB, `site-assets/${rel}`, request, ctx, "public, max-age=604800, s-maxage=2592000");
        if (d1Res) return d1Res;
      }

      return assetRes;
    };

    return middleware({ request, env, ctx, next });
  },
};
