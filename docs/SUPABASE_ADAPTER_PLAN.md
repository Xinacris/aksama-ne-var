# Plan: SupabaseAdapter + Supabase Auth (separate round)

Status: **not started.** The database side is done. Since 2026-12-15 the schema `aksama` lives on its **own** instance (Coolify service `aksama-ne-var`, API https://aksama-ne-var-db.mustafalieren.tr; see PROGRESS › "Self-host round"). Before that it lived on the
self-hosted Supabase (Coolify, Oracle Cloud), applied from
`supabase/migrations/20261114000100_aksama_schema.sql`. The app still runs entirely on
localStorage / AsyncStorage, and nothing in `apps/` talks to Supabase yet.
`docs/SUPABASE_MIGRATION.md` is the original design note. This plan replaces its
"what to do next" parts and lists what changed since then.

## 0. What is already in the database

- Every table from the draft, now in schema `aksama`. It adds `pantry_items.status/checked_at`
  and `pantry_answers` (Round 3.5) and `recipes.image_path`.
- **`recipes.visibility`** (`private` | `household` | `public`, default `household`):
  - Built-ins: `household_id` null, `created_by` null, always `public`.
  - **Read:** public by everyone, _including anon_. Household recipes by members, private ones only by the author.
  - **Edit/delete:** household recipes by any member. Private and public ones only by the author, who must
    still be a member of the recipe's household.
  - `created_by` / `household_id` cannot change after insert (`recipes_guard` trigger).
  - Translations and images follow the same rule (`recipe_readable()` / `recipe_editable()`).
- **Storage bucket `recipe-images`** (private bucket, 5 MB, jpeg/png/webp):
  - Object name `<recipe_id>/<file>`.
  - Read follows recipe visibility. Upload, replace and delete need edit rights.
- **Joining a household** only through `join_household(code)`. The only direct insert into
  `household_members` is the creator adding themselves as `owner`.
- Realtime publication: the household tables, as in the draft.

**anon key can:** read public recipes, their translations and images of public recipes. Nothing else.

## 1. Client setup (both apps)

```ts
createClient(url, anonKey, { db: { schema: "aksama" }, auth: { persistSession: true, storage } });
```

- Web: `@supabase/ssr` (`createBrowserClient` / `createServerClient` with Next 16 cookies).
- Mobile: `AsyncStorage` as auth storage, `detectSessionInUrl: false`.
- Env vars (Coolify / EAS):
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`
  - The service-role key only where a server route needs it (import rate limit). **Never** in mobile.
- Storage calls: `supabase.storage.from("recipe-images")`. The bucket lives in the shared `storage`
  schema, not `aksama`.

## 2. Adapter (`packages/core/src/data/adapters/supabase.ts`)

Implement `Repos` (`packages/core/src/data/repos.ts`) one repo at a time, in this order. Each step should be shippable behind the switch:

1. `recipes` (read-only built-ins first, then CRUD + translations + `visibility`)
2. `households` (+ `lookup_invite` / `join_household` RPCs)
3. `plan`
4. `shopping` (+ pantry, pantry answers)
5. `prep` (`replaceAll`: write an RPC so the upsert and the delete run atomically)
6. `swipes` (matches come from the trigger, so drop `isMatch` from the store)
7. `activity`, `importLog`, `cooking`

Rules:

- Keep the snake ↔ camel mapping in one place and run the zod schemas from `models.ts` on every row.
- Map Postgres error codes to `StorageError` / `AppError`:
  - `23505` → conflict
  - `P0001 household_full` / `invite_missing` / `recipe_owner_immutable` → existing Turkish messages
  - `42501` → "yetkin yok"
- Parameterise `packages/core/tests/unit/data/adapter.test.ts` to run against both adapters
  (`supabase start` locally / in CI with this migration).

## 3. Auth

- `services/auth.ts`:
  - `signUp` → `supabase.auth.signUp`, then insert `aksama.profiles` (`id = user.id`).
    Alternative: a trigger on `auth.users`. That table is shared with `adisyon` on this instance, so
    keep it explicit in the client, or make the trigger check `raw_app_meta_data->>'app' = 'aksama'`.
  - `signIn` → `signInWithPassword`, `signOut` → `signOut`.
  - `SessionStore` goes away, since Supabase keeps the session.
- GoTrue settings (Coolify env on the Supabase service):
  - `GOTRUE_SITE_URL` and `GOTRUE_URI_ALLOW_LIST` (web URL + `aksamanevar://` for mobile deep links)
  - SMTP for confirmation mails (`GOTRUE_SMTP_*`). Until then, `ENABLE_EMAIL_AUTOCONFIRM=true` only for testing.
- Social providers (`AuthProviders`, currently "Yakında"):
  `GOTRUE_EXTERNAL_GOOGLE_*` / `_APPLE_*`, callback `https://<kong>/auth/v1/callback`. These need a real domain.
- The two-user demo needs two browser profiles instead of two tabs (see the old note).

## 4. Local data → account (one-time import)

People who used the app before sign-up have households in localStorage. After the first sign-in, offer
"Bu cihazdaki verileri hesabına taşı":

- Create the household, then insert rows in FK order: recipes → plan → shopping → …
- Remap local user ids to `auth.uid()`.
- Built-in recipe ids (slugs) stay as they are.
- Write it as a core service with a dry-run mode and unit tests.

## 5. Seed

`packages/core/scripts/seed-supabase.ts` (service role) inserts `builtinRecipes`:

- `household_id null`, `created_by null`, `visibility 'public'`, `leftover_policy 'none'`, `lang 'tr'`
- `recipe_translations` rows for `en` (`origin 'seed'`)

The catalog is about 1,000 recipes, so batch 200 per request.

## 6. Sync

`SyncBus` stays. Subscribe to `postgres_changes` on schema `aksama`, filtered by
`household_id=eq.<id>`. Presence moves to a Realtime channel keyed by household id.

## 7. Switch and rollout

- `apps/web/src/data/index.ts` / `apps/mobile/src/boot.ts`: use `SupabaseAdapter` when the URL env var is set.
  Otherwise use the key-value adapter (offline demo, e2e).
- Deploy the web app on Coolify (Nixpacks, Node 24, port 3000). Do this only after this round passes
  lint + typecheck + test + build + e2e against a local Supabase.
- Upgrade Next 16.4.0 first (see HANDOFF). Its security-notice stop can break a CI build.

## 8. Open questions for the owner

- May a public recipe be planned or favorited by other households? (The schema allows it.) If the
  author later deletes it, `plan_items.recipe_id … on delete restrict` blocks the delete. Options:
  soft-delete or copy-on-plan.
- Should private recipes be plannable? The partner would see "Silinmiş tarif" for them.
- Public recipe moderation / reporting.
