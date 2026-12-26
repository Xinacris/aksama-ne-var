import { z } from "zod";
import type { Recipe } from "../data/models";
import type { KeyValueStore } from "../data/storage";
import { guidanceSchema, type Guidance } from "../domain/guidance";
import { recipeScalingSchema } from "../domain/scaling";
import type { FetchLike } from "../services/translate";
import { catalogRecipes } from "./catalog";
import { catalogToRecipe } from "./load";
import { catalogRecipeSchema, type CatalogRecipe } from "./schema";

/**
 * Recipes the owner published after this version was built. They come from GET /api/catalog, are kept
 * on the device, and are added to the bundled catalog; offline the last copy (or just the bundle) is used.
 */
export interface CatalogAddition {
  recipe: CatalogRecipe;
  scaling: z.infer<typeof recipeScalingSchema> | null;
  guidance?: Guidance | null;
}

/** Server rows → app recipes. A row this version can't read (a newer pantry key) is skipped, never an error. */
export function additionsToRecipes(rows: unknown): Recipe[] {
  if (!Array.isArray(rows)) return [];
  const taken = new Set(catalogRecipes.map((r) => r.id));
  const out: Recipe[] = [];
  for (const row of rows as { recipe?: unknown; scaling?: unknown; guidance?: unknown }[]) {
    const parsed = catalogRecipeSchema.safeParse(row?.recipe);
    if (!parsed.success || taken.has(parsed.data.slug)) continue;
    try {
      const r = catalogToRecipe(parsed.data);
      const scaling = recipeScalingSchema.safeParse(row.scaling ?? {});
      const guidance = guidanceSchema.safeParse(row.guidance);
      out.push({ ...r, ...(scaling.success && Object.keys(scaling.data).length ? { scaling: scaling.data } : {}), ...(guidance.success ? { guidance: guidance.data } : {}) });
      taken.add(parsed.data.slug);
    } catch {
      // unknown pantry key: needs a newer app
    }
  }
  return out;
}

const KEY = "anv.catalogAdditions";

export function readAdditions(store: Pick<KeyValueStore, "getItem">): Recipe[] {
  try {
    return additionsToRecipes(JSON.parse(store.getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
}

/** Fetch, keep, return; null when offline or refused (the caller keeps what it has). */
export async function fetchAdditions(store: Pick<KeyValueStore, "getItem" | "setItem">, fetchFn: FetchLike, baseUrl = ""): Promise<Recipe[] | null> {
  try {
    const res = await fetchFn(`${baseUrl}/api/catalog`, { method: "GET", headers: { accept: "application/json" } });
    if (!res.ok) return null;
    const body = (await res.json()) as { recipes?: unknown };
    if (!Array.isArray(body.recipes)) return null;
    const text = JSON.stringify(body.recipes);
    if (store.getItem(KEY) !== text) store.setItem(KEY, text);
    return additionsToRecipes(body.recipes);
  } catch {
    return null;
  }
}

/** The coming Monday, 06:00 in Istanbul (UTC+3 all year): the usual publishing moment. On a Monday, a week later. */
export function nextMonday(from: Date): Date {
  const local = new Date(from.getTime() + 3 * 3600_000);
  const days = (8 - local.getUTCDay()) % 7 || 7;
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + days, 3));
}
