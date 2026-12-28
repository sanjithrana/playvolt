# Deploying PlayVolt to Cloudflare Pages

Your production-ready build is in **`dist/`** (already verified within Cloudflare Pages limits: **70 live games**, **543 game files**, **~39 MB** game assets, largest single file **4.34 MB** < 25 MB limit).

## Option 1 — Deploy via Wrangler CLI (Fastest)
```powershell
npm install -g wrangler
wrangler login
npx wrangler pages deploy dist --project-name=playvolt
```

## Option 2 — Deploy via Cloudflare Dashboard (No CLI)
1. Go to **Cloudflare Dashboard → Workers & Pages → Create → Pages → Upload assets**.
2. Name your project (e.g., `playvolt`).
3. Drag and drop the **`dist/`** folder from `d:\games\dist`.
4. Click **Deploy site**.

## Option 3 — Connect to GitHub (Auto-Deploy)
- **Framework preset**: `Vite`
- **Build command**: `npm run build`
- **Build output directory**: `dist`
- *(Run `node export-cloudflare.mjs` whenever you add/remove games in SQLite before pushing.)*

## What Works on Static Cloudflare Pages
- All **70 live games** (7 PlayVolt Originals + 55 curated MIT classics + 8 open-source GitHub WebGL/HTML5 hits) served globally from Cloudflare's edge CDN under `/play/<code>/`
- CrazyGames-style **Top picks bento grid**, **horizontal carousels**, **2-column player page**, **blurred progress splash**, **ad/sponsor placement boxes**, **Vignette Ad SDK v2.1 simulator**
- **7 locales** (`en`, `es`, `fr`, `de`, `hi`, `pt`, `it`) including `?locale=` detection
- **Search, collections, safety filters, favorites, recently played, star ratings** (saved in player's browser `localStorage`)
- **Publisher embeds (`/embed.html?id=8`)**, **JSON Feed (`/feed.json`)**, **RSS 2.0 Feed (`/feed.rss`)**, **Open-Source Credits (`/credits.json`, `/#credits`)**
- Production **`_headers`** (CSP sandboxing on `/play/*`, `frame-ancestors *` on `/embed.html`, immutable asset caching), **`sitemap.xml`**, **`robots.txt`**, and **PWA manifest**

## Features Requiring a Backend (Optional Upgrade)
Static Cloudflare Pages automatically runs in zero-error **static mode**. To enable **multi-user accounts, live developer uploads, shared comments/votes, affiliate tracking, admin moderation, and live revenue ledgers** online, either:
- Host `node server/server.mjs` on a Node.js VPS / Render / Railway / Fly.io with persistent disk for SQLite (`DATA_DIR`, `PUBLIC_ORIGIN`, `TRUST_PROXY=1`), **or**
- Port the `/api/*` routes in `server.mjs` / `portal-ext.mjs` to **Cloudflare Workers + D1 (SQLite) + R2 (game assets)**.

## Adding Real Ads Later
On your live public HTTPS domain (once approved by **Google AdSense / H5 Games Ads**, **Playgama Ad**, **Playwire**, or **Venatus**), replace the promo markup in `AdPlacement` / `triggerAdBreak` inside `main.tsx` with your official ad network tags and add your `ads.txt` file inside `public/ads.txt`.

## Re-exporting After Game Changes
```powershell
node export-cloudflare.mjs
npm run build
```
