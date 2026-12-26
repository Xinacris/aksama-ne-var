import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { ledgerInputSchema, parseLedgerCsv } from "@anv/core/domain/ledger";
import { additionProblems } from "@anv/core/recipes/additionProblems";
import type { CatalogRecipe } from "@anv/core/recipes/schema";
import { suggestionRecipeSchema, type SuggestionRecipe } from "@anv/core/services/suggestions";
import type { DailyLimiter } from "@/server/import/rateLimit";
import type { LlmProvider } from "@/server/llm/types";
import { Db, DbError, type DbEnv } from "./db";
import { copiedText, writeDraft } from "./draft";
import { ACCESS_COOKIE, readCookie, sameOrigin, sessionCookies } from "./session";

export interface AdminDeps {
  env: DbEnv;
  fetch: typeof fetch;
  providers: LlmProvider[];
  /** Sign-in attempts. */
  attempts: DailyLimiter;
  now: () => Date;
  uuid: () => string;
  setup?: VideoSetup;
}

/** One recipe people suggested, however many did. Nothing here says who. */
export interface AdminSuggestion {
  hash: string;
  recipe: SuggestionRecipe;
  sourceUrl: string | null;
  status: "new" | "added" | "dismissed";
  count: number;
  /** Day of the newest one. */
  date: string;
}
export interface AdminAddition {
  id: string;
  recipe: CatalogRecipe;
  scaling: unknown;
  guidance: unknown;
  status: "draft" | "scheduled" | "published";
  publishAt: string | null;
  sourceUrl: string | null;
  suggestionHash: string | null;
}

const json = (body: unknown, status = 200, cookies: string[] = []) => {
  const h = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" });
  for (const c of cookies) h.append("set-cookie", c);
  return new Response(JSON.stringify(body), { status, headers: h });
};
const notFound = () => json({ error: "not_found" }, 404);

