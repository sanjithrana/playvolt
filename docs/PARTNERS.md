# Partner review workflow

Run python tools/stage-gd.py, then python tools/gd-redirects.py from the project root. The latter checks HTTP status and scans the first response chunk for navigation markers. Review all non-200 entries. Never treat HTTP 200 as gameplay verification.

Use python tools/openverse.py fantasy to stage CC0 image and audio metadata. Verify the original source and suitability before use. Openverse does not supply reviews.

To approve games, prepare a trusted local JSON array of review records. Each requires a token matching Md5, numeric stars from 3.5 to 5, positive integer votes, HTTPS source, reviewed set to true, permitted set to true and rightsEvidence documenting permission. Check the exact game, written reviews and territory manually. Never accept user submissions as trusted review records.

Run node tools/publish-gd.cjs path-to-reviewed.json with Playwright Chromium installed. Publication requires an exact cover, instructions, a visible canvas and a startup navigation check. Restart the app to refresh the public view. This command adds approvals and does not revoke earlier ones. Delete revoked rows from gd_live before restarting. Do not supply private account credentials in the review file.

Monetag verification is served at /sw.js. No service worker is registered by PlayVolt. Keep ads disabled until domain verification and format review are complete.
