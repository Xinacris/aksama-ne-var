# PROGRESS — Akşama Ne Var?

Resume: continue from the first unchecked item. Spec: PROMPT.md. Decisions: DECISIONS.md.

Deploy: https://aksama-ne-var.vercel.app (Vercel production alias; verified 200 after commit 8b92179). Check status with `gh api repos/Xinacris/aksama-ne-var/commits/main/status`.

## Phases
- [x] 1. Scaffold Next.js + TS + lint/format + Vitest + Playwright at the repo root; tokens, fonts, theme switch; first push to `main` (first Vercel deploy).
  - Theme toggle lives in `src/hooks/useTheme.ts`; UI for it lands in Settings (phase 13).
- [x] 2. Data layer: models, repo interfaces, LocalStorageAdapter, migrations, cross-tab sync bus + tests.
- [x] 3. 100-recipe seed + validation tests.
- [x] 4. Domain logic (list, prep tasks, matching, rotation, leftovers) + unit tests.
- [x] 5. Auth + households + invite/join + protected routes + tests.
- [x] 6. Shared component library ported from `Componentler.dc.html` + component tests.
  - `src/components/ui/*` (Button, Field, Avatar, Chip, Misc: SyncIndicator/ActivityLine/EmptyState/PhotoPlaceholder/Notice), `MenuCard`, `ReminderBanner`, `AppShell` (bottom + top nav).
- [x] 7. Onboarding 1 & 2.
- [x] 8. Bugün.
- [x] 9. Eşleş + match moment.
- [x] 10. Hafta (desktop board + mobile list, drag-and-drop).
- [x] 11. Liste (pazar/market, aisles, live sync, finish).
- [x] 12. Tarif detayı + recipe browser + add/edit recipe.
- [x] 13. Settings, activity feed, demo seed matching the design's sample data, export/reset.
- [x] 14. E2E journeys + axe, both viewports.
- [x] 15. Visual review passes with screenshots; fix drift.
  - Two passes over Bugün, Eşleş (+ match moment), Liste, Tarif, Hafta, Onboarding at 390/1440 × light/dark. Fixes: reminder banner keeps the done state, Yarın line capped at 3 dishes, menu time = longest + 5 min, plan-change button padding, form overflow at 390, AA contrast for sand text.
- [x] 16. Supabase draft schema + migration doc.
- [x] 17. Final: all scripts green, `npm run build` passes, README, `DEMO.md`, final commit and push, deployment status checked.
  - All green at commit 7785d64: lint 0 issues, typecheck 0 errors, 197 unit/component tests, 21 e2e (journey ×2, board DnD, axe light/dark ×2), build OK. Vercel status `success`; live smoke test (demo login → Bugün → Liste) passed on production.

DONE — live: https://aksama-ne-var.vercel.app · local: npm install && npm run dev
Demo accounts: ali@demo.ev / zeynep@demo.ev · password demo1234 (or "Örnek evle dene · Ali ve Zeynep" on the login page)

## Round 2

Spec: PROMPT-v2.md. Continue from the first unchecked R-item.

- [x] R1. Read the codebase; plan data-model changes in DECISIONS.md; storage migration scaffold + tests.
- [x] R2. Import domain: URL detection, adapters (TikTok, YouTube, Instagram, schema.org web), rule-based parser + fixtures.
- [x] R3. Import server route: Claude Haiku path with validation/retry, graceful no-key mode, rate limit, tests.
- [x] R4. Import UI: "Linkten ekle", paste fallback, draft review in existing form, source credit, share target manifest; e2e.
- [x] R5. Leftover model: recipe defaults (data for the 100 recipes), household lunch setting, migration, rule tests.
- [x] R6. Leftover UI: Bugün card overrides, "dolapta" items, drag into Hafta, shopping list skip; e2e.
- [x] R7. Cooking mode core: route, prep checklist, steps, dish tabs, resume; tests.
- [x] R8. Cooking mode extras: multiple timers with persistence, wake lock, sync/activity, finish screen → leftover question; e2e.
- [x] R9. Final: Supabase schema + migration doc updated, docs/IMPORT.md, BACKLOG.md, DEMO.md, screenshots checked, all scripts green, push, check Vercel status.
  - Schema parsed with libpg-query (86 statements OK); migrations v3–v5 tested old shape → new shape, plus v1 → current read-back through the adapter.
  - Green before the final push: lint 0, typecheck 0, 381 unit/component tests (35 files), 32 e2e passed (4 desktop-only skipped on mobile): journey ×2, board DnD, import ×2, leftovers, cooking with fake-clock timers + reload, axe light/dark incl. import and cooking screens; build OK.
  - Production checks (no env vars set): `/api/import` paste → rules draft; YouTube oEmbed title-only → paste note; TikTok oEmbed live (author read); Instagram → paste path; private host refused. Browser: leftover choice + undo, Dolapta, cooking mode tabs/steps, timer survives reload, Wake Lock API present, Instagram paste → draft → save → credit.

ROUND 2 DONE — live: https://aksama-ne-var.vercel.app
ANTHROPIC_API_KEY — required only for smart import (Claude Haiku turns captions into clean drafts); without it the rule-based Turkish parser pre-fills the draft. The app works fully without it.
YOUTUBE_API_KEY — optional: full YouTube descriptions; without it only the video title arrives and the paste box opens. The app works fully without it.

## Round 2.1

Spec: PROMPT-v2.1.md. Continue from the first unchecked P-item.

- [x] P1. Provider interface; move the Claude implementation behind it; shared prompt + validator; existing tests green.
  - `src/server/llm/{types,prompt,validate,claude,index}.ts`; `src/server/import/llm.ts` removed. Response gains `provider`; `importLog.path` → `provider` (migration v6 + test, schema.sql + SUPABASE_MIGRATION.md).
- [x] P2. Gemini implementation with structured output; selection order and fall-through; unit + privacy tests.
  - `src/server/llm/gemini.ts` (REST `generateContent`, `responseSchema` from the shared JSON Schema). `tests/unit/import/providers.test.ts`: selection ×4, Gemini request shape + model override, shared prompt/validator, fall-through on 429 / RESOURCE_EXHAUSTED / invalid JSON (one retry) / timeout / 503, overall deadline, no caption in logs, privacy body check. 404 tests green.
- [x] P3. Ayarlar usage line with provider split; docs/IMPORT.md and .env.example updated.
  - "Bu ay N tarif içe aktarıldı (x Gemini, y Claude, z kural)." (`src/domain/import/usage.ts`, component test). IMPORT.md: provider order, fall-through, env vars, AI Studio key, free-tier data note, adding a provider. `.env.example` (un-ignored), README env table, DEMO note.
- [x] P4. Final: all scripts and e2e green, push, check Vercel status.
  - Green before the final push: lint 0, typecheck 0, 404 unit/component tests (36 files), 32 e2e passed (4 desktop-only skipped on mobile), build OK. Vercel status `success` at eff73bc.
  - Production checks (no env vars set): `/api/import` paste → `provider: "rules"`, `llmAvailable: false`; Instagram → paste path. Browser: an old v5 `importLog` row with `path: "llm"` migrates to v6 and Ayarlar reads "Bu ay 2 tarif içe aktarıldı (1 Claude, 1 kural)." after a new paste import.

ROUND 2.1 DONE — live: https://aksama-ne-var.vercel.app
Add GEMINI_API_KEY in Vercel to make import free; ANTHROPIC_API_KEY is now an optional fallback.

## Follow-ups after Round 2.1 (2026-10-13)