export function sameKey(given: string, expected: string | undefined): boolean {
  if (!expected || expected.length < 24) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const uuid = z.string().uuid();
const hash = z.string().regex(/^[0-9a-f]{64}$/);
const loginSchema = z.object({ key: z.string().max(200), email: z.string().email().max(200), password: z.string().min(1).max(200) }).strict();
const saveSchema = z
  .object({
    id: uuid,
    recipe: z.record(z.string(), z.unknown()),
    scaling: z.record(z.string(), z.unknown()).nullable(),
    guidance: z.record(z.string(), z.unknown()).nullable().default(null),
    action: z.enum(["draft", "schedule", "now"]),
    publishAt: z.string().datetime({ offset: true }).nullable(),
    sourceUrl: z.string().regex(/^https?:\/\//).max(500).nullable(),
    suggestionHash: hash.nullable(),
  })
  .strict();

type Row = Record<string, unknown>;

export function groupSuggestions(rows: Row[]): AdminSuggestion[] {
  const by = new Map<string, AdminSuggestion>();
  // Newest first: the newest copy is the one shown.
  for (const r of rows) {
    const key = String(r.content_hash);
    const have = by.get(key);
    if (have) {
      have.count++;
      have.sourceUrl ??= (r.source_url as string | null) ?? null;
      continue;
    }
    // Read again with our own schema: only known fields leave the server.
    const recipe = suggestionRecipeSchema.safeParse(r.recipe);
    if (recipe.success) by.set(key, { hash: key, recipe: recipe.data, sourceUrl: (r.source_url as string | null) ?? null, status: r.status as AdminSuggestion["status"], count: 1, date: String(r.created_at).slice(0, 10) });
  }
  return [...by.values()];
}

const addition = (r: Row): AdminAddition => ({ id: String(r.id), recipe: r.recipe as CatalogRecipe, scaling: r.scaling ?? null, guidance: r.guidance ?? null, status: r.status as AdminAddition["status"], publishAt: (r.publish_at as string | null) ?? null, sourceUrl: (r.source_url as string | null) ?? null, suggestionHash: (r.suggestion_hash as string | null) ?? null });
const ledgerRow = (r: Row) => ({ id: r.id, date: r.date, platform: r.platform, item: r.item, type: r.type, gross: Number(r.gross), net: Number(r.net), currency: r.currency, source: r.source, category: r.category ?? null });

const LEDGER = "id,date,platform,item,type,gross,net,currency,source,category";
const SETTINGS = "video_analysis,rewarded_ads,subscription,monthly_video_limit,daily_ai_budget_usd";
const settingsSchema = z
  .object({ videoAnalysis: z.boolean(), rewardedAds: z.boolean(), subscription: z.boolean(), monthlyVideoLimit: z.number().int().min(0).max(10_000), dailyAiBudgetUsd: z.number().min(0).max(1000) })
  .strict();
export type VideoSettings = z.infer<typeof settingsSchema>;
const settingsRow = (r: Row): VideoSettings => ({ videoAnalysis: r.video_analysis === true, rewardedAds: r.rewarded_ads === true, subscription: r.subscription === true, monthlyVideoLimit: Number(r.monthly_video_limit), dailyAiBudgetUsd: Number(r.daily_ai_budget_usd) });

/** Totals from aksama.import_report(). Nothing in it says who. */
export interface VideoReport {
  activeSubscribers: number;
  testSubscribers: number;
  spentToday: number;
  months: { month: string; stats: Record<string, number>; aiCost: number; videoCost: number }[];
}
/** What has to be set up on the server before a switch can do anything. Names of settings, never values. */
export interface VideoSetup {
  importDb: boolean;
  youtubeKey: boolean;
  paidGemini: boolean;
  ads: boolean;
  purchases: boolean;
}
const ADDITION = "id,recipe,scaling,guidance,status,publish_at,source_url,suggestion_hash";

/**
 * Everything under /admin/api. One door: apart from signing in, nothing runs before the database has
 * said this sign-in is the owner's; to anyone else every path looks missing. RLS checks again.
 */
export async function handleAdmin(req: Request, path: string[], deps: AdminDeps): Promise<Response> {
  const db = Db.from(deps.env, deps.fetch);
  if (!db) return notFound();
  const write = req.method !== "GET";
  if (write && !sameOrigin(req)) return notFound();
  const route = `${req.method} ${path.join("/")}`;
  const body = async () => {
    try {
      return (await req.json()) as unknown;
    } catch {
      return null;
    }
  };

  if (route === "POST login") {
    const p = loginSchema.safeParse(await body());
    if (!p.success || !sameKey(p.data.key, deps.env.ADMIN_LOGIN_KEY)) return notFound();
    if (!deps.attempts.take("login")) return json({ error: "limited" }, 429);
    try {
      const tokens = await db.signIn({ email: p.data.email, password: p.data.password });
      if (await db.isOwner(tokens.access)) return json({ ok: true }, 200, sessionCookies(tokens));
      await db.signOut(tokens.access).catch(() => {});
      return json({ error: "wrong" }, 401);
    } catch (e) {
      const down = e instanceof DbError && e.status >= 500;
      return json({ error: down ? "unavailable" : "wrong" }, down ? 503 : 401);
    }
  }

  const token = readCookie(req, ACCESS_COOKIE);
  if (!token || !(await db.isOwner(token))) return notFound();

  try {
    if (route === "POST logout") {
      await db.signOut(token).catch(() => {});
      return json({ ok: true }, 200, sessionCookies(null));
    }

    // ── income and expenses
    if (route === "GET ledger") return json({ rows: ((await db.all(`ledger_entries?select=${LEDGER}&order=date.desc,id`, token)) as Row[]).map(ledgerRow) });
    if (route === "POST ledger") {
      const p = ledgerInputSchema.safeParse(await body());
      if (!p.success) return json({ error: "invalid", fields: p.error.issues.map((i) => i.path.join(".")) }, 400);
      const [row] = (await db.rest("POST", `ledger_entries?select=${LEDGER}`, token, { ...p.data, source: "manual" }, "return=representation")) as Row[];
      return json({ row: ledgerRow(row) }, 201);
    }
    if (route === "POST ledger/csv") {
      const p = z.object({ text: z.string().max(1_000_000) }).strict().safeParse(await body());
      if (!p.success) return json({ error: "invalid" }, 400);
      const { rows, errors } = parseLedgerCsv(p.data.text);
      if (errors.length || !rows.length) return json({ error: "invalid", lines: errors.slice(0, 50) }, 400);
      const added = (await db.rest(
        "POST",
        "ledger_entries?on_conflict=source,external_id&select=id",
        token,
        rows.map(({ externalId, ...r }) => ({ ...r, source: "csv", external_id: externalId })),
        "return=representation,resolution=ignore-duplicates",
      )) as Row[];
      return json({ added: added.length, skipped: rows.length - added.length });
    }
    if (req.method === "DELETE" && path.length === 2 && path[0] === "ledger" && uuid.safeParse(path[1]).success) {
      await db.rest("DELETE", `ledger_entries?id=eq.${path[1]}`, token);
      return json({ ok: true });
    }

    // ── recipe from video: switches, limits, what it costs
    if (route === "GET video") {
      const [rows, report] = await Promise.all([db.rest("GET", `import_settings?select=${SETTINGS}`, token) as Promise<Row[]>, db.rpc("import_report", {}, token) as Promise<VideoReport>]);
      return json({ settings: settingsRow(rows[0]), report, setup: deps.setup ?? null });
    }
    if (route === "POST video") {
      const p = settingsSchema.safeParse(await body());
      if (!p.success) return json({ error: "invalid", fields: p.error.issues.map((i) => i.path.join(".")) }, 400);
      const s = p.data;
      const rows = (await db.rest("PATCH", `import_settings?id=is.true&select=${SETTINGS}`, token, { video_analysis: s.videoAnalysis, rewarded_ads: s.rewardedAds, subscription: s.subscription, monthly_video_limit: s.monthlyVideoLimit, daily_ai_budget_usd: s.dailyAiBudgetUsd }, "return=representation")) as Row[];
      return rows.length ? json({ settings: settingsRow(rows[0]) }) : notFound();
    }

    // ── suggestions
    const suggestionRows = (filter = "") => db.all(`recipe_suggestions?select=content_hash,recipe,source_url,status,created_at&order=created_at.desc,id${filter}`, token) as Promise<Row[]>;
    if (route === "GET suggestions") return json({ items: groupSuggestions(await suggestionRows()) });
    if (route === "POST suggestions/status") {
      const p = z.object({ hash, status: z.enum(["new", "dismissed"]) }).strict().safeParse(await body());
      if (!p.success) return json({ error: "invalid" }, 400);
      await db.rest("PATCH", `recipe_suggestions?content_hash=eq.${p.data.hash}&status=neq.added`, token, { status: p.data.status });
      return json({ ok: true });
    }
    if (route === "POST suggestions/draft") {
      const p = z.object({ hash }).strict().safeParse(await body());
      if (!p.success) return json({ error: "invalid" }, 400);
      const [item] = groupSuggestions(await suggestionRows(`&content_hash=eq.${p.data.hash}`));
      if (!item) return json({ error: "gone" }, 410);
      if (!deps.providers.length) return json({ draft: null, reason: "no_ai" });
      const out = await writeDraft(item.recipe, deps.providers, deps.uuid(), AbortSignal.timeout(50_000));
      return json(out ? { draft: out.recipe, problems: out.problems } : { draft: null, reason: "failed" });
    }

    // ── catalog additions
    const additions = async () => ((await db.all(`catalog_additions?select=${ADDITION}&order=updated_at.desc,id`, token)) as Row[]).map(addition);
    if (route === "GET catalog") return json({ items: await additions(), now: deps.now().toISOString() });
    if (route === "POST catalog") {
      const p = saveSchema.safeParse(await body());
      if (!p.success) return json({ error: "invalid", problems: p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, 400);
      const { id, action, publishAt, sourceUrl, suggestionHash } = p.data;
      const recipe = { ...p.data.recipe, id } as unknown as CatalogRecipe;
      const scaling = p.data.scaling && Object.keys(p.data.scaling).length ? p.data.scaling : null;
      const all = await additions();
      const before = all.find((a) => a.id === id);
      const problems = additionProblems(recipe, scaling, all.map((a) => ({ id: a.id, slug: a.recipe.slug, titles: [a.recipe.title?.tr, a.recipe.title?.en].filter((x): x is string => !!x) })), p.data.guidance);
      if (suggestionHash) {
        const originals = await suggestionRows(`&content_hash=eq.${suggestionHash}`);
        if (!originals.length && !before) return json({ error: "gone" }, 410);
        // Everyone who sent this dish wrote it their own way: none of them may be copied.
        if (Array.isArray(recipe.steps)) for (const o of originals) problems.push(...copiedText(recipe, suggestionRecipeSchema.safeParse(o.recipe).data ?? null));
      }
      const live = before && before.status !== "draft" && !!before.publishAt && new Date(before.publishAt) <= deps.now();
      if (problems.length && (action !== "draft" || live)) return json({ error: "problems", problems: [...new Set(problems)] }, 422);
      if (action === "schedule" && (!publishAt || new Date(publishAt) <= deps.now())) return json({ error: "problems", problems: ["publishAt: must be in the future"] }, 422);
      const slug = typeof recipe.slug === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(recipe.slug) ? recipe.slug : `taslak-${id}`;
      const row = {
        id,
        slug: action === "draft" && all.some((a) => a.id !== id && a.recipe.slug === slug) ? `taslak-${id}` : slug,
        recipe,
        scaling,
        guidance: p.data.guidance,
        status: { draft: "draft", schedule: "scheduled", now: "published" }[action],
        // Correcting a recipe that is already out doesn't change its date.
        publish_at: action === "draft" ? null : action === "schedule" ? publishAt : live ? before.publishAt : deps.now().toISOString(),
        source_url: sourceUrl,
        suggestion_hash: suggestionHash,
      };
      const [saved] = (await db.rest("POST", `catalog_additions?on_conflict=id&select=${ADDITION}`, token, row, "return=representation,resolution=merge-duplicates")) as Row[];
      if (suggestionHash && action !== "draft") await db.rest("PATCH", `recipe_suggestions?content_hash=eq.${suggestionHash}`, token, { status: "added" });
      return json({ item: addition(saved), problems: [...new Set(problems)] });
    }
    if (req.method === "DELETE" && path.length === 2 && path[0] === "catalog" && uuid.safeParse(path[1]).success) {
      // Only drafts: a published recipe may already be in someone's plan.
      await db.rest("DELETE", `catalog_additions?id=eq.${path[1]}&status=eq.draft`, token);
      return json({ ok: true });
    }
    return notFound();
  } catch (e) {
    if (e instanceof DbError) {
      if (e.status === 401) return notFound();
      if (e.code === "23505") return json({ error: "problems", problems: ["slug: taken"] }, 422);
      console.error(`[admin] ${route.replace(/[0-9a-f-]{36}/, ":id")} failed (${e.message})`);
      return json({ error: "unavailable" }, 503);
    }
    throw e;
  }
}
