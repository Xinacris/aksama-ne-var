import { Db, type DbEnv } from "@/server/admin/db";

const FRESH_MS = 10_000;

/**
 * GET /api/catalog → { recipes } the owner published after the apps were built; null when the database
 * can't be asked (the apps then keep what they have). Only recipes that are out: never drafts, never a source.
 */
export function createCatalogHandler(deps: { env: () => DbEnv; fetch: typeof fetch; now: () => number }) {
  let last: { at: number; recipes: unknown[] } | null = null;
  return async (): Promise<Response> => {
    const db = Db.from(deps.env(), deps.fetch);
    let recipes = last && deps.now() - last.at < FRESH_MS ? last.recipes : null;
    if (!recipes && db) {
      try {
        const rows = (await db.rpc("published_catalog", {})) as { recipe: unknown; scaling: unknown }[];
        // Hand-written guidance is extra: without it the recipes still go out.
        const guidance = new Map(((await db.rpc("published_guidance", {}).catch(() => [])) as { id: string; guidance: unknown }[]).map((g) => [g.id, g.guidance]));
        recipes = rows.map((r) => {
          const g = guidance.get((r.recipe as { id?: string } | null)?.id ?? "");
          return { recipe: r.recipe, scaling: r.scaling ?? null, ...(g ? { guidance: g } : {}) };
        });
        last = { at: deps.now(), recipes };
      } catch {
        console.error("[catalog] additions could not be read");
        recipes = last?.recipes ?? null;
      }
    }
    return new Response(JSON.stringify({ recipes }), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  };
}
