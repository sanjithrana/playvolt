# PlayVolt Ads Manager

Open /admin/ads as the owner. Use Test on any provider or Preview around a game. These local simulations exercise the interface without requesting paid ads. They do not validate provider accounts, generate ad income or authorize payments. The game itself still runs normally and can record gameplay.

## Live delivery

The default is off. In Settings enable ads only after testing. Each provider needs a confirmed approval and its own Enable live checkbox. Save the settings. Only full games on the configured PUBLIC_ORIGIN over HTTPS qualify. Premium players and basic builds are excluded. The lowest priority number wins for each format. If no provider qualifies, game display placements use existing sponsorships or house creatives. Network display uses the primary lower slot only. Other slots stay under direct sponsorship control. The three extra AdSense content IDs are stored for future content placements.

Connect your consent platform before launch. Before entering a game, the consent integration must set window.playVoltConsent with ads and analytics booleans from the player's current choices. Reload on changes. Without consent the network loader stays off. This hook is not a consent management platform. Use either GA4 or Tag Manager, with the appropriate tags published in your own container. Analytics loads on eligible game pages only.

AdSense needs the display slot. GAM needs the full ad unit path beginning with the network code. H5 needs separate approval. Use the same publisher ID for AdSense and H5. Do not click paid ads to test them.

## External partner bridges

The five other integrations require a provider-approved HTTPS bridge page under your control. Do not place an arbitrary ad script URL, account secret or untrusted page here. Docker reads PV_AD_ADINPLAY, PV_AD_PLAYWIRE, PV_AD_GAMEDISTRIBUTION, PV_AD_ADSTERRA and PV_AD_MONETAG. Set the URL in .env and recreate app. The page must work in an opaque sandbox with scripts and popups. If a partner requires top-level execution or prohibits this integration, leave it off pending an approved adapter.

The bridge receives network, id, game, format and placement query parameters. Map the PlayVolt game ID to the contracted provider game ID when required. Load the provider-issued tag on that page. After a display render or video close, send parent.postMessage({type:"pv-ad-result",shown:true,completed:false}, "https://YOUR-PLAYVOLT-HOST"). Use shown false for no fill. Set completed true only on the provider's verified rewarded completion callback. The host matches the frame window. Display deadline 8 seconds, video deadline 85 seconds. Do not issue money based on browser events.

## Settlement

In /admin choose Monetization. Record settled amounts separately by game and source, using a unique receipt reference for each game and source. Direct studio traffic receives 100 percent, platform traffic uses the configured studio share, and house games credit no external studio. Rates are frozen when posted. Historical receipts retain their values. Source selection is manual. Verify against provider reports before posting. Automatic provider reconciliation and payouts are not included.

## GameMonetize

Visit /admin/ads. Check this host reads /ads.txt. Submit the public domain in GameMonetize My websites and verify there. Record the exact domain and actual approval status locally. Map each PlayVolt game to its provider game ID and save. GameMonetize uses the built-in SDK adapter, no bridge URL. Optional walkthroughs load on demand for mapped games only, with player ads disabled. Enable only after site approval and testing on the actual domain. The SDK and video run inside sandboxed frames. Confirm compatibility with your provider before launch. Run node qa/gm.mjs with CHROME set to a Chromium executable to exercise mock callbacks.
