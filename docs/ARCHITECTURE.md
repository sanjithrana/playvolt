# PlayVolt Production System Architecture

PlayVolt supports **two production runtime modes** from the same codebase:

1. **Cloudflare Global Edge (recommended for online launch)** — Static assets & game bundles on **Cloudflare Pages CDN**, edge middleware & APIs on **Cloudflare Pages Functions**, relational data on **Cloudflare D1 (SQLite at the edge)**, and optional large uploads on **Cloudflare R2**.
2. **Self-Hosted Node + SQLite** — Single hardened process (`server.mjs`) using native `node:sqlite` (WAL mode), automatic gzip compression, security headers, rate limiting, periodic session cleanup, and graceful shutdown.

---

## High-Level Architecture

```mermaid
flowchart LR
  User["Player / Developer Browser"] --> Edge["Cloudflare Edge (DDoS, WAF, Bot Fight, TLS 1.3, Turnstile)"]
  Edge --> MW["Pages Middleware (functions/_middleware.js)"]
  MW -->|"Static & /play/* (immutable CDN cache)"| Assets["Cloudflare Pages Assets (dist/)"]
  MW -->|"/api/*"| Fn["Pages Functions (functions/api/[[path]].js)"]
  Fn --> D1["Cloudflare D1 (schema.sql + seed-d1.sql)"]
  Fn -.->|"Optional large builds & media"| R2["Cloudflare R2 (playvolt-builds)"]
```

---

## Security Layers

