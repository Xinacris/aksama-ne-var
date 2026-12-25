# Ads and subscription: setting up and switching on

The code is on the branch `monetization/native`. How it works: `docs/VIDEO-IMPORT.md`. Order matters: nothing shows until step 8, and each step can be undone.

## 1. AdMob

1. https://admob.google.com → add the app twice (iOS `tr.mustafalieren.aksamanevar`, Android the same). Note both **app ids** (`ca-app-pub-…~…`).
2. In each: Ad units → **Rewarded**. Reward 1, item `tarif`. Note both **ad unit ids** (`ca-app-pub-…/…`).
3. Privacy & messaging → create the **European regulations** message. **No IDFA message.**
4. Blocking controls: max content rating PG; block gambling and alcohol if you like.

## 2. Products

- App Store Connect → Subscriptions → a group, one auto-renewing product of **1 month**, e.g. `aksama_video_aylik`, price near 50 TL.
- Play Console → Monetize → Subscriptions: the same id, base plan `aylik`, monthly, auto-renewing.

## 3. RevenueCat (free up to $2,500 a month, then 1%)

1. https://app.revenuecat.com → project, both apps, store credentials as asked there.
2. Products → import both. Offerings → a current offering whose package is of the type **Monthly**.
3. **Restore behaviour: Transfer to new App User ID** (the default). The app relies on it.
4. Integrations → Webhooks: URL `https://aksama-ne-var.mustafalieren.tr/api/purchases/revenuecat`, signing on; note the secret.

## 4. Server (Coolify → the web app → Environment variables, runtime only)

| Name | Value |
| --- | --- |
| `YOUTUBE_API_KEY` | Google Cloud → YouTube Data API v3 → API key, restricted to that API |
| `GEMINI_PAID_API_KEY` | AI Studio key of a project **with billing** |
| `ADMOB_REWARDED_AD_UNITS` | both ad unit ids, comma separated |
| `REVENUECAT_WEBHOOK_SECRET` | from step 3 |
| `SUBSCRIPTION_PRODUCT_IDS` | `aksama_video_aylik` |

Redeploy. `/admin` › Videodan tarif › Kurulum must say "Hazır" on every line. Then in AdMob, for both ad units: Server-side verification → `https://aksama-ne-var.mustafalieren.tr/api/ads/admob` → Verify URL.

## 5. Merge

```bash
git checkout main && git pull
git merge --no-ff monetization/native
npm install && npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e
git push origin main
```

This also publishes the new privacy page and `/kosullar`. Read both first.

## 6. Build

```bash
cd apps/mobile
npx eas-cli@latest env:create production --name ADMOB_APP_ID_IOS --value "ca-app-pub-…~…" --visibility plaintext
# the same for: ADMOB_APP_ID_ANDROID, EXPO_PUBLIC_ADMOB_REWARDED_IOS, EXPO_PUBLIC_ADMOB_REWARDED_ANDROID,
#               EXPO_PUBLIC_REVENUECAT_IOS (appl_…), EXPO_PUBLIC_REVENUECAT_ANDROID (goog_…)
npx eas-cli@latest build -p ios --profile production --environment production
```

None of these is a secret: they are inside every copy of the app. A build without them simply has no ads and no subscription. `preview` and `simulator` builds always use Google's test ads.

## 7. Test before anyone sees it

Google's test ads send **no** message to the server, so with them the app ends at "onayı henüz bize ulaşmadı". That is expected. For the whole way use the store build with your own unit and register your phone as a **test device** in AdMob (Settings → Test devices). Never tap your own live ads.

Purchases: App Store Connect → Users → Sandbox testers (TestFlight always uses the sandbox); Play Console → License testing.

- [ ] Ad to the end → recipe; the counter in `/admin` goes up by one
- [ ] Ad closed early → no credit
- [ ] Flight mode after the ad → back online → Devam et → recipe
- [ ] Buy → recipe without an ad; Ayarlar shows what is left
- [ ] Cancel → still works until the end; expired (sandbox months last minutes) → the choice comes back
- [ ] Delete the app, install again → Satın alımları geri yükle
- [ ] Refund in the sandbox → the subscription ends
- [ ] iPhone in the EU (or debug geography): the consent form, and Ayarlar › Reklam izinleri

While testing, the switches must be on for everyone who has a build with these libraries; do it before the build is public.

## 8. Switch on

`/admin` › Videodan tarif: Ödüllü reklam, Abonelik, Video okuma → Ayarları kaydet. Off again: the same place, in effect within seconds. Someone who already pays can always reach "Aboneliği yönet".
