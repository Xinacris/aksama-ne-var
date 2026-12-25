import FOODS_JSON from "../../data/nutrition/foods.json";
import { ALL_OIL_EATEN, DEFAULT_FRYING, FRYING, OIL_UPTAKE, USE } from "../../data/nutrition/assumptions";
import { FOOD_MAP, type FoodMap } from "../../data/nutrition/map";
import type { Ingredient, Recipe } from "../data/models";
import { catalogEntry, normalizeIngredientName } from "../data/seed/ingredients";
import { METRIC_ML } from "./units";

/**
 * Approximate nutrition per serving, summed from USDA FoodData Central values. The same function for
 * catalog, imported and hand-written recipes. It is loaded only where a recipe is opened (dynamic
 * import on the web), because of the food table. How it works and what is assumed: docs/NUTRITION.md.
 */

/** [description, kcal, protein, carbohydrate, fat, saturated, sugar, fibre, alcohol per 100 g, grams per ml] */
type FoodRow = [string, number, number, number, number, number | null, number | null, number | null, number, number | null];
const FOODS = FOODS_JSON as unknown as Record<string, FoodRow>;

export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** null = the source has no value for something that matters here. */
  saturated: number | null;
  sugar: number | null;
  fiber: number | null;
  alcohol: number;
}

export type Nutrition =
  | {
      ok: true;
      /** Per serving, not rounded; `shownNutrition` rounds. */
      perServing: Nutrients;
      /** Canonical names of ingredients left out: optional, or served next to the dish. */
      notCounted: string[];
      /** Canonical names counted with the closest food instead of the food itself. */
      approx: string[];
      /** Part of the frying oil stays in the pan and is not counted. */
      oilLeft: boolean;
    }
  | { ok: false; reason: "amounts" | "unknown"; /** What is missing; empty = the servings. */ ingredients: string[] };

const PINCH_ML = 0.3;
/** Notes that make an ingredient an extra on the side … */
const SIDE = /servis|isteğe (bağlı|göre)|süsle|(for|to) serv|serving|optional|to garnish|for garnish/i;
/** … unless they say that part of it goes into the dish. */
const PARTLY = /yarı|kalan|kısmı|biraz|bir de|harç|pişirme|soğan için|öncesi|suyu|\d|half|rest|some|part|before serving/i;
const BONELESS = /kemiksiz|kemiği alın|fileto|küp|kuşbaşı|boneless|fillet|cubed|diced|cut into cubes/i;
const SHELLED = /kabuğu (soyul|çıkar|alın|ve)|kabuksuz|soyul|shelled|peeled/i;
const SKINLESS = /derisi (alınmış|ayrıl|ve kemiği alın)|derisiz|skinless|skin(s)? removed/i;
const BONE_IN = /kemikli(?! ya da)|bone-in/i;
const YOLKS = /sarı(sı|ları)|yolk/i;
const NOT_ONLY_YOLKS = /ak(ı|ları)|beyaz|white|\d/i;
/** Bone in meat that is normally sold without it (a note says "kemikli"): an estimate. */
const BONE_IN_SHARE = 0.75;
const YOLK = { fdc: 172184, grams: 17 };
const OILS = new Set(["vegetable-oil", "sunflower-oil", "olive-oil", "hazelnut-oil", "ghee"]);
/** A pinch or a teaspoon of something we don't know changes nothing. */
const TINY_UNITS = new Set(["tutam", "çay kaşığı", "tatlı kaşığı"]);

type Part = [fdc: number, grams: number];

interface Counted {
  ingredient: Ingredient;
  key: string;
  parts: Part[];
  grams: number;
}

function density(m: FoodMap): number | null {
  if (m.ml != null) return m.ml;
  return typeof m.fdc === "number" ? FOODS[m.fdc][9] : null;
}

