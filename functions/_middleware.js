// Cloudflare Pages Edge Middleware
// Applies production security headers, strict CSP separation, and graceful error handling.
export async function onRequest(context) {
  const { request, next } = context;
  const url = new URL(request.url);
  const path = url.pathname;

  // Reject abnormally huge URLs (basic DoS guard)
  if (request.url.length > 4096) {
    return new Response("Request URI too long", { status: 414 });
  }

  let response;
  try {
    response = await next();
  } catch {
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  }

  const out = new Response(response.body, response);
  const h = out.headers;

  h.set("X-Content-Type-Options", "nosniff");
  h.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");

  if (path.startsWith("/play/")) {
    h.delete("X-Frame-Options");
    h.set(
      "Content-Security-Policy",
      "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' 'self'; style-src 'unsafe-inline' 'self'; img-src data: blob: 'self'; media-src data: blob: 'self'; font-src data: 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors *",
    );
  } else if (path === "/embed.html" || path.startsWith("/embed/")) {
    h.delete("X-Frame-Options");
    h.set("Content-Security-Policy", "frame-ancestors *");
  } else {
    h.set("X-Frame-Options", "DENY");
    h.set("Referrer-Policy", "strict-origin-when-cross-origin");
    h.set("Cross-Origin-Opener-Policy", "same-origin");
  }

  return out;
}
