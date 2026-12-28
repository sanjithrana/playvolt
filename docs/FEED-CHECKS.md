# Partner catalog checks

The Docker app reads the audit from data/feed.sqlite at startup. The removed rows remain in gm_feed for recovery. The public catalog, search and player use available_feed. Recreate the app after changing audit data.

The CSV files are resumable snapshots. Archive the previous feed-checks, frame-checks, frame-review, frame-deep, walkthrough-checks, catalog-audit and removed-feed-games CSVs outside docs before a fresh scan or changing the feed. Run from the project root with Python, aiohttp, Pillow, Node and Playwright Chromium installed.

    python tools/check-feed.py
    python tools/check-videos.py
    node tools/frame-check.cjs
    node tools/frame-check.cjs --review
    node tools/frame-check.cjs --deep
    python tools/apply-feed-checks.py
    docker compose up -d --build --wait
    node qa/feed.cjs

Review failures before deploying. The first browser pass allows game-host documents and scripts. Review passes allow other game-host resources. Canvas means a canvas appeared. Bootstrap means scripts or an iframe appeared. Neither proves a playable level. The game_url column records the initial HTTP check. Unknown means no recognized markup in the first sample. The five same-host redirects resolved to game pages. Cover checks decode images. Walkthrough checks match the game token and inspect the MP4 header. No playthroughs, ad clicks or full video viewing are automated.