/** Edible grams of an ingredient, or null when the unit says nothing about the weight. */
export function edibleGrams(key: string, quantity: number, unit: string | null, note = ""): number | null {
  const m = FOOD_MAP[key];
  if (!m) return null;
  if (unit === "g" || unit === "kg") {
    const asBought = quantity * (unit === "kg" ? 1000 : 1);
    if (m.waste === "bone" && BONELESS.test(note)) return asBought;
    if (m.waste === "shell" && SHELLED.test(note)) return asBought;
    if (!m.waste && BONE_IN.test(note)) return asBought * BONE_IN_SHARE;
    return asBought * (m.edible ?? 1);
  }
  const piece = m.u?.[(unit ?? "adet") as keyof NonNullable<FoodMap["u"]>];
  if (piece != null) return quantity * piece;
  const ml = unit === "ml" ? 1 : unit === "l" ? 1000 : unit === "tutam" ? PINCH_ML : METRIC_ML[unit as keyof typeof METRIC_ML];
  const d = density(m);
  return ml != null && d != null ? quantity * ml * d : null;
}

function rowsFor(m: FoodMap, grams: number, note: string): Part[] {
  if (m.skinless && SKINLESS.test(note)) return [[m.skinless, grams]];
  if (Array.isArray(m.fdc)) return m.fdc.map(([id, share]) => [id, grams * share]);
  return m.fdc == null ? [] : [[m.fdc, grams]];
}

/** Oil that is eaten: what the fried food takes up, never more than the recipe lists. */
function eatenOil(recipe: Recipe, items: Counted[]): { item: Counted; grams: number } | null {
  const oils = items.filter((i) => OILS.has(i.key));
  const noted = oils.find((i) => /kızart|fry/i.test(i.ingredient.note ?? ""));
  const oil = noted ?? [...oils].sort((a, b) => b.grams - a.grams)[0];
  if (!oil) return null;
  const table = recipe.catalogId ? FRYING[recipe.id] : undefined;
  const weigh = (keys: string[]) => items.filter((i) => keys.includes(i.key)).reduce((s, i) => s + i.grams, 0);
  let taken: number;
  if (table) taken = (table.kept ?? 0) + table.parts.reduce((s, [what, uptake]) => s + (typeof what === "number" ? what : weigh(what)) * OIL_UPTAKE[uptake], 0);
  else if (!(recipe.catalogId && ALL_OIL_EATEN.includes(recipe.id)) && oil.grams >= (noted ? DEFAULT_FRYING.notedGrams : DEFAULT_FRYING.bathGrams))
    taken = items.filter((i) => !OILS.has(i.key) && i.key !== "water").reduce((s, i) => s + i.grams, 0) * OIL_UPTAKE[DEFAULT_FRYING.uptake];
  else return null;
  return taken < oil.grams ? { item: oil, grams: taken } : null;
}

const MAIN = ["kcal", "protein", "carbs", "fat"] as const;

function sum(parts: Part[], servings: number): Nutrients {
  const total = { kcal: 0, protein: 0, carbs: 0, fat: 0, alcohol: 0 };
  const extra = { saturated: { known: 0, unknown: 0 }, sugar: { known: 0, unknown: 0 }, fiber: { known: 0, unknown: 0 } };
  for (const [id, grams] of parts) {
    const [, kcal, protein, carbs, fat, saturated, sugar, fiber, alcohol] = FOODS[id];
    const n = grams / 100 / servings;
    MAIN.forEach((k, i) => (total[k] += [kcal, protein, carbs, fat][i] * n));
    total.alcohol += alcohol * n;
    // A value the source doesn't give can't be more than the carbohydrate (or the fat) it is part of.
    for (const [k, v, max] of [["saturated", saturated, fat], ["sugar", sugar, carbs], ["fiber", fiber, carbs]] as const) {
      if (v == null) extra[k].unknown += max * n;
      else extra[k].known += v * n;
    }
  }
  const secondary = (x: { known: number; unknown: number }) => (x.unknown > Math.max(1, x.known * 0.15) ? null : x.known);
  return { ...total, saturated: secondary(extra.saturated), sugar: secondary(extra.sugar), fiber: secondary(extra.fiber) };
}