- [x] Cooking mode: "Başlamadan önce · N eksik" only when something is missing (prep-ahead not done, ingredients neither bought nor evde var), Evde var / Listeye ekle, "Yine de başla"; otherwise straight to step 1. "Malzemeler" sheet in the step view. Timing label "Pişirmeden 1 sa önce" everywhere. Button reads "Başla" once nothing is missing (screen stays).
- [x] Leftovers never guessed: new, imported and the 100 built-in recipes default to "Artmaz / hepsi biter" (built-ins keep their shelf life as `KEEP_DAYS`), migration v7; Afiyet olsun starts on "Hiç kalmadı"; "Artarsa ne olur?" is a chip radio group, "Kaç gün içinde" only for Saklanır.
- [x] Dark mode selects: token colours on select/option (chosen option olive-soft), `color-scheme` per theme; `e2e/selects.spec.ts` checks every select in four theme modes; `tarif-yeni-select` screenshot; axe on the form's Saklanır state.
- [x] Import draft quality: Kaynak always filled ("YouTube · Yemek.com") on every path incl. paste fallback, thumbnail stored; vocabulary tags (LLM fields + rule keywords, unknown values dropped); Pişirme = heat only, new Bekleme (`waitMinutes`, migration v8), gentle "Süre uzun görünüyor, kontrol et" hint; fixtures 13–15.
  - Green before push: lint 0, typecheck 0, 429 unit/component tests, 44 e2e passed (4 desktop-only skipped on mobile), build OK.
- [x] Import quality (Yemek.com video with junk steps): cause was Gemini timing out (default thinking, 7 s budget) → rules parser took the description's link list as steps. Now: provider failures logged/returned with status codes; Gemini thinking minimal, 503 retried, 25 s deadline; "yazılı tarif" links followed (schema.org → provider `web`, `writtenRecipeUrl`, migration v9); nested JSON-LD ingredient lists read; boilerplate stripped before structuring and never a step; no-steps hint. 452 unit/component tests, 48 e2e, build OK.
- [x] Import quality wrap-up (handoff note from 759469d folded in here): nothing functional was pending. Open, owner's call: Gemini latency (5–10 s, 503s on Google's side) — try another `GEMINI_MODEL` or set `ANTHROPIC_API_KEY` as fallback. Two component tests (cooking-extras timer, "Başlamadan önce") flaked once each under full-suite load; harden if they flake again.

## Round 2.2

Spec: PROMPT-v2.2.md. Continue from the first unchecked M-item.

**Where I found it (2026-10-14):** working tree clean, no stash. `main` was one commit ahead of `origin/main` (759469d, a docs-only `## In progress` handoff for the import quality task). That note listed everything done and pushed through 73714d7; what was "left" was only the chat report and two optional owner decisions, so nothing was reverted or re-done — the note is folded into "Follow-ups after Round 2.1" above and the section removed. Production deploy of 73714d7: Vercel `success`.

- [x] M0. Checked where the last session stopped; unfinished work finished or reverted; "Where I found it" note written.
- [x] M1. Tarifler tab in the bottom nav; active states; 360/390 px checks; component test.
  - Fifth tab between Liste and Hafta (`IconBook`), lit for `/tarifler/*` and `/tarif/*`. `tests/component/nav.test.tsx` (16 tests at 360/390); `e2e/recipes-mobile.spec.ts` measures the tabs at 360/390 in a real browser.
- [x] M2. Quick-add sheet (URL → import, name → one-tap save → detail with "Ayrıntıları ekle"); search empty state uses it; tests.
  - `src/domain/quickAdd.ts` + `src/components/QuickAdd.tsx` (`useQuickAdd`, `QuickAddSheet` on the existing `Dialog`). Tests: `tests/unit/domain/quickAdd.test.ts`, `tests/component/quickadd.test.tsx`, 3 mobile e2e in `e2e/recipes-mobile.spec.ts`.
- [x] M3. Collapsible "Ayrıntılar" in the full form (new + edit); existing form tests green.
  - `filledSections` / `initialOpen` / summaries in `src/services/recipeForm.ts`; `RecipeForm` `openFilled` (false only for a blank new recipe). Unit + component tests; a11y/leftovers/selects/journey/import e2e green (31 passed).
- [x] M4. Toplu yapıştır for ingredients and steps; multi-line paste offer; unit + component tests.
  - `src/services/bulkPaste.ts` (`ingredientsFromLines`, `stepsFromLines`), `ingredientRow` shared with import. `tests/unit/bulkPaste.test.ts`, 5 component tests in `tests/component/tarif.test.tsx`, mobile e2e "Toplu yapıştır fills 5 ingredients".
- [x] M5. Final: e2e (mobile + desktop), axe light/dark, screenshots checked, all scripts green, push, check Vercel status.
  - Green before the final push: lint 0, typecheck 0, 510 unit/component tests (43 files), build OK, e2e 55 passed / 11 skipped (4 desktop-only on mobile, 7 phone-only on desktop). Axe (light + dark, both projects) adds the quick-add sheet, a name-only recipe and the bulk-paste/split-offer state. `npm run screenshots` adds `tarifler-hizli-ekle`, `tarifler-hizli-ekle-link` (viewport shots of the sheet), `tarifler-hizli-kaydedildi`, `tarif-yeni-toplu`; every phone shot shows the five-tab nav. Checked by eye at 390 light/dark and 1440 light/dark.

Vercel status `success` at d7712e7 (and at every M-phase push: ccb31bb, a2e5cbe, a48bbf0, c2bdb8f).

ROUND 2.2 DONE — live: https://aksama-ne-var.vercel.app

## Round 3

Spec: PROMPT-v3.md. Work on branch `round-3` (never `main`). Continue from the first unchecked V-item.

**Where I found it (2026-10-14):** `main` clean and in sync with `origin/main` (62282f9, "PROGRESS: Round 2.2 done"), no stash, no `## In progress` section, no unchecked items. Production deploy of 62282f9: Vercel `success`. Nothing to finish on `main`; branch `round-3` created from 62282f9.

- [x] V0. Where I found it; branch `round-3` created.
- [x] V1. Monorepo: `apps/web` moved, `packages/core` extracted (framework-free), all existing web checks green from the new layout (lint, typecheck, unit, e2e, build); `docs/MONOREPO.md` with the Vercel setting.
  - Green: lint 0 (core + web), typecheck 0, core 326 + web 184 = 510 tests (same as before the move), build OK, e2e 55 passed / 11 skipped. Clean-copy `cd apps/web && npm ci && npm run build` OK.
- [x] V2. Mobile skeleton: Expo app runs in Expo Go config, tabs + stacks, theme tokens, AsyncStorage key-value adapter, crypto interface, demo household loads; `expo export` for iOS and Android green.
  - `apps/mobile` (Expo SDK 57, RN 0.86.3). `expo export` iOS + Android OK, `expo-doctor` 21/21, `tsc` 0, `expo lint` 0, jest 4 (AsyncStorage hydrate/write-through/restart, PBKDF2 parity with Web Crypto, demo household boots and survives a restart). Tokens + icons in core (token/CSS parity test). Whole repo on React 19.2.3; web unit/build/e2e smoke green.
- [x] V3. i18n foundation: catalogs in core, i18next in web and mobile, language switch in Ayarlar, web strings extracted; key-parity test.
  - 882 keys per language. Core 338 tests (catalog parity, runtime switch, detection, hard-coded-Turkish scan), web 184, mobile 4; lint 0; build OK; e2e 55 + 2 passed (new `e2e/english.spec.ts`: English browser → English UI, quick add, Settings › Türkçe and back, remembered on reload).
