# Recipe from a video (Round 3.8)

Someone pastes a YouTube, Instagram or TikTok link in the phone app and gets the recipe, paid with one rewarded ad or a monthly subscription. **Everything is off** until the owner switches it on in `/admin` › Videodan tarif. While it is off, link import is the free one described in `IMPORT.md`.

## Switches

`aksama.import_settings`: `rewardedAds`, `subscription`, `videoAnalysis` (all false), videos per subscriber and month (100), AI budget per day (1 USD). `GET /api/import/options` tells the apps. No database, no token, no answer in 2.5 s: off. `videoAnalysis` counts only while one of the other two is on. The phone shows an ad or a price only when the switch is on **and** its build contains the provider; builds from `main` contain none.

## Order

`extractVideoRecipe` in `packages/core/src/domain/import/videoImport.ts`:

1. **Cache** `aksama.video_recipes` by platform, video and language. Only the recipe; no trace of who asked.
2. **Caption** through the existing adapters and AI providers. Usable = 2 ingredients and 1 step.
3. **Video**, YouTube only: public, not live, no age limit, at most 3 minutes (checked with the YouTube Data API). The address goes to Gemini, which reads the video itself; nothing is downloaded here. `gemini-3.1-flash-lite`, low resolution, cut at 180 s.

A written recipe on a website, also one linked from the caption, stays free. `op: "check"` runs before any ad: a link that can't work leads to the paste box and never to a choice.

## Paying

One entitlement check, `aksama.import_reserve`, under a lock per account: subscription, else credit, else none. It reserves before anything is read; `import_finish` spends the credit only when a recipe came out. A reservation left by a dead server runs out after 5 minutes. Before a video the same function also checks the monthly limit and the day's budget. The same link again on the same phone is never paid twice.

| Message | Route | Checked |
| --- | --- | --- |
| AdMob server-side verification | `GET /api/ads/admob` | Google's ECDSA signature, our ad unit, transaction once |
| RevenueCat webhook | `POST /api/purchases/revenuecat` | HMAC signature not older than 5 minutes, our product, event once, older events ignored |

Google signs all publishers' messages with the same keys, so the ad unit check is essential. A really signed message that isn't ours gets a 200 and no credit.

## Who is who

There is no login on the server, so an installation makes up a random number. The server keeps only its SHA-256 (`account`); AdMob and RevenueCat get that hash. **Limits:** a new installation is a new account. Unused ad credits are lost on reinstalling; a subscription comes back with "Satın alımları geri yükle" (it moves, with the videos already used). Someone who reinstalls gets no free use from it, but can start fresh daily rate limits; a limit per address stands behind that.

The web server calls the database as role `aksama_import`, which can only execute these functions.

## Environment (server)

| Name | Without it |
| --- | --- |
| `IMPORT_DB_TOKEN` (`node scripts/make-import-token.mjs`) | every switch counts as off |
| `YOUTUBE_API_KEY` | YouTube gives only the title, and no video is read (length unknown) |
| `GEMINI_PAID_API_KEY` | no video is read. A project **with billing**: Google may use free-tier content |
| `ADMOB_REWARDED_AD_UNITS` | the ad callback is a 404 |
| `REVENUECAT_WEBHOOK_SECRET`, `SUBSCRIPTION_PRODUCT_IDS` | the webhook is a 404 |

## Cost

List prices of 2026-12-25: video and text $0.25, sound $0.50, answer $1.50 per million tokens. Three minutes can cost at most about $0.014. `aksama.ai_usage` keeps model, tokens and estimated cost of every AI call of the server, never who made it.

## Tests

`apps/web/tests/unit/video/` runs the real migrations in PGlite behind the real handlers; `supabase/tests/video_import_scenarios.sql` runs against the live database and rolls back.