| Layer | Cloudflare Edge (`functions/`) | Local / Self-Hosted Node (`server.mjs`) |
| --- | --- | --- |
| **Transport & Headers** | `HSTS` (`max-age=31536000; includeSubDomains; preload`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin` | Same headers (`HSTS` enabled automatically when `PUBLIC_ORIGIN` is set) |
| **Game Sandboxing** | Strict CSP on `/play/*` (`sandbox allow-scripts`, locked `script-src`/`img-src`/`connect-src`, `base-uri 'none'`, `form-action 'none'`) | Matching per-game origin-locked CSP on `/play/*` |
| **Clickjacking** | `X-Frame-Options: DENY` on portal routes; `frame-ancestors *` only on `/embed.html` & `/embed/*` | `X-Frame-Options: DENY` on portal routes; embed routes isolated |
| **Password Hashing** | Web Crypto **PBKDF2-SHA256** (100,000 iterations) + constant-time compare | Node `crypto.scrypt` (64-byte key) + `timingSafeEqual` |
| **Sessions & Cookies** | `HttpOnly; Secure; SameSite=Strict` cookies; server-side expiry check | `HttpOnly; SameSite=Strict` (`; Secure` when `PUBLIC_ORIGIN` is set); 10-min expiry sweep |
| **CSRF Protection** | Same-origin `Origin` check on mutating `POST` requests | Exact `Origin` header match + strict `Host` allowlist + `Content-Type` check |
| **SQL Injection** | Parameterized D1 prepared statements (`.bind(...)`) everywhere | Parameterized `node:sqlite` statements everywhere |
| **Input & DoS Guards** | URI length cap (`> 4096` → `414`), body cap (`1 MB`), ZIP path sanitization | URI cap (`> 4096` → `414`), JSON cap (`16.5 MB`), ZIP size/count/path filter, request/headers timeouts (`60s`/`15s`) |
| **Upload Hygiene** | Godot builds rejected; external CDN tags stripped/localized; browser WebP cover compression | Same + `sharp` image validation & `ffprobe` video validation on Full launch |

---

## Rate Limiting

| Endpoint Scope | Limit | Enforcement | Response |
| --- | --- | --- | --- |
| General `POST /api/*` | 180 req / min / IP | D1 `rate_limits` table + in-isolate memory cache (`functions/`) / memory `Map` (`server.mjs`) | `429 Too Many Requests` + `Retry-After: 60` |
| Auth `POST /api/account` | 15 req / min / IP | Stricter bucket to mitigate brute force | `429` + `Retry-After: 60` |
| Uploads `POST /api/upload` | 12 req / min / IP | Node server (`server.mjs`) | `429` + `Retry-After: 60` |
| Reports / Ratings / Affiliates | Per-bucket caps | Enforced in `portal-ext.mjs` and `functions/api/[[path]].js` | `429` + `Retry-After: 60` |
| Edge DDoS & Bot Protection | Account-level | Cloudflare WAF Rate Limiting Rules + Bot Fight Mode + Turnstile | Managed challenge / block |

---

## Speed & Caching Strategy

| Asset / Endpoint | Cache Policy | Compression |
| --- | --- | --- |
| `/assets/*` (hashed Vite bundles) | `public, max-age=31536000, immutable` | Brotli / gzip at Cloudflare Edge |
| `/play/*` (game files & shared Phaser/Three) | Static CDN caching on Pages | Brotli / gzip at Edge |
| `/api/feed.json`, `/api/feed.rss`, `/api/credits` | `public, max-age=180, s-maxage=300, stale-while-revalidate=600` | Gzip (`node:zlib` in `server.mjs`, auto Brotli/gzip on Edge) |
| `/api/state`, `/api/health`, mutating APIs | `no-store` | Gzip for payloads >= 1 KB (`server.mjs`) |
| SQLite / D1 Queries | WAL mode, `synchronous=NORMAL`, `busy_timeout=5000`, indexed foreign keys & sort columns (`idx_games_featured`, `idx_builds_gid`, `idx_builds_status`, `idx_builds_genre`, `idx_dailyplays_day`, `idx_sessions_expires`, `idx_reports_status`, `idx_meta_collection`, `idx_meta_safe`) | — |

---

## Database Design (D1 vs Local SQLite)

- **Schema**: [schema.sql](schema.sql) defines all 20 relational tables + indexes (`users`, `sessions`, `games`, `builds`, `launch`, `game_meta`, `game_credits`, `settings`, `rules`, `dailyplays`, `votes`, `ratings`, `comments`, `wallets`, `licenses`, `affiliates`, `whitelabels`, `reports`, `metrics`, `income`, `paid`, `rate_limits`).
- **Seed Exporter**: Run `node export-d1.mjs` to regenerate [seed-d1.sql](seed-d1.sql) from your local `portal.db` (metadata only — binary game files stay in `dist/play/` on CDN or R2 so D1 stays tiny and fast).
- **Important**: After publishing a pending game (e.g., `Loopline Racing` in **Admin → Review queue**), re-run:
  ```bash
  node export-cloudflare.mjs
  node export-d1.mjs
  npm run build
  ```

---

## Deploy to Cloudflare (Pages + Functions + D1 + R2)

```bash
# 1. Authenticate once
npx wrangler login

# 2. Create D1 database and copy the returned database_id into wrangler.toml
npx wrangler d1 create playvolt-db

# 3. Apply schema and seed catalog (70 live games + 63 license credits)
npx wrangler d1 execute playvolt-db --remote --file=./schema.sql
npx wrangler d1 execute playvolt-db --remote --file=./seed-d1.sql

# 4. (Optional) Create R2 bucket for large developer uploads & media
npx wrangler r2 bucket create playvolt-builds

# 5. Set one-time owner bootstrap secret
npx wrangler pages secret put OWNER_SETUP_KEY --project-name=playvolt

# 6. Build static bundle and deploy Pages + Functions
node export-cloudflare.mjs
npm run build
npx wrangler pages deploy dist --project-name=playvolt
```

### Recommended Cloudflare Dashboard Rules (Account-Side)
1. **Security → WAF → Rate limiting rules**: Cap `POST /api/account` at 10 req / 10 sec per IP (`Block` or `Managed Challenge`).
2. **Security → Bots**: Enable **Bot Fight Mode** (free tier).
3. **Security → Turnstile**: Optional invisible challenge on `/api/account` signup & `/api/report`.
4. **Speed → Optimization**: Enable **Auto Minify / Early Hints / HTTP/3 (QUIC) / Brotli**.
5. **Monitoring**: Point an uptime check (e.g., Cloudflare Health Checks or Better Stack) at `GET /api/health`.

---

## Local vs Cloud Verification Status

| Capability | Verified Locally | Requires Your Cloudflare Account |
| --- | --- | --- |
| Static Pages bundle (`dist/`), `_headers`, `_redirects`, feeds, credits | Yes | Upload via `wrangler pages deploy` |
| `schema.sql` + `seed-d1.sql` SQL integrity | Yes (tested via `node:sqlite`) | Run `wrangler d1 execute --remote` |
| `functions/_middleware.js` & `functions/api/[[path]].js` syntax | Yes (`node --check`) | Live D1/R2 bindings via `wrangler.toml` |
| Node server hardening (gzip, health, headers, indexes, timeouts, shutdown) | Yes (`http://localhost:5174`) | Optional if self-hosting `node server/server.mjs` |
| WAF / Bot Fight Mode / Turnstile / Smart Placement / TLS cert | N/A | Configured in Cloudflare Dashboard |