- [x] V4. Mobile screens: auth/onboarding, Bugün, Tarifler (list, detail, quick add, form) — in both languages.
  - Giriş/Kayıt, onboarding (set up or join by code → dishes → invite code), Bugün, Tarifler (search, course/tag chips, favourites, quick-add sheet), recipe page (statuses, prep timeline, steps, put on an evening, edit/copy/delete), full form (Ayrıntılar, Toplu yapıştır, paste offer), import via `/api/import`, Ayarlar. Mobile jest 15 (Bugün and Tarifler in tr + en), tsc 0, expo lint 0, export iOS/Android OK, expo-doctor 21/21; core 338, web 184.
- [x] V5. Recipe translations: data shape + migration, 100 built-in English translations, units display, schema/doc update.
  - `lang` + `translations` (migration v10), 100 built-ins in English (466 steps, 27 prep labels, 20 notes), 109 catalog ingredients + tags in English, localized store copies (`recipes`/`rawRecipes`, translated prep-task labels, list-row labels), edit-in-language rules (`draftForEdit`/`mergeEdit`), English units ("1 cup (200 ml)"). Supabase `recipe_translations` + `profiles.locale` + doc §7. Core 352, web 184, mobile 15; e2e English/journey/import green.
- [x] V6. `/api/translate` + Translate action (web and mobile); multi-language import; tests.
  - `/api/translate` (GET availability, POST translate) over the import's provider chain; "Çevir / Translate" on web and phone recipe pages (hidden without a key); import writes drafts in the user's language, keeps `sourceLang`/`sourceText`, non-Turkish text without an LLM → paste draft + calm note; messages in the request's language. Web 196 (12 new: chain, validation, handler, limit, privacy, multi-language import), core 354, mobile 15; build OK (`ƒ /api/translate`); import/English e2e green.
- [x] V7. Mobile screens: Liste, Hafta, Eşleş.
  - Liste (aisles, ticks with haptics, Evde var, add/remove, finish), Hafta (evening cards, move-to-evening/swap/remove sheets, recipe picker, day options, matches/fridge/regulars → day picker), Eşleş (Gesture Handler + Reanimated swipe card, buttons, day/course chooser, match moment with haptic, matches list). Mobile jest 22 (Liste tr + en), tsc 0, lint 0, export iOS/Android OK, expo-doctor 21/21; web 196, core 354.
