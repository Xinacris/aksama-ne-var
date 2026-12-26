import { recipeScalingSchema, type RecipeScaling } from "../domain/scaling";
import { catalogRecipes } from "./catalog";
import { guidanceProblems } from "./guidanceValidate";
import { qualityProblems } from "./quality";
import { scalingProblems } from "./scalingValidate";
import { normalizeDishName } from "./schema";
import { recipeProblems } from "./validate";

/** Everything that keeps an addition from being published. `others`: titles and slugs of the other additions. */
export function additionProblems(raw: unknown, scaling: unknown, others: readonly { id: string; slug: string; titles: string[] }[] = [], guidance: unknown = null): string[] {
  const { recipe, problems } = recipeProblems(raw);
  if (!recipe) return problems;
  const out = [...problems, ...qualityProblems(recipe)];
  if (!recipe.description) out.push("description: missing");
  const names = new Map<string, string>();
  const slugs = new Set<string>();
  for (const r of catalogRecipes) {
    slugs.add(r.id);
    for (const n of [r.name, r.translations?.en?.name]) if (n) names.set(normalizeDishName(n), r.name);
  }
  for (const o of others)
    if (o.id !== recipe.id) {
      slugs.add(o.slug);
      for (const n of o.titles) names.set(normalizeDishName(n), n);
    }
  if (slugs.has(recipe.slug)) out.push(`slug: "${recipe.slug}" is taken`);
  for (const l of ["tr", "en"] as const) {
    const same = names.get(normalizeDishName(recipe.title[l]));
    if (same) out.push(`title.${l}: already in the catalog ("${same}")`);
  }
  // A pantry key we don't know can't be scaled; its own problem is already listed.
  if (scaling && !problems.length) out.push(...scalingProblems(recipe, scaling));
  if (guidance && !problems.length) out.push(...guidanceProblems(recipe, guidance, recipeScalingSchema.safeParse(scaling ?? {}).data as RecipeScaling | undefined ?? null).map((p) => `guidance ${p}`));
  return out;
}
