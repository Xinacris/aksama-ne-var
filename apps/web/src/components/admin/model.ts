import { INGREDIENT_CATALOG, normalizeIngredientName } from "@anv/core/data/seed/ingredients";
import { newId } from "@anv/core/lib/id";
import { defaultLeftover, normalizeDishName, type CatalogRecipe, type Category } from "@anv/core/recipes/schema";
import type { SuggestionRecipe } from "@anv/core/services/suggestions";

export const slugFrom = (en: string) => normalizeDishName(en).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

const both = () => ({ tr: "", en: "" });
export const blankIngredient = (): CatalogRecipe["ingredients"][number] => ({ name: both(), amount: null, unit: null, note: null, pantryKey: "", substitute: null });
export const blankStep = (): CatalogRecipe["steps"][number] => ({ text: both(), timerSeconds: null });

export function blankRecipe(): CatalogRecipe {
  return {
    id: newId(),
    slug: "",
    cuisine: "turkish",
    category: "main",
    title: both(),
    description: both(),
    servings: 4,
    prepMinutes: 15,
    cookMinutes: 30,
    waitMinutes: null,
    difficulty: 1,
    ingredients: [blankIngredient()],
    steps: [blankStep()],
    tags: [],
    mealSlots: ["dinner"],
    leftover: defaultLeftover("main"),
    source: "curated-v1",
    version: 1,
  };
}

const CATEGORY: Record<SuggestionRecipe["course"], Category> = { ana: "main", corba: "soup", salata: "salad", yaninda: "side", tatli: "dessert", kahvalti: "main" };

/** No AI: names and numbers come along; not one sentence of theirs does. */
export function fromSuggestion(r: SuggestionRecipe): CatalogRecipe {
  const category = CATEGORY[r.course];
  return {
    ...blankRecipe(),
    category,
    leftover: defaultLeftover(category),
    mealSlots: r.course === "kahvalti" ? ["breakfast"] : ["dinner"],
    title: { tr: r.lang === "tr" ? r.name : "", en: r.lang === "en" ? r.name : "" },
    slug: slugFrom(r.name),
    servings: Math.min(20, r.servings),
    prepMinutes: r.prepMinutes,
    cookMinutes: r.cookMinutes,
    ingredients: r.ingredients.map((i) => {
      const name = normalizeIngredientName(i.name);
      return { ...blankIngredient(), name: { tr: r.lang === "tr" ? i.name : "", en: r.lang === "en" ? i.name : "" }, amount: i.quantity, unit: i.unit, pantryKey: INGREDIENT_CATALOG.find((c) => c.name === name)?.key ?? "" };
    }),
  };
}