export function nutritionOf(recipe: Recipe): Nutrition {
  if (recipe.stub || !recipe.ingredients.length || !(recipe.servings > 0)) return { ok: false, reason: "amounts", ingredients: [] };
  const items: Counted[] = [];
  const notCounted: string[] = [];
  const approx: string[] = [];
  const noAmount: string[] = [];
  const unknown: string[] = [];
  for (const ingredient of recipe.ingredients) {
    const { name, quantity, unit } = ingredient;
    const note = ingredient.note ?? "";
    const key = (catalogEntry(name) ?? catalogEntry(normalizeIngredientName(name)))?.key;
    const m = key ? FOOD_MAP[key] : undefined;
    const use = recipe.catalogId && key ? USE[recipe.id]?.[key] : undefined;
    if (SIDE.test(note) && !PARTLY.test(note)) {
      if (!m?.minor) notCounted.push(name);
      continue;
    }
    if (!m || !key) {
      if (quantity != null && unit && TINY_UNITS.has(unit)) notCounted.push(name);
      else unknown.push(name);
      continue;
    }
    if (use && "parts" in use) {
      items.push({ ingredient, key, parts: use.parts, grams: use.parts.reduce((s, p) => s + p[1], 0) });
      if (use.approx) approx.push(name);
      continue;
    }
    if (m.minor && (quantity == null || m.fdc == null)) continue;
    if (m.fdc == null) {
      unknown.push(name);
      continue;
    }
    if (quantity == null) {
      noAmount.push(name);
      continue;
    }
    const yolks = key === "egg" && YOLKS.test(note) && !NOT_ONLY_YOLKS.test(note);
    const full = use && "grams" in use ? use.grams : yolks ? quantity * YOLK.grams : edibleGrams(key, quantity, unit, note);
    if (full == null) {
      if (!m.minor) noAmount.push(name);
      continue;
    }
    const grams = full * (use && "share" in use ? use.share : 1);
    if (grams > 0) items.push({ ingredient, key, parts: yolks ? [[YOLK.fdc, grams]] : rowsFor(m, grams, note), grams });
    if (m.approx && !m.minor && grams > 0) approx.push(name);
  }
  if (unknown.length) return { ok: false, reason: "unknown", ingredients: [...new Set(unknown)] };
  if (noAmount.length) return { ok: false, reason: "amounts", ingredients: [...new Set(noAmount)] };

  const oil = eatenOil(recipe, items);
  const parts = items.flatMap((i): Part[] => (i === oil?.item ? i.parts.map(([id, g]) => [id, (g * oil.grams) / i.grams]) : i.parts));
  const perServing = sum(parts, recipe.servings);
  if (perServing.kcal < 1) return { ok: false, reason: "amounts", ingredients: [] };
  return { ok: true, perServing, notCounted: [...new Set(notCounted)], approx: [...new Set(approx)], oilLeft: oil !== null };
}

/** Energy to 10 kcal, everything else to 1 g: more would pretend to know more. */
export function shownNutrition(n: Nutrients) {
  const g = (x: number | null) => (x == null ? null : Math.round(x));
  return { kcal: Math.max(10, Math.round(n.kcal / 10) * 10), protein: g(n.protein)!, carbs: g(n.carbs)!, fat: g(n.fat)!, saturated: g(n.saturated), sugar: g(n.sugar), fiber: g(n.fiber), alcohol: g(n.alcohol)! };
}

export type NutrientKey = "protein" | "carbs" | "sugar" | "fiber" | "fat" | "saturated" | "alcohol";

/** The rows under the energy, in label order; a value the source doesn't give is left out, and alcohol only shows when there is any. */
export function nutrientRows(n: Nutrients): { key: NutrientKey; grams: number; part: boolean }[] {
  const v = shownNutrition(n);
  const rows: [NutrientKey, number | null, boolean][] = [
    ["protein", v.protein, false],
    ["carbs", v.carbs, false],
    ["sugar", v.sugar, true],
    ["fiber", v.fiber, true],
    ["fat", v.fat, false],
    ["saturated", v.saturated, true],
    ["alcohol", v.alcohol || null, false],
  ];
  return rows.flatMap(([key, grams, part]) => (grams == null ? [] : [{ key, grams, part }]));
}

export const NUTRITION_SOURCE = { name: "USDA FoodData Central", url: "https://fdc.nal.usda.gov/" } as const;
