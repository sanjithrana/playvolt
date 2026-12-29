// Native Cloudflare Worker entrypoint for PlayVolt
// Serves:
//   /api/*     -> D1-backed serverless API (functions/api/[[path]].js)
//   /play/*    -> Game builds from R2 bucket (env.BUILDS), fallback to Static Assets
//   /covers/*  -> Game covers from R2 bucket (env.BUILDS), fallback to Static Assets
//   /embed/:id -> Redirects to /embed.html?id=:id
//   /*         -> Static frontend bundle from dist/ (env.ASSETS), fallback to R2 site-assets
import { onRequest as middleware } from "./functions/_middleware.js";
import { onRequest as apiHandler } from "./functions/api/[[path]].js";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".wasm": "application/wasm",
  ".glb": "model/gltf-binary",
  ".txt": "text/plain; charset=utf-8",
};

function mimeFor(key, obj) {
  if (obj?.httpMetadata?.contentType) return obj.httpMetadata.contentType;
  const dot = key.lastIndexOf(".");
  if (dot >= 0) {
    const ext = key.slice(dot).toLowerCase();
    if (MIME[ext]) return MIME[ext];
  }
  return "application/octet-stream";
}

async function serveR2(bucket, key, request, cacheControl = "public, max-age=604800") {
  if (!bucket || !key || key.includes("..")) return null;
  const obj = await bucket.get(key);
  if (!obj) return null;

  const etag = obj.httpEtag;
  if (etag && request.headers.get("If-None-Match") === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag, "Cache-Control": cacheControl } });
  }

  const headers = new Headers();
  headers.set("Content-Type", mimeFor(key, obj));
  headers.set("Cache-Control", cacheControl);
  if (etag) headers.set("ETag", etag);
  return new Response(obj.body, { status: 200, headers });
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

      // 2. Embed shortcut redirect
      if (path.startsWith("/embed/")) {
        const id = path.slice(7).split("/")[0];
        const target = new URL("/embed.html", url.origin);
        if (id) target.searchParams.set("id", id);
        return Response.redirect(target.toString(), 302);
      }

      // 3. Hosted HTML5 game files from R2 (play/<code>/...)
      if (path.startsWith("/play/")) {
        const key = path.slice(1);
        const r2Res = await serveR2(env.BUILDS, key, request, "public, max-age=86400");
        if (r2Res) return r2Res;
        return env.ASSETS.fetch(request);
      }

      // 4. Game covers from R2 (covers/<code> or covers/<code>.webp)
      if (path.startsWith("/covers/")) {
        const rawKey = path.slice(1);
        const r2Res =
          (await serveR2(env.BUILDS, rawKey, request, "public, max-age=604800")) ||
          (await serveR2(env.BUILDS, `${rawKey}.webp`, request, "public, max-age=604800")) ||
          (await serveR2(env.BUILDS, `${rawKey}.png`, request, "public, max-age=604800")) ||
          (await serveR2(env.BUILDS, `${rawKey}.jpg`, request, "public, max-age=604800"));
        if (r2Res) return r2Res;
        return new Response("Cover not found", { status: 404 });
      }

      // 5. Frontend static assets (with R2 site-assets fallback for art*.webp / posters)
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status !== 404) return assetRes;

      if (/\.(webp|png|jpg|jpeg|svg|gif)$/i.test(path)) {
        const rel = path.replace(/^\/+/, "");
        const r2Res = await serveR2(env.BUILDS, `site-assets/${rel}`, request, "public, max-age=604800");
        if (r2Res) return r2Res;
      }

      return assetRes;
    };

    return middleware({ request, env, ctx, next });
  },
};
