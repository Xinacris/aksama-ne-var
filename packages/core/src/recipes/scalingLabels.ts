import { SCALING_FILES } from "../../data/scaling/index";
import { registerScalingLabels, type RecipeScaling } from "../domain/scaling";
import type { CatalogRecipe } from "./schema";

/** One catalog recipe's labels as stored: which text they were written for, and the labels. */
export interface StoredLabels {
  hash: string;
  labels: RecipeScaling;
}
export type LabelFile = Record<string, StoredLabels>;

/**
 * Fingerprint of what the labels depend on: servings, ingredients, step texts. `validate-scaling` and a
 * unit test compare it, so a recipe that is edited later can't keep labels written for its old text.
 */
export function labelHash(c: Pick<CatalogRecipe, "servings" | "ingredients" | "steps">): string {
  const text = JSON.stringify([c.servings, c.ingredients.map((i) => [i.pantryKey, i.amount ?? null, i.unit ?? null]), c.steps.map((s) => [s.text.tr, s.text.en])]);
  // FNV-1a, twice with different seeds: no crypto module on the phone, and nobody attacks this.
  const fnv = (seed: number) => {
    let h = seed;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
    return h.toString(16).padStart(8, "0");
  };
  return fnv(0x811c9dc5) + fnv(0x9e3779b9);
}

const byId = new Map<string, RecipeScaling>(Object.values(SCALING_FILES).flatMap((f) => Object.entries(f as LabelFile).map(([id, s]) => [id, s.labels] as const)));

/** The catalog's labels, by catalog id. A recipe without any scales with the defaults. */
registerScalingLabels((r) => (r.catalogId ? (byId.get(r.catalogId) ?? null) : null));
export const labelledCount = byId.size;
