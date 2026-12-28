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

**Where I found it (2026-10-14):** working tree clean, no stash. `main` was one commit ahead of `origin/main` (759469d, a docs-only `### Phase 1 — portions and living alone

- [x] Core: `domain/scaling.ts`, `domain/portions.ts`, `domain/cookingView.ts`, defaults per pantryKey, migration v12, unrounded list sums, batch timers, English durations.
- [x] Web and phone: people stepper on the recipe page, tonight's menu, the day sheet and before cooking; the extra to get when more people come; mid-cooking change; step notes (batches, doneness cue, whose amounts); "Yarına da kalsın"; settings and onboarding size; Seçtiklerim for one person; servings question on import.
- [x] Placement / pantry test timeout root-caused and fixed (cold Jest cache, see DECISIONS).
- [x] Merged `6abbb67`, deployed, live site 200. Checks: core 500, web 209, mobile 84, e2e 108 passed / 18 skipped, expo-doctor 21/21, iOS + Android exports.

### Phase 3 — owner's admin panel

- [x] Migration `20261225000100_owner_admin.sql` (additive, RLS on all four tables); backup `pre-admin-20261225.dump` on the server first; applied to the live database; `supabase/tests/admin_rls_scenarios.sql` 27/27 there (rolled back).
- [x] Owner access: secret sign-in address, 404 for everyone else, `scripts/create-owner.mjs`.
- [x] Ledger with months, platform filter, CSV; stores shown as "Bağlı değil".
- [x] Permission question, settings switch, withdrawal, offline outbox (web + phone); privacy page.
- [x] Suggested recipes, catalog editor (AI draft or by hand), scheduling; `GET /api/catalog` for web and phone.
- [x] Coolify runtime settings SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_LOGIN_KEY (also in `.secrets/self-host.env`).
- [x] Merged `562a85f`, deployed, live site 200; `/admin` 404 for strangers. Checks: core 531, web 244, mobile 87, e2e 118 passed / 18 skipped, expo-doctor 21/21, iOS + Android exports. One real AI draft (Gemini) was valid first time. **Gate open:** phases 1–3 merged.

### Phase 4 — labels for the 1,000 recipes

- [x] Validator first (`recipes/scalingValidate.ts`, complete mode), label files `packages/core/data/scaling/{cuisine}/{category}.json` with a hash of each recipe's text, tool `packages/core/scripts/scaling-batch.ts`, brief `packages/core/data/scaling/agent/BRIEF.md`.
- [x] Pilot of 20 read in full: 2 corrected (omelette batches, lasagne minimum), brief sharpened.
- [x] 49 more batches with Haiku subagents, 4 at a time: 1,000 merged, 0 failed, none left on defaults. 4.41 M subagent tokens.
- [x] Read afterwards: every "per piece" mark, every note-only step where both languages state an amount, every minimum, and 30 random recipes at 1 and 6 people. Corrected by hand: 5 counts that grow with the people, 15 unmarked oil amounts, 20 needless notes, 29 packets of yeast / baking powder, minimums that were too high for about 30 oven dishes.
- [x] `tests/unit/recipes/scalingLabels.test.ts` keeps labels and recipes in step: changing a recipe's text fails the test until it is labelled again (`scaling-batch.ts retry <NEW> <slug…>`).
- [x] Merged `81bec6c`, deployed, live site 200; two labelled recipes opened and scaled on the live site. Checks: core 534, web 244, mobile 87, e2e 118 passed / 18 skipped, expo-doctor 21/21, iOS + Android exports.

## Round 3.8 — recipe from a video, paid by an ad or a subscription

Spec: PROMPT-v3.8.md (local only). How it works: `docs/VIDEO-IMPORT.md`. Everything stays switched off.

**Recon (2026-12-25).** Round 3.7 is merged (all phases done, nothing blocked). Database case B: own Supabase live, app data on the device. Import: `/api/import` with platform adapters and Gemini → Claude → rules. Keys in production: `GEMINI_API_KEY` (free tier) only; no `YOUTUBE_API_KEY`, so YouTube gives only titles there. Expo SDK 57, React Native 0.86.3; no ad or purchase library.

**Plan**

- [x] Phase 2 `video-import`: order, cache, credits, limits, budget, cost, switches, callbacks, panel.
  Merged `449b4a7`, live, `/api/import/options` answers all false. Migration applied after the backup `pre-video-20261226.dump`; `video_import_scenarios.sql` 32/32 on the live database. Two requests at once checked on a real Postgres 17.12: 20 at once with one credit give one.
- [x] Phase 3 `video-import-screens`: phone flow and web note, behind the switches. Looked at on the Android emulator with temporary stand-ins (never committed). Two tests that had nothing to do with this fell once and not again: the board's keyboard test (now waits for each announcement) and `cooking.test.tsx` › Başlamadan önce (cause found afterwards: the heading got the focus a moment after it appeared; fixed, 60 runs of 60 pass).
  Merged `942adc4`, live, switches off.
- [x] Phase 4 `monetization/native` (`6c12dc4`): AdMob 17.6.1 and RevenueCat 11.1.1. All checks green, pushed, **not merged**. Android debug build made with both libraries; Google's test ad played in the emulator, the reward arrived, and after a stand-in server confirmed it the recipe opened. Never built for iOS. Set-up guide: `docs/MONETIZATION.md` on that branch.
- [x] Phase 5 quality test: **skipped**, there is no paid Gemini key. Two single calls were made with the local free key: an invented caption with hidden orders in it (ignored by the model), and one public YouTube video to see that the request is accepted (14,555 tokens in, 104 out, $0.0038 at list price, no recipe in the video).

## Round 3.9 — nutrition values · recipes a first-time cook can follow

Spec: PROMPT-v3.9.md (local only). Start commit `74bd281`.

**Recon (2026-12-26).** All checks green on the start commit (core 556, web 306, mobile 113, Playwright 120 passed / 18 skipped, expo-doctor 21/21, both exports). 1,000 recipes use 390 of the 503 pantry keys, in 17 units; the only ingredients without an amount are salt, spices, water and ice. The catalog is bundled: on the web as one 4.10 MB chunk, on the phone inside the 10.6 MB (iOS) / 10.8 MB (Android) bundle. Scaling labels sit next to it with a hash of the recipe text; recipes published from the admin panel arrive through `/api/catalog` and are kept on the device.

**Plan**

- [x] Phase 1 `nutrition`: USDA extract, a map for every pantry key, the calculation, recipe screen, setting, admin editor, checks of the results.
- [x] Phase 2 `guidance-foundation`: schema, per-file loading, cooking mode, glossary, heat guide, safety notes, validator, 3 recipes by hand.
- [x] Gate: both merged, full checks green on that main commit.
- [x] Phase 3 `guidance-content`: Haiku subagents, batch by batch.
- [x] Results. Phase 1 merged `ca772b9`: 999 of 1,000 with values (`docs/NUTRITION.md`). Phase 2 merged `c1a9030`. Phase 3 merged `3ac8b4b`: 993 of 1,000 with guidance, validator clean; 7 without (failed the review twice): `firinda-butun-tavuk`, `karniyarik`, `eggs-benedict`, `sezar-salata`, `sunday-roast`, `fish-pie`, `clam-chowder`.
- [x] 40 random recipes read in full, plus scans over all of them (timers, Turkish endings, rare words, tasting after raw egg). 27.6 M Haiku tokens: 17.3 M writing, 10.3 M reviewing.
- [x] Diff against `74bd281`: 71 recipes and 64 label entries differ, all logged in `docs/DECISIONS.md`; the food safety changes of 25 December are in place.
- [x] Checks on `c28167a` (same code as the merge): core 615, web 315, mobile 115, Playwright 125 passed / 19 skipped, expo-doctor 21/21, iOS + Android exports.
- To repair or add guidance: `npx tsx scripts/guidance-batch.ts` in `packages/core` (`status list`, `put <batch> <slug>`). A changed recipe text makes its guidance stale and the test fails until it is put in again. `agent/staging` is local only.

## Round 3.8 — the owner's list

The morning note of round 3.8, kept because its list is still open.

Videodan tarif özelliği hazır ve `main`'de, ama kapalı. Üç anahtar da kapalı olduğu için kullanıcılar açısından hiçbir şey değişmedi. Reklam ve abonelik kitaplıkları ayrı dalda bekliyor.

**Neler hazır**

| İş | Nerede |
|---|---|
| Sunucu: önce hazır tarif, sonra açıklama, en son video. Haklar, sınırlar, günlük bütçe, maliyet kaydı, panel | `main`, `449b4a7`, yayında |
| Telefon ekranları ve web'deki kısa not | `main`, `942adc4`, yayında |
| Gerçek reklam (AdMob) ve abonelik (RevenueCat), yeni gizlilik metni, kullanım koşulları | `monetization/native`, `6c12dc4`, bütün kontroller yeşil, birleştirilmedi |

Canlı veritabanına yeni tablolar eklendi. Öncesinde yedek alındı: sunucuda `/var/backups/aksama-ne-var/pre-video-20261226.dump`. Coolify'a `IMPORT_DB_TOKEN` eklendi, kopyası `.secrets/self-host.env` içinde.

**Maliyet ve başabaş noktası**

Kalite testi yapılmadı, çünkü ücretli Gemini anahtarı yok. Bu yüzden gerçek bir ortalama maliyet de yok. Eldeki tek ölçüm, içinde tarif olmayan tek bir YouTube videosu: liste fiyatıyla 0,0038 dolar. Tam bir tarif yazdırınca bunun yaklaşık 0,005 dolar olmasını bekliyorum.

50 TL'den %20 KDV ve %15 mağaza payı çıkınca sana yaklaşık 35,4 TL kalır (25 Aralık kuruyla 0,69 dolar).

| Video başına | Abone ayda kaç videoda zarara geçer |
|---|---|
| 0,005 dolar (tahmin) | yaklaşık 135 |
| 0,0134 dolar (3 dakikalık videoda en fazla) | yaklaşık 51 |

Yani 100 videoluk sınırda beklenen durumda kâr kalır, en kötü durumda kalmaz. Açmadan önce kalite testini yapıp sınırı panelden ayarla. Mağaza payı %30 olursa sana kalan 29,2 TL'ye iner.

**Denenmeyenler**
- iOS'ta hiç derlenmedi ve görülmedi.
- Gerçek satın alma, iade ve geri yükleme: mağaza hesabı ister. Sunucu tarafı örnek mesajlarla denendi.
- AdMob'un gerçek onay mesajı: Google'ın test reklamları bu mesajı göndermiyor. Kendi reklam birimin gerekiyor.
- Videodan çıkan tariflerin doğruluğu.

**Hesapsız kullanımın sınırları:** Uygulamada giriş olmadığı için haklar, telefondaki rastgele bir numaraya bağlı. Uygulama silinirse kullanılmamış reklam hakları kaybolur. Abonelik "Satın alımları geri yükle" ile geri gelir ve aynı anda tek telefonda çalışır.

**Senin yapman gerekenler**

Ocak çıkışı için (video özelliğinden bağımsız):
1. Panel hesabını oluştur: `node scripts/create-owner.mjs`. Giriş adresi `.secrets/self-host.env` içinde, `ADMIN_LOGIN_URL` satırında. Anahtarları açmak için de bu hesap gerekli.
2. Apple Developer üyeliği (yıllık ücretli): https://developer.apple.com/programs/enroll/ ve Google Play Console (tek seferlik ücret): https://play.google.com/console/signup
3. Uygulama kimliğini onayla: `tr.mustafalieren.aksamanevar`. İlk mağaza yüklemesinden sonra değişmez.
4. EAS girişi ve ilk derleme:
   ```bash
   cd apps/mobile
   npx eas-cli@latest login
   npx eas-cli@latest init
   npx eas-cli@latest build -p ios --profile simulator
   npx eas-cli@latest build -p ios --profile production
   ```
   `init` proje kimliğini `app.json`'a yazar; onu commit'le.
5. Coolify'da derleme değişkeni olarak `NEXT_PUBLIC_SUPPORT_EMAIL` ekle.
6. Gizlilik metnini oku, sorumlu kişi ya da şirket adını ekle (KVKK). Metni avukat yazmadı.
7. ~~Kararsız kalınan tarifler~~: 24'ü de onayınla düzeltildi (`docs/DECISIONS.md` › "Food safety").
8. Gerçek iPhone'da `docs/APP-STORE.md` listesini dene, TestFlight'a yükle, mağaza sayfasını hazırla.

Videodan tarifi açmak için, bu sırayla. Ayrıntılar `monetization/native` dalında `docs/MONETIZATION.md` içinde:

9. YouTube anahtarı al: https://console.cloud.google.com/apis/library/youtube.googleapis.com. Faturalı bir projeden Gemini anahtarı al: https://aistudio.google.com/apikey. Coolify'a `YOUTUBE_API_KEY` ve `GEMINI_PAID_API_KEY` olarak ekle. `YOUTUBE_API_KEY` bugünkü ücretsiz içe aktarmayı da iyileştirir: şu an YouTube'dan yalnızca başlık geliyor.
10. Kalite testini iste: ücretli anahtar gelince 10 videoyla ölçerim (en fazla 0,50 dolar).
11. AdMob hesabı aç (https://admob.google.com), iki uygulama ve iki ödüllü reklam birimi oluştur. "IDFA message" oluşturma.
12. App Store Connect'te ücretli uygulama sözleşmesini, banka ve vergi formlarını tamamla. İki mağazada da aylık abonelik ürününü oluştur. %15 pay için başvur: https://developer.apple.com/app-store/small-business-program/
13. RevenueCat hesabı aç (https://app.revenuecat.com), ürünleri ve webhook'u bağla. Kalan üç değişkeni Coolify'a ekle: `ADMOB_REWARDED_AD_UNITS`, `REVENUECAT_WEBHOOK_SECRET`, `SUBSCRIPTION_PRODUCT_IDS`.
14. Yeni gizlilik metnini ve kullanım koşullarını oku, sonra dalı birleştir:
    ```bash
    git checkout main && git pull
    git merge --no-ff monetization/native
    npm install && npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e
    git push origin main
    ```
15. AdMob ve RevenueCat kimliklerini EAS'a ekle, yeni derleme al, sandbox listesini dene (`docs/MONETIZATION.md`, 6. ve 7. adım).
16. Panel › Videodan tarif: "Kurulum" satırlarının hepsi "Hazır" olunca anahtarları aç. Kapatmak da aynı yerden, saniyeler içinde geçerli olur.

**Bilgin olsun:** (25 Aralık notu; 26 Aralık'ta %51.) Sunucu diski %74 dolu. En çok yer kaplayan, bu uygulama değil whattowatch'ın TMDB önbelleği (5,7 GB, günde yaklaşık 3 GB büyüyor). Bu uygulamanın derleme artıkları azaltıldı. %80'i geçerse yeni sürüm göndermeden önce yer açmak gerekir. 23 ve 24 Aralık veritabanı yedekleri boş, 25 Aralık yedeği sağlam.

## Round 3.9 — the morning note of 26 December

Kept for its figures. Its owner's list is replaced by the one at the end.

Tur bitti: üç bölüm de `main`'de. Tariflerde artık porsiyon başına besin değeri var. 993 tarifte, ilk kez yemek yapan birinin izleyebileceği adım adım açıklamalar da var.

| Bölüm | Birleştirme |
|---|---|
| Besin değerleri | `ca772b9` |
| Rehberin ekranları, sözlük, güvenlik notları, doğrulayıcı | `c1a9030` |
| 993 tarifin rehberi (TR + EN) ve 71 tarif düzeltmesi | `3ac8b4b` |

**Önce şuna bak: Next.js güvenlik güncellemesi.** Yayındaki sürüm 16.4.0. `npm audit`, 16.4.4 dahil bu sürümler için kritik açıklar bildiriyor: ikisi sunucuda kod çalıştırmaya izin verebiliyor (GHSA-2464-fhr4-w9xw, GHSA-673q-mjm6-r5xr). Uygulamanın bunlardan gerçekten etkilenip etkilenmediğini incelemedim. Bu turun konusu olmadığı için sürüme dokunmadım.

**Besin değerleri**
- 999 tarifte değer var. Sayıların hepsini kod, USDA verisinden hesaplıyor.
- Değeri olmayan tek tarif `kelle-paca-corbasi`: kelle eti ve kuzu paça USDA'da yok.
- 104 malzeme en yakın benzeriyle hesaplandı. Ekran bunu söylüyor, liste `docs/NUTRITION.md` içinde.
- 15 yemeği yayımlanmış bir listeyle karşılaştırdım. 4'ü yakın çıktı: taze fasulye, hünkâr beğendi, sütlaç, piyaz. Diğer 11'inde fark %30'dan büyük; humus dışında hepsinde bizim porsiyon daha büyük. Örnekler: mercimek çorbası 303 (liste 151), karnıyarık 476 (218), baklava 862 (425).
- Bazı tatlı ve böreklerde "4 kişilik" az görünüyor: künefe 1.205, paçanga böreği 1.306, fındıklı kurabiye 1.036 kcal. Hesap doğru, kişi sayısı düşük olabilir.

**Rehber**
- 7 tarif denetimden iki kez geçemedi, kural gereği rehbersiz kaldı: `firinda-butun-tavuk`, `karniyarik`, `eggs-benedict`, `sezar-salata`, `sunday-roast`, `fish-pie`, `clam-chowder`. Eskisi gibi çalışıyorlar. Her birindeki kusur bir iki satırlık.
- Yazan ve denetleyen Haiku'ydu: 27,6 milyon token (17,3 yazım, 10,3 denetim).
- Rastgele 40 tarifi baştan sona okudum, kalanını otomatik taramalarla kontrol ettim. Yani her cümle benim gözümden geçmedi, tek tük dil hatası kalmış olabilir.

| Boyut | Önce | Sonra |
|---|---|---|
| iOS kod paketi | 10,6 MB | 15,7 MB |
| Android kod paketi | 10,8 MB | 16,0 MB |
| Web'de en büyük dosya | 4,10 MB | 4,10 MB |
| Web'deki dosyaların toplamı | 5,8 MB | 10,1 MB |

Web'de rehber baştan inmiyor, yalnızca açılan tarifin bulunduğu küçük dosya iniyor.

**Tarif hataları**
- 71 tarifte küçük hatalar düzeltildi: listede olmayan yağ, hiç kullanılmayan malzeme, eksik adım, yazım. Tam liste `docs/DECISIONS.md` içinde. Başlangıçla karşılaştırdım: başka hiçbir tarif değişmedi, gıda güvenliği düzeltmeleri yerinde.
- Senin kararını bekleyen iki tarif var: `kabakli-borek` ve `pirasali-borek`, çiğ yumurta girdikten sonra "tadına bak" diyor. Önerim: tuz yumurtadan önce ayarlansın. Rehberleri zaten öyle anlatıyor.

**Ekranda gördüklerim:** Web'de hazırlık ve adım ekranları (telefon ve masaüstü, açık ve koyu, büyük yazı) ile besin bölümü. Android emülatöründe İngilizce hazırlık ve adım ekranı, büyük yazıyla da.

**Görmediklerim:** iOS'un hiçbir ekranı, telefonda Türkçe rehber, telefonda sözlük kelimesine dokunmak. Hiçbir tarif gerçekten pişirilmedi.

**Senin yapman gerekenler**
1. Next.js güncellemesi için onay ver. Küçük bir iş olarak yapıp bütün kontrollerden geçiririm.
2. Şu 5 tarifi pişir ya da yemek bilmeyen birine ver, takıldığı yeri not et: menemen (kolay), mercimek çorbası (kolay), tavuk sote (kolay, çiğ tavuk), İzmir köfte (orta), etli yaprak sarma (zor).
3. İki böreğin tuz cümlesi için karar ver.
4. Yukarıdaki tatlı ve böreklerin kişi sayısına bak. Kaç olması gerektiğini söylersen düzeltirim.
5. İstersen rehbersiz 7 tarifi onarmamı söyle.
6. Telefonda bir tarifi Türkçe aç, altı çizili bir kelimeye dokun.
7. Önceki turdan kalan işler (panel hesabı, mağaza hesapları, videodan tarif anahtarları) duruyor: yukarıda "Round 3.8 — the owner's list".

## Round 3.10 — a painted picture for every recipe (27 December 2026)

- **All 1,000 catalog recipes have a picture**, drawn by code in Blender and painted over by a brush filter: 60 templates, no image AI, no paid service. 800 px 49.2 MB + 400 px 15.6 MB = 64.9 MB (65 KB a pair). Nothing is in git; everything is in `~/aksama-gorsel/` on the owner's computer.
- Every contact sheet was looked at; 88 pictures were corrected and drawn again. **20 are still weak** and listed with the reason in `tools/recipe-images/weak.txt`; they come first on the preview page `~/aksama-gorsel/onizleme/index.html`.
- **App:** web and phone show the picture in lists, cards and at the top of a recipe when `NEXT_PUBLIC_RECIPE_IMAGE_BASE` / `EXPO_PUBLIC_RECIPE_IMAGE_BASE` is set. Without it, or when a picture is missing, everything looks as before.
- **Checks:** lint, typecheck, unit (core 618, web 319, mobile 120), build, Playwright 125 passed / 19 skipped, expo-doctor 21/21, both exports. Looked at: web at 390 px (light, dark) and 1440 px; Android emulator with pictures, from its disk cache, and with the picture server off. **Not tested:** iPhone, a real phone, a slow connection by eye, the real server.
- How it works, how to change a picture, and hosting: `docs/RECIPE-IMAGES.md`. Choices: `docs/DECISIONS.md` › Round 3.10.

**Live:** the owner looked and said yes on 27 December. 2,000 files are in the public bucket `catalog-images/v1` of the app's Supabase; the web reads them through the Coolify build variable `NEXT_PUBLIC_RECIPE_IMAGE_BASE`. To take them away: empty the variable and deploy.

**Still open:** the phone shows them only after a new build (`eas.json` has the address); the 20 weak pictures; the masters exist only on the owner's computer.

### Second look at the pictures (28 December 2026, branch `recipe-images-2`, not live yet)

The owner found the bean dishes odd. The cause was in the stew template: the pieces lay on a flat red disc instead of in the sauce. Now they lie at different depths, take on some of the sauce's colour and fill the dish; tomatoes, green beans, potatoes and fish have cooked versions (`redo.py`). The 20 weak pictures were modelled again. All redrawn pictures were looked at; two are still listed in `weak.txt`. Compare old and new: `~/aksama-gorsel/onizleme/karsilastir.html`; the first set is kept in `~/aksama-gorsel/out-v1/`.

To publish: upload to a new folder (`upload.py … --folder v2 --confirm`), change `v1` to `v2` in the Coolify variable and in `eas.json`, deploy. `v1` stays for going back.

## In progress

Nothing. Round 3.9 and the follow-ups of 27 December are merged; `monetization/native` stays unmerged on purpose.

## Sabah notu

27 Aralık: güvenlik güncellemesi ve tarif düzeltmeleri bitti.

- **Next.js 16.4.0 → 16.5.3, sharp 0.35.5 → 0.35.6.** Uygulama iki kritik açıktan etkilenmiyordu: `use cache` hiç kullanılmıyor, konteyner de Alpine (açık glibc ister). Sunucuda şüpheli süreç, cron ya da konteyner bulunmadı.
- **Rehber artık 1.000 tarifin hepsinde var.** Kalan 7 tarif onarıldı, aynı doğrulayıcıdan ve yeni bir denetimden geçti.
- **Çiğ yumurta:** `kabakli-borek`, `pirasali-borek`, `kol-boregi`, `peynirli-borek` tuzu yumurtadan önce ayarlıyor. `sezar-salata` pastörize yumurta istiyor.
- **Kişi sayısı:** künefe 4 → 8, paçanga böreği 4 → 8, fındıklı kurabiye 4 → 12. Hesap `docs/NUTRITION.md` içinde.

**Senin yapman gerekenler**
1. Kişi sayısı az görünen dört tarif için karar ver: `perde-pilavi`, `puf-boregi`, `katmer`, `baklava`.
2. Şu 5 tarifi pişir ya da yemek bilmeyen birine ver: menemen, mercimek çorbası, tavuk sote (kolay), İzmir köfte (orta), etli yaprak sarma (zor).
3. Telefonda bir tarifi Türkçe aç, altı çizili bir kelimeye dokun.
4. Önceki turdan kalan işler: yukarıda "Round 3.8 — the owner's list".
