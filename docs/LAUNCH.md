# PlayVolt entertainment preview

This release targets the Node server. The Cloudflare export and D1 schema do not implement the new services. Use a private staging environment until the launch checks below are complete.

## Run and verify

Use Node 26. Run `npm ci`, `npm run build`, `npx playwright install chromium`, then `npm test`. Alternatively set CHROME to your Chromium executable. Tests use a temporary database on port 5192. Run `npm start` and visit http://localhost:5174/#library or set PORT to a free port.

DATA_DIR defaults to the .playvolt directory under the operating system user’s home. A fresh database contains seven starter games and four sample editions. Existing game uploads, users, receipts and the owner bootstrap key are deliberately excluded from the source package. Register the owner privately via #admin using owner-key.txt in DATA_DIR. Keep this directory outside dist and public. Run `npm run backup` before an upgrade. Store encrypted backup copies separately. To rehearse a restore, stop the staging process, copy the verified backup as portal.db into a fresh isolated DATA_DIR and check the owner login, game count and order history before switching any traffic.

## Operations

- Use #creator to submit general-audience work. Use matching series title and language plus a distinct chapter label for each submission. Images are converted to WebP. The first image becomes a cropped preview. Include distribution permissions in asset descriptions. Interactive pages use a line with three hyphens between pages and links such as [Open the box](2).
- Owner review, hiding, comment removal, reports, receipt confirmation and placement controls are in Creator. Review work before publishing. Verify orders independently. The project does not collect payments. The default 30-day price is an example of INR 99, configurable with PV_MONTH_INR. Chapter and asset prices use whole rupees. The creator share is recorded in paise at the current game share setting. Membership revenue is not allocated to individual creators. Receipt references must be unique. No refunds, reconciliation, tax handling, automatic renewal or bank payouts are implemented.
- Library reads earn 5 non-transferable Pixels once per UTC day. These are internal rewards only. Private quiz rooms expire after 15 minutes. No wagering, cash conversion or explicit content.
- For AI text drafts, configure PV_AI_URL with the full HTTPS chat completions endpoint, PV_AI_MODEL and optionally PV_AI_KEY in the server environment. Only localhost or 127.0.0.1 may use HTTP. The provider receives prompts. Keep keys out of browser code. Without these settings the local outline editor works. No live model was tested.
- Nine provider names are recognized by ad-router.ts. Connect only approved host adapters through registerAdAdapter. Implement consent, eligibility, child protections, ownership, territory and format rules inside eligible. Handle cancellation signals and only return completed after provider confirmation. The router chooses one eligible provider by priority, with a two-minute in-memory cooldown. No third-party adapter ships enabled. Uploaded games cannot register adapters. Preview simulations and client callbacks are not proof of revenue. Direct sponsorship displays are managed separately. Premium suppresses platform placements, not third-party content inside games.

## Before public release

Set PUBLIC_ORIGIN to the exact HTTPS origin without a trailing slash, set a persistent DATA_DIR, and restrict the Node port to your reverse proxy. Enable TRUST_PROXY only when the proxy replaces X-Real-IP. Use one writer with this SQLite deployment. Monitor /api/health, disk capacity and logs. Load-test uploads, library browsing and concurrent players. Validate recovery, rate limits, account recovery and abuse handling. Review every game and artwork license, creator terms, privacy, age controls and payment arrangements before launch. Arrange independent security and operational review. Do not expose sample fees or order intake as a live checkout.

The release excludes external network approvals, production payment processing, streaming infrastructure, adult accounts and catalogs, blockchain, GPU trading, model training, AI image/video generation and a standalone white-label cloud deployment. The current game catalog on the development computer depends on its private database.


## Rewards Store and reporting

Open #store. Sign in as owner for Manage offers and Ad reports. Pixels buy internal passes. Eligible new quests grant separate loyalty points for merchant coupons. Neither balance is withdrawable. No points are issued for advertising clicks.

Set CUELINKS_API_KEY on the server only. Import manually or set PV_COUPON_SYNC_HOURS from 1 to 168 for recurring imports after each interval. Each run checks up to ten pages and adds new offers as drafts. Check program permission for incentivized traffic, tracking URL, code, inventory and expiry before approval. Pause withdrawn offers manually. Admitad and direct deals require manual entry. Use only confirmed commission references. No gift card fulfillment or automatic payment settlement is connected.

Client events include house promotions and are estimates. Reconcile against provider statements before recording actual revenue. The calculator uses editable examples. Configure approved provider accounts and consent handling before enabling external advertising.

## Catalog deployment

The curated SQLite snapshot contains the selected games, their license notices, the hosted catalog, and the media itself. For a fresh installation only, copy PlayVolt-curated.sqlite to an empty persistent DATA_DIR as portal.db before running the server. Never overwrite an existing installation. Keep all databases outside public and dist. Use the matching application files and public assets. Previous directory-only snapshots are obsolete.

The server reads pages, comic images and byte ranges of audio from SQLite. Owner visibility controls require local media and redistribution approval. Archived games have no live version and their build codes are blocked. Imported records require a separate review. No scheduled content imports run.

The English book selection uses older original works for US and India review. No territory enforcement is configured. Confirm each edition, recording, trademark and asset for your launch territories before enabling public access. LibriVox recordings retain spoken credits. Pepper & Carrot by David Revoy and contributors, original English pages under https://creativecommons.org/licenses/by/4.0/ from https://www.peppercarrot.com/. Trivia questions and answers from https://opentdb.com/api_config.php are distributed under https://creativecommons.org/licenses/by-sa/4.0/ with decoded text and shuffled options.
