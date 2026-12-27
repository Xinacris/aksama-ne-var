import type { Recipe } from "../data/models";

/**
 * The painted picture of a catalog recipe: two ready-made WebP files per recipe id, loaded by URL
 * from one place (docs/RECIPE-IMAGES.md). The base comes from the platform's public env
 * (web: NEXT_PUBLIC_RECIPE_IMAGE_BASE · phone: EXPO_PUBLIC_RECIPE_IMAGE_BASE). Unset = no picture
 * anywhere, the app looks as it did before pictures existed.
 */
export type RecipeImageSize = 400 | 800;

/** A usable base without its trailing slash: an http(s) address or, on the web, a path on the same site. Anything else is "no pictures". */
export function recipeImageBase(raw: string | undefined): string | null {
  const base = (raw ?? "").trim().replace(/\/+$/, "");
  return /^(https?:\/\/[^\s/]+|\/[^\s/])[^\s?#]*$/i.test(base) ? base : null;
}

/**
 * Address of a recipe's picture, or null when it has none: a household's own, imported or edited
 * recipe keeps the look it has today, also when its id happens to match a catalog dish.
 */
export function recipeImageUrl(
  rawBase: string | undefined,
  recipe: Pick<Recipe, "id" | "catalogId" | "householdId"> | null | undefined,
  size: RecipeImageSize,
): string | null {
  const base = recipeImageBase(rawBase);
  if (!base || !recipe?.catalogId || recipe.householdId || !/^[a-z0-9-]+$/.test(recipe.id)) return null;
  return `${base}/${recipe.id}-${size}.webp`;
}
