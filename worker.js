// Native Cloudflare Worker entrypoint for PlayVolt
// Wraps existing Edge middleware + D1 API handler + Static Assets (dist/)
// Compatible with `npx wrangler deploy` and Cloudflare Workers GitHub Builds.
import { onRequest as middleware } from "./functions/_middleware.js";
import { onRequest as apiHandler } from "./functions/api/[[path]].js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    const next = async () => {
      if (path.startsWith("/api/")) {
        const sub = path.slice(5).replace(/\/+$/, "");
        return apiHandler({
          request,
          env,
          ctx,
          params: { path: sub ? sub.split("/") : [] },
        });
      }
      if (path.startsWith("/embed/")) {
        const id = path.slice(7).split("/")[0];
        const target = new URL("/embed.html", url.origin);
        if (id) target.searchParams.set("id", id);
        return Response.redirect(target.toString(), 302);
      }
      return env.ASSETS.fetch(request);
    };

    return middleware({ request, env, ctx, next });
  },
};