- [x] V8. Mobile screens: Pişirme modu, Ayarlar; `docs/MOBILE.md`.
  - Pişirme modu (heads-up, dish tabs, steps, timers with vibration, ingredients sheet, finish with leftovers, keep-awake), started from Bugün and the recipe page; Ayarlar (from V4) tested; `docs/MOBILE.md` (run with Expo Go, what works / doesn't, checks, bundle-ID decision, share-sheet plan, store checklist). Mobile jest 25, tsc 0, lint 0, export iOS/Android OK, expo-doctor 21/21; dev server boots and bundles (one React).
- [x] V9. Final: all checks green (web incl. e2e and axe, core, mobile tsc/expo-doctor/export/jest), screenshots for web in both languages, push `round-3`, and write the morning note.
  - Final run: lint 0 (core + web + mobile), typecheck 0, core 354, web 196, mobile 25 (5 suites), web build OK, e2e 61 passed / 11 skipped (desktop-only on mobile, phone-only on desktop) incl. axe light + dark in Turkish and English, screenshots 8 passed (Turkish + `en-*` at 390/1440 × light/dark), mobile tsc 0, expo lint 0, expo-doctor 21/21, `expo export` iOS + Android OK. Vercel preview of `round-3`: failure as expected (Root Directory not yet `apps/web`); production `main` (62282f9) still `success`.

## Sabah notu

**Ne bitti:** Round 3'ün hepsi (V0–V9) bitti ve `round-3` dalına push edildi. `main`'e dokunmadım; canlı site aynı.
- Repo artık monorepo: `apps/web` (Next.js), `apps/mobile` (Expo SDK 57), `packages/core` (paylaşılan, React'siz kod).
- Telefon uygulamasında tüm ekranlar var: giriş/kayıt, örnek ev, onboarding, Bugün, Tarifler (hızlı ekleme, tam form, toplu yapıştır, linkten içe aktarma), Liste, Hafta, Eşleş (kaydırmalı), Pişirme modu, Ayarlar.
- Web ve telefon Türkçe + İngilizce. 100 hazır tarifin İngilizcesi yazıldı. Ev tariflerinde "Çevir / Translate" düğmesi var.
- Bütün kontroller yeşil (sayılar yukarıda V9'da).

**Telefonda denemek için:**
```bash
git checkout round-3
npm install
npm run mobile            # QR kodu çıkar
# farklı ağdaysan:  npm run mobile -- --tunnel
```
Telefona App Store / Google Play'den **Expo Go** kur, QR'ı okut (iPhone'da Kamera ile). Sonra "Örnek evle dene · Ali ve Zeynep".

**Elle yapman gerekenler:**
1. **Vercel:** Settings → Build and Deployment → **Root Directory = `apps/web`**, "Include files outside the root directory" açık kalsın. Önce bu ayarı değiştir, sonra merge et (ayrıntı: `docs/MONOREPO.md`). O arada başarısız olan bir deploy canlı siteyi bozmaz.
2. **Bundle ID:** `apps/mobile/app.json` içinde şimdilik `com.PLACEHOLDER.mealplanner` var. İlk mağaza sürümünden sonra değişmez; senin seçmen gerek (`docs/MOBILE.md`).
3. **`round-3`'ü gözden geçirip `main`'e merge etmek.** Ben merge etmedim.

**Dikkat / karar bekleyenler:**
- Bütün repo **React 19.2.3**'e sabitlendi (web 19.3'teydi). Expo'nun sürümü bu; iki React aynı telefona girmesin diye.
- Telefonda şifre özeti 10 000 tur PBKDF2 (web'de 100 000). JIT'siz telefonda 100 000 tur ~9 saniye sürüyordu. Demo düzeyinde; Supabase gelince zaten değişecek.
- **Eşitleme yok:** iki telefon birbirini görmez, Ayarlar'da "Eşitleme yakında" yazıyor.
- Telefondaki içe aktarma ve çeviri canlı web API'sini çağırıyor. Merge'den önce canlıda `/api/translate` yok, bu yüzden düğme gizli. İçe aktarma çalışır ama taslak Türkçe gelir.
- İngilizcede küçük pürüz: "1 onions" gibi tekil/çoğul hataları var (malzeme kataloğu çoğul). İstersen sonraki turda düzeltirim.
- Tanınmış yemeklerin İngilizce adlarını "Karnıyarık (stuffed aubergine)" biçiminde bıraktım. Dar yerlerde (hafta panosu) kısa ad görünüyor ("Lentil soup").

## Round 3.1

Spec: `PROMPT-v3.1.md`. All work on `main`.

**Where I found it (2026-10-14):** clean tree, no stash. The owner had already merged `round-3` up to V9 (`e2edf7b`) through PR #1 (`ff47760`) after setting Vercel's Root Directory; production `success`. `round-3` had one more commit, `5d26bbe` (local APK build: `npm run apk`, per-platform app-name locales). The local `main` was stale (62282f9). The APK `aksama-ne-var-1.0.0-5d26bbe.apk` from that commit is still in `~/Downloads` — the one that fails with "App not installed" on a friend's phone.

**Where I found it (resume, 2026-10-14, after the RAM crash):** RAM 15 GB total (+15 GB swap). R0/R1 had been done and pushed (`323e1f4`, production green, `round-3` gone). The crashed session left uncommitted work. **R2:** a release keystore (`~/.config/aksama-ne-var/release.keystore`, kept) and the `AKSAMA_UPLOAD_*` keys, the signing plugin + test, version 1.0.1 / versionCode 2, and an `npm run apk` that builds all ABIs and verifies the signature. There was no diagnosis, no Gradle memory limits and no new APK. **R3:** about half done. The core pause/resume/restart/add-time + `timerAlarm.ts` + tests, a synthesized tone script + WAV, web `alarm.ts` + banner edits in `extras.tsx`, the `TimerSoundSetting` toggle and i18n keys. Nothing on mobile (no expo-audio / expo-notifications). A leftover `expo start` was killed.

- [x] R0. Where things stand (note above; spec saved).
- [x] R1. Consolidate on `main` and close `round-3`.
  - `5d26bbe` merged with `--no-ff` (merge `8fcff18`; the rest was in PR #1). Checks green (lint, typecheck, core 354 / mobile 25 / web 196, build, expo-doctor 21/21, Android export) → pushed `68e36ae` → production `success`, `https://aksama-ne-var.vercel.app` 200, `/api/translate` `{"available":true}`. `git log main..origin/round-3` empty → `round-3` deleted locally (`-d`) and on GitHub. `CLAUDE.md`, `docs/MOBILE.md`, `docs/MONOREPO.md` updated.
- [x] R2. APK that installs (diagnose, all four ABIs, stable release key, 1.0.1 / versionCode 2).
  - Diagnosis in DECISIONS.md: the 1.0.0 file is well-formed (v2 debug signature, minSdk 24, arm64 + armeabi-v7a only, aligned, intact), so the refusal was on the phone's side; the most likely causes are an earlier copy signed differently, an x86 device or Android < 7, or Play Protect / a vendor installer refusing a debug-signed app. Fixed on the APK's side: release key (`~/.config/aksama-ne-var/release.keystore`, plugin `withReleaseSigning`), all four ABIs, 1.0.1 / versionCode 2. Gradle memory limits in `~/.gradle/gradle.properties`.
  - `aksama-ne-var-1.0.1-9b4f405.apk` (102 MB) verified: v2+v3, release cert, 4 ABIs, minSdk 24 (Android 7.0+), aligned. Build peak 12.6 GB system-wide (~4.8 GB for Gradle). docs/MOBILE.md updated. Checks green (lint, typecheck, core 354 / mobile 29 / web 196, build, expo-doctor 21/21) → pushed.
- [x] R3. Timer alarm (core fire-once from `endsAt`, synthesized tone, mobile sound + notification, web Web Audio + notification, settings toggle, tests).
  - Core (crashed session's work, kept and verified): `domain/timerAlarm.ts` (finish from `endsAt`, once per finish, 10-min stale, 2-min cap, two at once → one ring, schedule + reconcile), pause/resume/restart/+1 min, `devicePrefs` (timer sound, one-time hint). Tone: `apps/mobile/scripts/make-alarm-tone.mjs` → `assets/sounds/timer_alarm.wav`.
  - Mobile (new): `src/alarm/` — AlarmHost above every screen (expo-audio loop in silent mode + vibration + "Süre doldu" banner with Durdur), expo-notifications (channels Zamanlayıcılar / silent, reconcile on every timer change, tap opens the session = Stop, foreground suppressed), permission on the first timer + one-time hint, pause/resume/+1 dk on the phone, Ayarlar › Zamanlayıcı sesi. 9 tests (mocked notifications/audio).
  - Web: Web Audio loop, banner + Durdur, hidden tab → notification + blinking title, Ayarlar toggle (crashed session's work); fixed a prohibited `aria-label` axe found. Tests: component (banner/Stop, toggle), e2e `alarm.spec.ts` (hidden tab, loop, Stop, sound off, axe light + dark), `cooking.spec.ts` updated.
  - Checks green: lint, typecheck, core 371 / mobile 38 / web 197, build, expo-doctor 21/21, iOS + Android export; e2e alarm, cooking, a11y, english green.
- [x] R4. Final APK from `main`, verified, in `~/Downloads`.
  - `~/Downloads/aksama-ne-var-1.0.1-77bd20f.apk` (107 MB, from `77bd20f` = R3 on `main`): v2 + v3 with the release certificate (SHA-256 `76f8ec0b…1a661c`), versionCode 2 / 1.0.1, minSdk 24 (Android 7.0+), targetSdk 36, all four ABIs, `zipalign -P 16` OK, `unzip -t` OK, alarm tone bundled (`raw/timer_alarm`), no RECORD_AUDIO / exact-alarm permissions. Build peak 12.1 GB system-wide (baseline 7.8 GB). The intermediate R2 APK was deleted so it can't be sent by mistake.

## Handoff after Round 3.1

**Done (2026-10-14):** Round 3.1 is complete: R0–R4 are checked off above. `round-3` was merged into `main` and deleted. The APK installs on the APK's side: release key, all four ABIs, 1.0.1 / versionCode 2. The diagnosis is in DECISIONS.md. The timer alarm works on the phone (foreground loop + banner, background notifications) and on the web (Web Audio loop, hidden-tab notification + blinking title), with an Ayarlar toggle. All checks were green at the last code push (`760f920`, production `success`); this handoff commit is docs-only.

- APK: `~/Downloads/aksama-ne-var-1.0.1-77bd20f.apk`, 107 MB.
  - Version 1.0.1 / versionCode 2, minSdk 24 (Android 7.0+), all four ABIs.
  - Release cert SHA-256 `76f8ec0b…1a661c`.
  - Updates install over 1.0.1 from now on. A phone with 1.0.0 must uninstall it once.
  - The old `aksama-ne-var-1.0.0-5d26bbe.apk` is still in `~/Downloads`; don't send it.

**Open items for the owner:**
- [ ] Install the APK on a real phone (send it on WhatsApp as a document). If it still fails, get the `adb install -r` output (see docs/MOBILE.md).
- [ ] Check by hand:
  - the timer rings in silent mode
  - the notification arrives with sound while the screen is locked (it may be a few seconds late: no exact-alarm permission)
  - with notification permission denied, the in-app alarm and the one-time hint still appear
  - a web tab in the background rings and notifies
- [ ] Back up `~/.config/aksama-ne-var/release.keystore` **and** the `AKSAMA_UPLOAD_*` lines in `~/.gradle/gradle.properties`, together, off this machine. Losing them means users must uninstall to update.
- [ ] Decide the package name. It is still `com.PLACEHOLDER.mealplanner` (Android package and iOS bundle ID, `apps/mobile/app.json`). Changing it later means another uninstall/reinstall for everyone, and Play Store locks it forever. Suggestion: `com.aksamanevar.app`, or the reverse of a domain you own. After a change: 1.0.2 / versionCode 3, same keystore.

**Where things live:**
- Release keystore: `~/.config/aksama-ne-var/release.keystore` (never overwrite or regenerate; never commit). Signing plugin: `apps/mobile/plugins/withReleaseSigning.js`.
- Passwords and Gradle memory settings: `~/.gradle/gradle.properties`.
  - Memory: `org.gradle.jvmargs=-Xmx2g -XX:MaxMetaspaceSize=512m`, `org.gradle.workers.max=2`, `org.gradle.parallel=false`, `org.gradle.daemon=false`, `kotlin.daemon.jvmargs=-Xmx1g`.
  - An APK build peaks around 12–12.6 GB system-wide on this 15 GB machine.
- APK build: `npm run apk` (scripts/build-apk.mjs).
- docs/MOBILE.md: the four ABIs, low-RAM build, release key and backup, the adb install error table (debugging "App not installed"), and the timer alarm.
- Decisions: DECISIONS.md (APK diagnosis, alarm behaviour).

## Round 3.2

Spec: `PROMPT-v3.2.md` (with the owner's four answers at the end). All work on `main`. No changes to the APK build pipeline.

**Where I found it (2026-10-15):** clean tree except an untracked root `tsconfig.json` (`extends: expo/tsconfig.base`, created 05:14 today, probably by an `expo` command run at the root; not touched). Much of section 2 already exists from Round 3.1 R3: timers are `endsAt`-based in core, notifications are scheduled and reconciled on every pause/+1/close, and the sound is already registered in the `expo-notifications` plugin (`sounds`). The iOS "Custom sound 'timer_alarm.wav' not found in native app" log comes from a binary built without that config (Expo Go, or a dev build older than R3). The fix is a new dev build, not code.

- [x] R0. Where things stand (note above; spec + answers saved in `PROMPT-v3.2.md`).
- [x] R1. Cooking-mode timer UI: one inline timer under the step (time + pause / +1 dk / close), "other timers" strip only for other steps' timers, tabular figures + fixed widths (zero layout shift), labels by step ("Adım 2 · 0:20"). Web kept consistent. Tests.
  - Also fixed: after +1 dk the inline countdown vanished, because timers were matched to their button by length. They now carry `slot`. Core `stepTimerSlots` / `otherTimers` / `timerStepLabel`; mobile `components/CookTimers.tsx`; the web `extras.tsx` uses the same model.
  - Zero layout shift is verified on the web (`e2e/timer-layout.spec.ts`, 360×640 / 390×844 / 1440×900, fails when the fixed width is removed). Native: the props are asserted in jest; no simulator here, so the owner checks it visually.
  - Pre-existing e2e failure fixed: `selects.spec.ts` clicked "Açık", which since Round 3.1 also matches the Zamanlayıcı sesi switch. It's now scoped to the Tema group.
  - Checks: lint, typecheck, core 375 / mobile 39 / web 198, build, full e2e (69) green.
- [x] R2. Background timers: Android channel at max importance, foreground recompute, sound/dev-build docs, "Zamanlayıcı türü" setting.
  - Foreground recompute, persistence and reschedule-on-change already existed (3.1). New: channel `timers-alarm` at MAX (the old `timers` is deleted; an app can't raise an existing channel's importance), a device hand-off list (core `nextHandoffs`) so a finish the phone's alarm rings for gets no app notification or in-app ring, and "Zamanlayıcı türü" in Ayarlar only where AlarmKit is available. The sound warning means a native build without the file, documented in docs/MOBILE.md.
- [x] R3. Android "Telefonun saatinde kur" (opt-in, ACTION_SET_TIMER via expo-intent-launcher, SET_ALARM; cancels that timer's app notification).
  - `src/alarm/phoneClock.ts`. LENGTH arrives as an `Int` (checked in the launcher's Kotlin). Tested: intent extras, the notification drops, no in-app ring, +1 dk brings the notification back, no-Clock-app error, not on iOS.
- [x] R4. iOS AlarmKit local module (`apps/mobile/modules`), gated by `EXPO_PUBLIC_ENABLE_ALARMKIT` (default off, not linked when off), fallback to the notification.
  - `modules/anv-alarmkit` (Swift + podspec), `plugins/withAlarmKit.js` (writes or deletes the untracked `expo-module.config.json`; checked with `expo-modules-autolinking resolve`), `src/alarm/alarmKit.ts`. JS tested against an in-memory module (schedule, +1 dk moves, close cancels, refused → notification, type switch, sound off, flag off, iOS < 26). **The Swift has never been compiled:** no Xcode here. The owner's first flag-on dev build is the test.
  - Also: expo patch updates (57.0.29 etc.) that expo-doctor asked for, expo-intent-launcher added.
- [x] R5. Import: `AI_PROVIDER` (anthropic | gemini | none; unset = today's chain), Instagram tokenless oEmbed as a public/private check, YouTube check, share-sheet intake (mobile), "Ekran görüntüsünden oku" (on-device OCR, mobile).
  - `providersFromEnv` + `aiProvider` (web), the Instagram adapter on tokenless oEmbed (checked live: public → paste message, a fake id → the new private message), `+native-intent.ts` + `share/incoming.ts` + `plugins/withShareIntake.js` (Android on, iOS extension behind `ANV_IOS_SHARE_EXTENSION=1`), `import/screenshots.ts` + core `captionFromScreenshots`. New deps: expo-sharing, expo-image-picker, expo-text-extractor 2.0.0.
- [x] R6. README: what needs a dev build, env vars, provider costs. Checks green → push.
  - README (native-build table, AlarmKit test steps, `AI_PROVIDER`, costs), docs/IMPORT.md (sources, providers, costs, share, screenshots), docs/MOBILE.md, `.env.example`.

## Handoff after Round 3.2

**Done (2026-10-15):** R0–R6 above. Last code push is green: lint, typecheck, core 385 / mobile 60 / web 200, build, full e2e 69, expo-doctor 21/21, iOS + Android export. No APK was built (no pipeline changes this round). The 1.0.1 APK in `~/Downloads` predates this round.

**Open items for the owner:**
- [ ] **New dev build on the iPhone** (the "Custom sound … not found" log means the current one has no sound file). Then check the cooking timer: nothing moves while it counts, Duraklat / +1 dk / Kapat, the "Diğer zamanlayıcılar" strip, and the notification sound with the phone locked.
- [ ] **AlarmKit test build:** `EXPO_PUBLIC_ENABLE_ALARMKIT=1` (README › "iOS: Telefonun saati / AlarmKit"). The Swift has never been compiled. If it fails, build without the flag and send the Xcode error.
- [ ] **iOS OCR (Round 3.3):** in the same dev build, read a Turkish caption from a screenshot; the letters should survive. If the build fails in `AnvTextRecognitionModule.swift`, build with `ANV_IOS_TR_OCR=0`.
- [ ] **Android build** (dev build or the next APK): "Telefonun saatinde kur" on a running timer, sharing a reel from Instagram → "Akşama ne var?", and "Ekran görüntüsünden oku" with two screenshots of a long caption.
- [ ] **iOS share extension:** only if wanted, build with `ANV_IOS_SHARE_EXTENSION=1` (needs a paid Apple team; EAS registers the App Group).
- [ ] **AI provider:** production still runs Gemini → Claude (unset `AI_PROVIDER`). To use Claude only, set `ANTHROPIC_API_KEY` and `AI_PROVIDER=anthropic` on Vercel and redeploy (≈ $0.0005 per import).
- [ ] Still open from 3.1: back up the release keystore + `AKSAMA_UPLOAD_*`; decide the package name.
- An untracked root `tsconfig.json` (`extends: expo/tsconfig.base`, created 2026-10-15 05:14, probably by an `expo` command run at the repo root) was left alone. Delete it unless you made it.

## Round 3.3

Spec: `PROMPT-v3.3.md` (Turkish letters in iOS screenshot OCR).

- [x] T1. OCR language config: local module `modules/anv-text-recognition` (upstream expo-text-extractor Swift + `tr-TR`/`en-US` filtered by the device's supported list, accurate, language correction), linked unless `ANV_IOS_TR_OCR=0` (`plugins/withTurkishOcr.js`, checked with the autolinking resolver). Android unchanged (ML Kit reads Turkish). **Not compiled yet** (no Xcode).
- [x] T2. `textOrigin: "ocr"` from the phone; `OCR_RULE` in the LLM system prompt only for OCR text.
- [x] T3. `restoreDiacritics` (core `domain/import/diacritics.ts`) before the rule parser for OCR text; fixture `tests/fixtures/ocr/01-kuru-fasulye-*`, ambiguous-word and English tests.

## Round 3.4 (branch `round-3.3-catalog`)

Spec: `PROMPT-v3.4.md` (+ the owner's answers). Recipes are generated by `scripts/generate-recipes.ts`, run by the owner; this session writes the tooling, the dish list, the converted 100 and a ~10-dish sample.

- [x] K1. Schema (`packages/core/src/recipes/schema.ts`): the spec's shape + `prepAhead`, `freezerItem`; ingredient catalog keyed by `pantryKey` with EN names and aisles, extended for 1,000 dishes.
- [x] K2. `dish-list.json`: 1,000 unique dishes, exact matrix, the 100 built-ins marked `existing`, stable UUIDs.
- [x] K3. Validator (`scripts/validate-recipes.ts`, also run from vitest).
- [x] K4. `scripts/convert-seed.ts` → the 100 built-ins in the new shape.
- [x] K5. `scripts/generate-recipes.ts` (gemini | anthropic batches, resumable, `failed.json`, fills missing fields for `existing`).
- [ ] K6. Sample: ~10 dishes, 2 shown to the owner. **Blocked: no API key on this machine** (see Sabah notu).
- [x] K7. App: catalog loader, "Tarif kaldırıldı", cuisine + category filters (web + mobile), substitute notes, household substitute setting → shopping list, leftover defaults.
- [x] K8. `scripts/export-supabase-seed.ts`, README, all checks, merge.

Checks on the branch (2026-10-15, after K8): lint ✓, typecheck ✓, unit tests core 402 / mobile 63 / web 201 ✓, build ✓, browser suite 69 ✓, expo-doctor 21/21 ✓, iOS + Android bundle export ✓. `npm run recipes:validate -- --partial` → OK, 100 / 1,000 (the converted built-ins; descriptions pending). Branch `round-3.3-catalog` pushed, **not merged**.

## In progress

- **K6, the ~10-dish sample, is not done:** `generate-recipes.ts` needs `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`), and neither is on this machine (`apps/web/.env.local` doesn't exist). The Vercel CLI is logged in here, but pulling production secrets with it wasn't asked for, so I didn't. The pipeline itself was run end to end against a local mock of Gemini's API (6 dishes, one broken answer retried with the validator's feedback, files written and validated, the rerun skipped them); the mock recipes were removed afterwards.
- Nothing else in Round 3.4 is open in code. The catalog has the 100 converted built-ins; 900 recipes and the 100 descriptions wait for the generator.

## Sabah notu

Günaydın. Katalog dalı hazır: `round-3.3-catalog` (push'landı, `main`'e birleştirilmedi). Tüm kontroller yeşil. Eksik tek şey 10 tariflik örnek, çünkü bu makinede API anahtarı yok.

1. Anahtarı koy: `echo 'GEMINI_API_KEY=…' >> apps/web/.env.local` (bu dosya git'e girmez).
2. Örnek: `npm run recipes:generate -- --only iskembe-corbasi,roka-salatasi,patlican-piyazi,baklava,spagetti-bolonez,tiramisu,patatas-bravas,tavuk-tikka-masala,nasi-goreng,fish-and-chips`. Mutfak ve kategoriler karışık. Sonra iki tanesine bak, ör. `packages/core/data/recipes/turkish/soup-1.json` içinde `iskembe-corbasi` ve `italian/dessert.json` içinde `tiramisu`. Ya da bana "örnekleri göster" de, ben açayım.
3. Beğenmezsen: üslup kuralları `packages/core/src/recipes/generate.ts` › `systemPrompt()` içinde. Değiştir, örnek tarifleri sil, tekrar çalıştır.
4. Beğenirsen: `npm run recipes:generate` (yaklaşık 180 istek; kota biterse yarın aynı komutla devam eder), sonra `npm run recipes:generate -- --fill` (100 hazır tarifin açıklamaları), sonra `npm run recipes:validate` (argümansız: 1.000'in tamamı olmalı).
   - Claude ile istersen: `GEN_PROVIDER=anthropic` + `ANTHROPIC_API_KEY`. Haiku 5.5 toplu iş, yaklaşık $0.60–0.90.
5. `failed.json` dolarsa, çoğu bilinmeyen malzeme demektir. `packages/core/src/data/seed/pantry.ts`'e ekle, tekrar çalıştır.
6. Bitince kontrolleri çalıştırıp dalı `main`'e birleştir. Birleştirme mesajına `recipes:validate` sayılarını yaz. Her `main` push'u production'a gider.

## Round 3.4 — full catalog run (Haiku subagents)

Owner's PRISM (2026-10-15): finish the 1,000 recipes with Haiku subagents (no API key), merge `round-3.3-catalog` into `main` only when everything is green, then tidy the repo root on `chore/tidy-root`. The sample of record is sample-H (merged; the sample branches are deleted). There is no secret in git history (checked: no `.env*` ever committed, no key-like strings).

Workflow (reusable): `packages/core/scripts/agent-batch.ts` + `packages/core/data/recipes/agent/BRIEF.md` (compact style guide + pantry) + the state file `packages/core/data/recipes/.gen-state.json` (committed; written only by the orchestrator). One batch = one agent = one catalog file, ≤ 10 dishes; at most 4 agents at once, never two on the same file. An agent writes its staging file and runs `agent-batch.ts run <batch> <staged>` (places what passes, lists what doesn't); the orchestrator then runs `record <batch> <tokens>`.

## Done (2026-10-18)

- Catalog complete: `npm run recipes:validate` (no args) → **1000 / 1000**, OK. 115 batches (107 generate, 2 retry, 6 fill), agent tokens **9,340,092** (g105 recovered after the interrupted session; its token count was lost → recorded as 0).
- Recovery after the accidental stop (2026-10-16): g105 was `running` but its agent had already placed 3/4 (results file present, catalog JSON valid) → recorded instead of reset, committed, pushed (14 unpushed commits went up with it). Its failed dish `full-english` (bare "sausages… bacon" in the last step) passed in retry r002.
- Tests updated for the full catalog (100 → 1000 recipes, 200 soups; built-ins now have descriptions); expo 57.0.30 / expo-router 57.0.28 (expo-doctor patch drift since 10-15).
- Checks: lint ✓, typecheck ✓, core 403 / mobile 63 / web 201 ✓, build ✓, Playwright 69 passed / 11 skipped ✓, expo-doctor 21/21 ✓, iOS + Android export ✓.

**Resume procedure (reusable, for future catalog runs):** from `packages/core`: (1) for every `running` batch: if `data/recipes/agent/results/<batch>.json` exists, `record <batch> 0` (its recipes are already placed and valid); otherwise `reset-running`; (2) `npm run recipes:validate -- --partial` must be OK; a broken catalog file → `git checkout -- <file>` and set its batches back to pending; (3) commit + push; (4) `status`, then the `next 4` loop, `plan-retry`, `plan-fill`, full validate, checks.

## Chore: tidy root (branch `chore/tidy-root`, 2026-10-18)

- Nothing tracked had to be untracked: no build output, `node_modules`, `.env*` (only `apps/web/.env.example`), logs, caches, PGlite data or generator scratch was in git. `.gitignore` now also covers `packages/core/data/recipes/failed.json`, `.anthropic-batch.json`, `*.log`, `*.tmp`, editor folders.
- Moved with `git mv`: `PROMPT.md` → `docs/prompts/PROMPT-v1.md`, `PROMPT-v*.md` → `docs/prompts/`, `PROGRESS.md` / `DECISIONS.md` / `BACKLOG.md` / `DEMO.md` → `docs/`. References updated in `CLAUDE.md`, `README.md`, `apps/web/src/lib/themeBoot.ts`. Older entries in this log still name the files by their old root paths (history, left as written).
- Kept on purpose (used by code/build or the documented workflow): `design/`, `supabase/`, `apps/mobile/modules/*/ios/` (native module source), `packages/core/data/recipes/agent/BRIEF*.md` + `.gen-state.json` (the reusable catalog workflow).
- Ambiguous, not touched: `apps/web/AGENTS.md`, `apps/mobile/AGENTS.md` (framework notes for agents), `design/canvas.json`.
- Checks on the branch: lint ✓, typecheck ✓, core 403 / mobile 63 / web 201 ✓, build ✓, Playwright 69 passed / 11 skipped ✓, expo-doctor 21/21 ✓, iOS + Android export ✓, `recipes:validate` 1000/1000 ✓.

## Sabah notu

Günaydın. Katalog bitti ve yayında.

- **Tarifler:** `npm run recipes:validate` → **1000 / 1000**, OK (900 Haiku ajanlarının yazdığı yeni tarif + açıklaması eklenmiş 100 hazır tarif). 115 parti (107 üretim, 2 tekrar, 6 açıklama), ajanların toplam token kullanımı **9.340.092**.
- **Kesinti:** Oturum yarıda kapandığında g105 partisi bitmiş ama kaydedilmemişti (3/4 tarif geçerli, dosyada). Yeniden üretmedim, kaydettim; bozuk dosya yoktu. Kalan `full-english` tarifi, son adımdaki çıplak "sausages… bacon" yüzünden domuz kontrolüne takılmıştı. r002'de "dana sosis / dana füme et" olarak düzeltildi. Gönderilmemiş 14 commit de push'landı.
- **Testler:** Bazı testler hâlâ "100 tarif" bekliyordu. Bunları 1000 tarif ve 200 çorbaya göre güncelledim; hazır tarifler de artık açıklama taşıyor. expo-doctor iki yama sürümü uyarısı verdi, `expo` 57.0.30 ve `expo-router` 57.0.28'e yükselttim.
- **`main`:** `round-3.3-catalog` birleştirildi (`ba54f0f`), production deploy `success`, site 200. Katalog dalı silindi (yerelde ve GitHub'da).
- **Kök temizliği (`chore/tidy-root`):** Git'ten çıkarılması gereken dosya yoktu. `.gitignore` biraz genişledi. Prompt'lar `docs/prompts/`'a taşındı (`PROMPT.md` → `PROMPT-v1.md`). PROGRESS / DECISIONS / BACKLOG / DEMO `docs/`'a taşındı. CLAUDE.md ve README güncellendi; yeni round prompt'ları `docs/prompts/`'a gidecek. Tüm kontroller yeşil, `main`'e birleştirildi.
- **Sana kalan:** `apps/web/AGENTS.md`, `apps/mobile/AGENTS.md` ve `design/canvas.json` dosyalarına dokunmadım. Kalsın mı, sen karar ver. 3.2'den açık kalan maddeler "Handoff after Round 3.2" bölümünde duruyor. iOS OCR modülü (3.3) hâlâ Xcode'da derlenmedi.

## Round 3.5 — category-aware drag & drop · "Evde ne var?" · auth UI · audit (2026-10-24)

Spec: `docs/prompts/PROMPT-v3.5.md` (local only). All work on `main`.

- [x] 1. Category-locked drag & drop. Core `domain/placement.ts`: `slotForRecipe` (category, then course; stubs and breakfast/one-plate dishes without a category have none), pure `dropOnDay` / `moveToDay`, displacement (from matches → back to matches as "returned"; added by hand → leaves the day, stays in recipes; moving a planned dish swaps), `dropMessage`. New `tatli` slot. Web board: the whole day is the drop target, the valid slot glows and the others step back, snap + back-to-matches motion (reduced-motion aware), a "Tarifler" panel to drag any recipe, Enter/click opens Güne ekle. "Güne ekle" on web Tarifler and the recipe page; phone: long-press → Güne ekle → day (plus an accessibility action). A recipe without a category asks once and saves it as `category`.
- [x] 2. "Evde ne var?". Pantry rows gain `status` (have/low) and `checkedAt`; new `pantryAnswers` table; migration v11 (nothing to convert). Onboarding step after the dishes (skippable); pantry screen (web `/evde`, phone `evde`), grouped by aisle, edit, az kaldı, "Son güncelleme". Decks rank what's at home higher (`coverageRank`), pickers sort by coverage, az kaldı stays on the list. Reminders: core `domain/pantryReminders.ts` (week start Monday 10:00; a pantry day's evening before 20:00, then the morning of 08:30 if unanswered; answering is household-wide). Phone: reconciled local notifications (`pantry:` ids). Web: in-app banner on the main screens + a browser notification only when permission was granted and the tab is hidden. Ayarlar › Hatırlatmalar (on by default).
- [x] 3. Sign-in buttons (Google / Apple / e-posta) as "Yakında", behind `NEXT_PUBLIC_AUTH_PROVIDERS_UI` / `EXPO_PUBLIC_AUTH_PROVIDERS_UI` (on unless 0); "Giriş yapmadan devam et" is the local flow.
- [x] 4. Audit. Web crawled at 1440 and 390 px in Turkish and English (sample household and a fresh account): console errors, failed requests, overflow, raw keys, Turkish in English, axe, screenshots reviewed by eye. Phone: every screen rendered in both languages under jest (crashes, raw keys, Turkish in English, unlabelled buttons). No console errors, no axe violations. Nine issues filed and fixed: #2 quick check squeezed on phones, #3 week check dead end, #4 banner long names / over forms, #5 "Elle eklendi" in English, #6 untitled import name in English, #7 tags hint and tag field in English, #8 tab title in English, #9 unnamed "Az kaldı" toggles, #10 Tarifler rendering 1,000 cards.

Notes for the owner:
- Next.js 16.4.0 prints a "known security vulnerability" notice and stops `next build` / `next dev` once per run in this environment (a retry continues). Upgrading Next was out of this round's scope; worth doing separately (`next upgrade`).
- Phone notifications for reminders were tested against the expo-notifications mock only (no device here). On a device: allow notifications at the end of the pantry onboarding step, plan a dish using something at home for tomorrow, and check the 20:00 / 08:30 notifications.
- `expo-sharing` 57.0.24 offers a config plugin; `expo install --fix` added it to app.json, which I reverted (with no options it does nothing, and expo-doctor is 21/21 without it).

## Self-host round — own Supabase on Oracle/Coolify (2026-12-15, branch `deploy/self-host`)

Spec: `docs/prompts/PROMPT-v3.6-selfhost.md` (local only). Vercel is untouched and still serves production.

- [x] 0. Recon. **The app is still localStorage-only** (no `@supabase` dependency, no Supabase env vars; it reads only `AI_PROVIDER`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `YOUTUBE_API_KEY`, `NEXT_PUBLIC_AUTH_PROVIDERS_UI`). No auth provider is live (the buttons are "Yakında"). Schema: `supabase/migrations/20261114000100_aksama_schema.sql` (+ `supabase/tests/rls_scenarios.sql`). The `aksama` schema on the shared "selfhost" instance holds no data (every table 0 rows, 0 auth users, 0 images), so there was nothing to migrate. Server: Ubuntu 24.04 aarch64, 2 vCPU, 12 GB RAM (8.4 GB available before), 4 GB swap. Coolify 4.7.10.
- [x] 1. Server check. 80/443 answer from outside (80 → 301, 443 → Traefik); host iptables INPUT accepts 80/443, persisted in `/etc/iptables/rules.v4`. Nothing changed. `aksama-ne-var` and `aksama-ne-var-db` `.mustafalieren.tr` resolve to 158.180.42.168 (wildcard).
- [x] 2. New Supabase. Coolify project `aksama-ne-var` (uuid `6t0agrtr2pkudeulygtcpezh`), service `aksama-ne-var` (uuid `ecusxrszko6g08fert1sgfdo`), created through the API. Current Coolify template: Envoy gateway (not Kong), Postgres 17.11; all 14 images have linux/arm64 manifests. API at https://aksama-ne-var-db.mustafalieren.tr (Let's Encrypt, valid until 2027-03-15). Studio sits behind Envoy basic auth on the same host (401 without credentials). `GOTRUE_SITE_URL=https://aksama-ne-var.mustafalieren.tr`, `ADDITIONAL_REDIRECT_URLS=https://aksama-ne-var.mustafalieren.tr/**,aksamanevar://**`, `PGRST_DB_SCHEMAS=public,graphql_public,aksama`. Backup: `/etc/cron.d/aksama-ne-var-backup` runs `/usr/local/bin/aksama-ne-var-backup.sh` at 04:15 UTC → `pg_dump -Fc` to `/var/backups/aksama-ne-var/`, keeps 7 days, logs to `/var/log/aksama-ne-var-backup.log` (first run OK, 524 KB).
- [x] 3. Database. Migration applied in one transaction (`psql -1`). RLS is on for all 19 `aksama` tables (each has policies); `rls_scenarios.sql` 18/18 PASS on the new instance. Anon reads `recipes` (empty), gets 401 on `households`. **Seed not loaded**; phase 3 STOP for the data layer: the app has no Supabase data layer yet (see "Next round").
- [x] 4. App deploy (owner's OK on 2026-12-15 to ship the localStorage app as it is). Coolify app `aksama-ne-var-web` (uuid `wmmuy1jut2h6pzu703kdmrlb`), public repo, branch `main`, root `Dockerfile` (Node 24 alpine, `npm ci` for web + core only, Next standalone through `NEXT_OUTPUT=standalone`; Vercel doesn't set it). https://aksama-ne-var.mustafalieren.tr, Let's Encrypt, http → 301 https. Health check host is `127.0.0.1`, because Coolify's default `localhost` resolves to `::1` on alpine and the server listens on IPv4 only, which made the first deploy fail. Env: `GEMINI_API_KEY` (runtime only). Auto-deploy: GitHub webhook 725502456 → `panel.mustafalieren.tr/webhooks/source/github/events/manual`; the secret is in `.secrets/self-host.env`.
- [~] 5. Verify. Done: HTTPS, no `http:` requests, no console errors (Chromium on /, /tarifler, /evde), /api/import with Gemini works on the live site. Waits for the adapter round: sign-up / sign-in, household join across two sessions (the app has no backend auth yet).

RAM: used 3.5 → 5.1 GB, available 8.4 → 6.8 GB, the new stack ≈ 1.7 GB; swap 293 → 406 MB. Disk: 61 % → 83 % (8.3 GB free): the new images are ~11 GB. The "selfhost" Supabase stays 13/13 healthy; adisyon 200.

Secrets: Coolify env of the service, plus local `.secrets/self-host.env` (gitignored, mode 600): URL, anon / service-role keys, JWT secret, Postgres password, Studio user/password. `.env.deploy` (gitignored) holds `COOLIFY_URL` (SSH tunnel `ssh -f -N -L 18000:127.0.0.1:8000 ubuntu@158.180.42.168`) and `COOLIFY_TOKEN`.

### Next round (Supabase data layer), what it needs
- `docs/SUPABASE_ADAPTER_PLAN.md` §1–§7, pointed at this instance: `NEXT_PUBLIC_SUPABASE_URL=https://aksama-ne-var-db.mustafalieren.tr` + the anon key. Auth here is the instance's own `auth.users` (not shared with adisyon any more), so a `profiles` trigger on `auth.users` is safe.
- `packages/core/scripts/seed-supabase.ts`: map `builtinRecipes` into `aksama.recipes` / `recipe_translations` (the existing `export-supabase-seed.ts` writes a different, flat layout into `public`, so it can't be loaded as is). The row shape belongs to the adapter's snake↔camel mapper, so write both together.
- SMTP (`SMTP_*` on the service) before e-mail sign-up; until then `ENABLE_EMAIL_AUTOCONFIRM` stays false. `ENABLE_PHONE_SIGNUP` is the template default (on) with no SMS provider; turn it off when auth ships.
- Then phase 4: Coolify app from GitHub, `apps/web`, domain `aksama-ne-var.mustafalieren.tr`, GitHub webhook for auto-deploy; and phase 5.

## Round 3.7 — portions · mobile design check · admin panel · scaling labels (2026-12-25)

Spec: `docs/prompts/PROMPT-v3.7.md` (local only). Machine-readable state: `docs/ROUND-STATE.json`.

### Phase 0 — recon

- **Database case: B.** The app's own Supabase is up (schema `aksama`, 0 users, 0 rows in every table, checked 2026-12-25) and nothing in `apps/` talks to it; all data is in localStorage / AsyncStorage. So this round builds only owner login, ledger, catalog additions and the anonymous recipe-suggestion endpoint. No user login, no household sync.
- **Fetch-cache that filled the disk: whattowatch, not this app.** `/app/apps/web/.next/cache` in this app's container is 8 KB after 9 days of uptime; whattowatch's web container had grown to 2 GB again since its deploy on 24 Dec and has the cleanup cron. Nothing to fix here.
- Server disk 53 % used (limit for pushing: 80 %). Live site 200.
- **DB backups stopped on 23 Dec:** the last good dump is `aksama-ne-var-2026-12-22_0415.dump`; 23 and 24 Dec left 0-byte `.tmp` files (disk full, Postgres down). A fresh dump is taken before the phase 3 migration.
- Baseline on `55ddbfb`: lint, typecheck, build green; core 454, web 201 pass; mobile 76/77: `placement.test.tsx` "puts a dessert…" hits Jest's 5 s limit. e2e: see below.
- This machine: no Docker, Podman, psql or Supabase CLI (RLS tests need an in-process Postgres); Android SDK with an `anv35` emulator and KVM is present; not a Mac; `eas` is not installed.
- Uncommitted files from earlier sessions (`CLAUDE.md`, `HANDOFF.md`, `.claude/`, `.gitattributes`, `graphify-out/`) are left alone: the owner hasn't decided whether they belong in git.

**Plan:** 1 core scaling module → servings model → both apps → living alone. 2 emulator pass with issues. 3 additive migration, `/admin`, suggestions, catalog additions. Gate. 4 labels.

## In progress

- Phase 1, branch `round-3.7/phase-1-portions`.
