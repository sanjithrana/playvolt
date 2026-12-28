# PlayVolt service

Use Docker Compose with Linux containers. Place PlayVolt-curated.sqlite beside compose.yaml. The source ZIP deliberately excludes this large database, secrets and user data. Supply at least 5 GB of working space plus room for uploads, image layers and backups.

The local web service runs Caddy on loopback port 5183 and proxies to the private app service. The optional HTTPS gateway connects directly to app. The maintenance backup job runs on demand. Keep data/media.sqlite beside the source under data/ for the read-only media import.

## Local startup

Run these commands from the extracted folder.

    docker compose up -d --build --wait
    docker compose ps
    docker compose logs --tail 50 app

Open http://localhost:5183/#library/catalog/comics or http://localhost:5183/api/health. Claim the owner account at /admin before opening public access. On a trusted terminal only, read the one-time setup key with the command below. Never paste it into a public message.

    docker compose exec app cat /data/owner-key.txt

The app runs as the node user with Sharp, FFprobe, compiled Vite assets and Node SQLite. A named volume holds accounts, media, wallets, uploads, settings and the database. The seed is copied on first boot only. The Docker copy starts with the curated catalog and no previous accounts. To migrate a private installation, use a verified backup from node ops/backup.mjs as PV_SEED on a NEW empty volume. The original private installation must stop taking writes during migration. Never share that backup. Never mount a live SQLite file into multiple services. Keep one app replica.

## HTTPS deployment

Use a dedicated server. Configure DNS and ports 80 and 443. Copy .env.example to .env and set PV_DOMAIN to the public hostname without scheme or path. Keep credentials out of Git. Run the following for the public gateway.

    docker compose -f compose.yaml -f compose.https.yaml up -d --build --wait

Caddy handles HTTPS and overwrites the client IP header. The app listener on the host remains loopback-only. After enabling PUBLIC_ORIGIN the public hostname is required. Verify certificates, login, reading and playback from the intended network. Use the same two compose files for future public updates. External AI and coupon integrations are optional. Provide authorized credentials only when ready. Ad networks and payment settlements require separate activation.

## Backup and recovery

Create a private backups folder writable by UID 1000. Schedule this command daily in the host scheduler. Copy completed snapshots to encrypted off-host storage and set a retention policy. Allow room for one full database per backup.

    docker compose run --rm --no-deps backup

For recovery, use a separate deployment directory, copy the chosen snapshot as PlayVolt-curated.sqlite and run docker compose -p playvolt-recovery up -d --build --wait after stopping the original app to free port 5183. Verify health and account data before switching traffic. Keep the original volume. Never use down -v to update. Regular docker compose stop preserves data.

Review catalog rights for your target countries, moderation, privacy, monitoring, backup restore and resource limits before launch. Approval of outside integrations and public DNS are separate from this local setup.
