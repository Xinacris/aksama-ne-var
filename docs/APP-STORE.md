# App Store readiness

State on 2026-12-25 (Round 3.7). Nothing has been submitted to a store.

**How it was checked.** Rendered: Android debug build on an emulator, at 375×667 (small iPhone size), 430×932 (large iPhone size) and a 1080×2400 Android phone; light and dark, Turkish and English, largest text, keyboard open, offline. **Never rendered on iOS**: there is no Mac or iPhone here, so iOS-only behaviour (safe areas on a real notch, VoiceOver, AlarmKit, share extension, permission prompts) was only read in code.

## Done

| Topic | State |
| --- | --- |
| Account optional | "Hesapsız başla" on the first screen opens the whole app |
| Account deletion | Ayarlar › Profil › "Hesabımı sil" / "Verilerimi sil", with a question first; also on the web |
| Login services | No Google or Apple button is shown (`NEXT_PUBLIC_AUTH_PROVIDERS_UI` / `EXPO_PUBLIC_…` off). **If Google login is ever switched on, Sign in with Apple (or an equal) must come with it** |
| Privacy policy, support | `https://aksama-ne-var.mustafalieren.tr/gizlilik` and `/destek`, linked on the first screen and in Ayarlar |
| AI | Asked once before the first text is sent, naming Google (Gemini) and Anthropic (Claude); works without it; can be withdrawn in Ayarlar; the server enforces it |
| Video | Only a page's public text is read; no video is downloaded |
| Ads, purchases, tracking | None in builds from `main`. On the branch `monetization/native`: rewarded AdMob ads and a monthly subscription, see below. No tracking in either |
| iPad | Off (`supportsTablet: false`) |
| Screen awake while cooking | `expo-keep-awake` on the cooking screen |

## Fixed in this round

- Icon and splash were still Expo's template artwork: now the web icon's plate and cutlery (`apps/mobile/scripts/make-icons.py`), 1024 px without transparency.
- No "Yakında" buttons or dead ends; the default server address works again.
- iOS bundle ID `tr.mustafalieren.aksamanevar` (was `com.PLACEHOLDER.mealplanner`). It is free to change until it is registered with Apple.
- Export compliance: `usesNonExemptEncryption: false` (HTTPS and password hashing only).
- Privacy manifest: no tracking; "Other user content", not linked, for app functionality; required-reason APIs of the libraries.
- Photo permission text in Turkish and English, saying the pictures stay on the phone. No camera, microphone or location permission.
- `apps/mobile/eas.json`: profiles `simulator`, `preview`, `production`, on EAS image `sdk-57` = **Xcode 26.6**. Don't use `latest`: it is Xcode 27, which needs scene support on SDK 57.
- Problems found on screens: issues #11–#23.

## Needs the owner

1. **Apple Developer Program** membership (paid, yearly) and **Google Play Console** (one-time fee).
2. **EAS login and first build.** `eas` is not installed or logged in here, so no build was tried:
   ```bash
   cd apps/mobile
   npx eas-cli@latest login
   npx eas-cli@latest init                                # writes the project id to app.json: commit it
   npx eas-cli@latest build -p ios --profile simulator    # no Apple account needed
   npx eas-cli@latest build -p ios --profile production   # asks for the Apple account
   ```
3. **Confirm the bundle ID** before the first production build; it can't change afterwards.
4. **Confirm the Android package name** `tr.mustafalieren.aksamanevar` (same as iOS) before the first Play upload; it can't change afterwards. Phones with an older APK (`com.PLACEHOLDER.mealplanner`) get it as a separate app, and the data in the old one does not move.
5. **Support address:** set `NEXT_PUBLIC_SUPPORT_EMAIL` as a build variable in Coolify. Until then `/destek` links to the project's public GitHub issues.
6. **Read the privacy policy** and add the name of the person or company responsible (KVKK / GDPR). It was written from the code, not by a lawyer.
7. **Store listing:** name, subtitle, description, keywords, category (Food & Drink), age rating, privacy answers (Data Not Linked to You: Other User Content; no tracking), screenshots from a real iPhone (6.9").
8. **Test on a real iPhone** (list below), then TestFlight.

## With ads and the subscription (branch `monetization/native`)

Step by step in `docs/MONETIZATION.md`. What the store asks:

**App Privacy** (from Google's and RevenueCat's own disclosure pages, 2026-12-25; "Used to track you": **no** for all). Compare with Xcode's privacy report of the real archive before answering.

| Data | Linked | Purpose | From |
| --- | --- | --- | --- |
| Other user content | no | App functionality | recipe text and links |
| User ID | no | App functionality | the app's random number (hashed) |
| Purchase history | no | App functionality, analytics | RevenueCat |
| Device ID, advertising data, product interaction, coarse location, performance data | yes | Third-party advertising, analytics | AdMob |
| Crash data | no | Third-party advertising, analytics | AdMob |

The same list is in the app's privacy manifest (`apps/mobile/app.json`). No App Tracking Transparency prompt: ads are non-personalised and the advertising id is not used. **Don't create an "IDFA message" in AdMob › Privacy & messaging**: it would show the prompt. Google Play: Data safety with the same answers, "Contains ads: yes", advertising id "no" (the permission is removed from the build).

**Subscription information** (guideline 3.1.2): the purchase sheet shows title, length, price per month from the store, what is included, renewal, terms, privacy, restore. The App Store description needs a working link to the terms too: `https://aksama-ne-var.mustafalieren.tr/kosullar` (or choose Apple's standard EULA and link that).

**Agreements:** App Store Connect › Business: Paid Apps agreement, bank account, tax forms (Türkiye and the US form). Until all are "Active" the store returns no price and the app says so. Google Play: payments profile and bank account. Apply for Apple's Small Business Program (15% instead of 30%).

**Review notes:** say that a subscription opens reading of short public YouTube videos; give a link that works; the first subscription must be sent together with an app version.

### iPhone checklist

- [ ] First start → Hesapsız başla → onboarding, with the keyboard open on every field
- [ ] Notch and home indicator on all five tabs, in a bottom sheet and in cooking mode
- [ ] VoiceOver through Bugün, Liste and cooking mode; largest text size
- [ ] Timer with the phone locked and in silent mode
- [ ] Notification tap opens cooking, and the back arrow leads to Bugün
- [ ] Reading a recipe from a screenshot (permission text, result)
- [ ] Screen stays on while cooking
- [ ] Hesabımı sil
