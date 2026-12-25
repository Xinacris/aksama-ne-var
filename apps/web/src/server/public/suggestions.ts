import { createHash } from "node:crypto";
import { z } from "zod";
import { normalizeDishName } from "@anv/core/recipes/schema";
import { cleanSourceUrl, suggestionRequestSchema, type SuggestionRequest } from "@anv/core/services/suggestions";
import { Db, DbError, type DbEnv } from "@/server/admin/db";
import type { DailyLimiter } from "@/server/import/rateLimit";

export interface SuggestionDeps {
  env: DbEnv;
  fetch: typeof fetch;
  /** Per address and for everyone together; counted in memory, never stored. */
  perAddress: DailyLimiter;
  total: DailyLimiter;
}

const MAX_BYTES = 32_000;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** The same dish from the same page, or with the same ingredients and steps, counts as one recipe. */
export function contentHash(r: Pick<SuggestionRequest, "recipe" | "sourceUrl">): string {
  const name = normalizeDishName(r.recipe.name);
  if (r.sourceUrl && new URL(r.sourceUrl).pathname.length > 1) return sha256(`url|${r.sourceUrl}|${name}`);
  const flat = (s: string) => normalizeDishName(s).replace(/\s+/g, " ").trim();
  return sha256(JSON.stringify([name, r.recipe.ingredients.map((i) => [flat(i.name), i.quantity, i.unit]).sort((a, b) => String(a).localeCompare(String(b))), r.recipe.steps.map(flat)]));
}

/** /api/suggestions: a recipe someone allowed us to suggest for the catalog. No name, e-mail, household or address is kept. */
export async function handleSuggestions(req: Request, deps: SuggestionDeps): Promise<Response> {
  const db = Db.from(deps.env, deps.fetch);
  if (req.method === "GET") return json({ available: !!db });
  if (!db) return json({ error: "unavailable" }, 503);
  const address = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "anon";
  if (!deps.perAddress.take(address) || !deps.total.take("all")) return json({ error: "limited" }, 429);
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BYTES) return json({ error: "invalid" }, 400);
    body = JSON.parse(text);
  } catch {
    return json({ error: "invalid" }, 400);
  }
  try {
    if (req.method === "DELETE") {
      const p = z.object({ token: z.string().uuid() }).strict().safeParse(body);
      if (!p.success) return json({ error: "invalid" }, 400);
      await db.rpc("withdraw_suggestions", { p_token_hash: sha256(p.data.token) });
      return json({ ok: true });
    }
    const p = suggestionRequestSchema.safeParse(body);
    if (!p.success) return json({ error: "invalid" }, 400);
    const sourceUrl = cleanSourceUrl(p.data.sourceUrl);
    const ok = await db.rpc("submit_suggestion", { p_token_hash: sha256(p.data.token), p_content_hash: contentHash({ recipe: p.data.recipe, sourceUrl }), p_recipe: p.data.recipe, p_source_url: sourceUrl });
    return ok === true ? json({ ok: true }, 201) : json({ error: "limited" }, 429);
  } catch (e) {
    console.error(`[suggestions] ${req.method} failed (${e instanceof DbError ? e.message : "error"})`);
    return json({ error: "unavailable" }, 503);
  }
}
