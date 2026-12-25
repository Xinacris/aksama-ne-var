import { describe, expect, it } from "vitest";
import FOODS from "../../../data/nutrition/foods.json";
import { ALL_OIL_EATEN, ASSUMED_ROWS, FRYING, USE } from "../../../data/nutrition/assumptions";
import { FOOD_MAP } from "../../../data/nutrition/map";
import type { Ingredient, Recipe } from "@/data/models";
import { INGREDIENT_CATALOG } from "@/data/seed/ingredients";
import { edibleGrams, nutrientRows, nutritionOf, shownNutrition } from "@/domain/nutrition";
import { scaleRecipe } from "@/domain/scaling";
import { catalogRecipes } from "@/recipes/catalog";

type Row = [string, number, number, number, number, number | null, number | null, number | null, number, number | null];
const foods = FOODS as unknown as Record<string, Row>;
const ing = (name: string, quantity: number | null, unit: Ingredient["unit"], note?: string): Ingredient => ({ name, quantity, unit, side: "taze", aisle: "x", ...(note ? { note } : {}) }) as unknown as Ingredient;
/** What an import or a hand-written recipe looks like: no catalog id. */
const own = (ingredients: Ingredient[], servings = 4): Recipe => ({ ...catalogRecipes[0], id: "own-1", catalogId: undefined, householdId: "h", servings, ingredients });
const ok = (r: Recipe) => {
  const n = nutritionOf(r);
  if (!n.ok) throw new Error(`${r.id}: ${n.reason} ${n.ingredients}`);
  return n;
};
const byId = (id: string) => catalogRecipes.find((r) => r.id === id)!;
const rowIds = (fdc: (typeof FOOD_MAP)[string]["fdc"]) => (fdc == null ? [] : Array.isArray(fdc) ? fdc.map((p) => p[0]) : [fdc]);

describe("food map", () => {
  it("covers every pantry key, or says it is unknown", () => {
    expect(INGREDIENT_CATALOG.filter((c) => !FOOD_MAP[c.key]).map((c) => c.key)).toEqual([]);
    const unknown = Object.entries(FOOD_MAP).filter(([, m]) => m.fdc === null && !m.minor).map(([k]) => k);
    expect(unknown.sort()).toEqual(["beef-bone", "lamb-head", "lamb-trotters"]);
  });

  it("uses exactly the rows of the extracted table", () => {
    const used = new Set([...Object.values(FOOD_MAP).flatMap((m) => [...rowIds(m.fdc), ...(m.skinless ? [m.skinless] : [])]), ...ASSUMED_ROWS].map(String));
    expect([...used].filter((id) => !foods[id])).toEqual([]);
    expect(Object.keys(foods).filter((id) => !used.has(id))).toEqual([]);
  });

  it("energy of every row fits its protein, carbohydrate, fat and alcohol", () => {
    const off = Object.entries(foods).filter(([, [, kcal, p, c, f, , , fibre, alc]]) => {
      const most = 4 * p + 4 * c + 9 * f + 7 * alc;
      // Fibre gives 0–2 kcal per gram, so the energy may sit between these two; 10 kcal of slack for near-zero foods.
      const least = most - 4 * (fibre ?? 0);
      return kcal > most * 1.15 + 10 || kcal < least * 0.85 - 10;
    });
    // Organic acids, tannins and indigestible carbohydrate, counted as carbohydrate by difference.
    expect(off.map(([, r]) => r[0]).sort()).toMatchSnapshot();
  });
});

describe("weights", () => {
  it("grams, kilos, spoons, glasses and pieces", () => {
    expect(edibleGrams("butter", 250, "g")).toBe(250);
    expect(edibleGrams("flour", 1.5, "kg")).toBe(1500);
    expect(edibleGrams("milk", 1, "l")).toBeCloseTo(1030, -2);
    expect(edibleGrams("olive-oil", 2, "yemek kaşığı")).toBeCloseTo(27, 0);
    expect(edibleGrams("egg", 2, "adet")).toBe(100);
    expect(edibleGrams("butter", 1, "dilim")).toBeNull();
    expect(edibleGrams("no-such-key", 1, "g")).toBeNull();
  });

  it("only the edible part counts, unless the note says it is already cleaned", () => {
    const whole = edibleGrams("chicken-thigh", 1000, "g")!;
    expect(whole).toBeLessThan(850);
    expect(edibleGrams("chicken-thigh", 1000, "g", "kemiksiz")).toBe(1000);
    expect(edibleGrams("chicken-thigh", 1000, "g", "boneless")).toBe(1000);
  });
});

describe("nutrition per serving", () => {
  it("is a plain sum over the servings", () => {
    const n = ok(own([ing("Tereyağı", 100, "g"), ing("Un", 200, "g")], 2));
    const [b, f] = [foods[String(FOOD_MAP.butter.fdc)], foods[String(FOOD_MAP.flour.fdc)]];
    expect(n.perServing.kcal).toBeCloseTo((b[1] + 2 * f[1]) / 2, 5);
    expect(n.perServing.fat).toBeCloseTo((b[4] + 2 * f[4]) / 2, 5);
  });

  it("doesn't change with the number of people", () => {
    for (const id of ["izmir-kofte", "karniyarik", "baklava"]) {
      const base = nutritionOf(byId(id));
      for (const people of [1, 4, 7]) {
        const view = scaleRecipe(byId(id), people);
        // Screens hand over the recipe itself: scaling must leave it as it was.
        expect(view.servings).toBeGreaterThan(0);
        expect(nutritionOf(byId(id))).toEqual(base);
      }
    }
  });

  it("frying: the oil the food takes up, not the oil in the pan", () => {
    const n = ok(byId("patates-kizartmasi"));
    expect(n.oilLeft).toBe(true);
    const oil = byId("patates-kizartmasi").ingredients.find((i) => i.name === "Sıvı yağ")!;
    expect(n.perServing.fat * 4).toBeLessThan(edibleGrams("vegetable-oil", oil.quantity!, oil.unit)! / 2);
    // A small amount is eaten whole; an imported recipe with a litre is a bath.
    expect(ok(own([ing("Patates", 500, "g"), ing("Zeytinyağı", 2, "yemek kaşığı")])).oilLeft).toBe(false);
    expect(ok(own([ing("Patates", 500, "g"), ing("Sıvı yağ", 1, "l")])).oilLeft).toBe(true);
  });

  it("every catalog recipe with much oil is listed as frying or as eaten", () => {
    const listed = new Set([...Object.keys(FRYING), ...ALL_OIL_EATEN]);
    const much = catalogRecipes.filter((r) =>
      r.ingredients.some((i) => {
        const key = INGREDIENT_CATALOG.find((c) => c.name === i.name)?.key;
        if (!key || !["vegetable-oil", "sunflower-oil", "olive-oil", "hazelnut-oil"].includes(key) || i.quantity == null) return false;
        return (edibleGrams(key, i.quantity, i.unit) ?? 0) >= (/kızart/i.test(i.note ?? "") ? 88 : 91);
      }),
    );
    expect(much.map((r) => r.id).filter((id) => !listed.has(id))).toEqual([]);
    for (const id of [...listed, ...Object.keys(USE)]) expect(byId(id), id).toBeTruthy();
  });

  it("extras on the side are named, not counted", () => {
    const with_ = ok(own([ing("Un", 200, "g"), ing("Süzme yoğurt", 200, "g", "servis için")]));
    expect(with_.notCounted).toEqual(["Süzme yoğurt"]);
    expect(with_.perServing.kcal).toBeCloseTo(ok(own([ing("Un", 200, "g")])).perServing.kcal, 5);
  });

  it("no values when something that matters is missing", () => {
    expect(nutritionOf(own([ing("Un", 200, "g"), ing("Kıyma", null, null)]))).toEqual({ ok: false, reason: "amounts", ingredients: ["Kıyma"] });
    expect(nutritionOf(own([ing("Un", 200, "g"), ing("Ejderha meyvesi tozu", 100, "g")]))).toMatchObject({ ok: false, reason: "unknown", ingredients: ["Ejderha meyvesi tozu"] });
    expect(nutritionOf(own([]))).toMatchObject({ ok: false, reason: "amounts" });
    expect(nutritionOf(own([ing("Un", 200, "g")], 0))).toMatchObject({ ok: false, reason: "amounts" });
    // Salt and spices without an amount change nothing.
    expect(nutritionOf(own([ing("Un", 200, "g"), ing("Tuz", null, null), ing("Karabiber", null, null)])).ok).toBe(true);
  });

  it("an imported recipe works with its own spelling, in both languages", () => {
    const tr = ok(own([ing("tereyağı", 50, "g"), ing("un", 1, "su bardağı")]));
    const en = ok(own([ing("butter", 50, "g"), ing("flour", 1, "su bardağı")]));
    expect(en.perServing.kcal).toBeCloseTo(tr.perServing.kcal, 5);
  });

  it("shows rounded numbers and leaves out what the source doesn't know", () => {
    const n = { kcal: 423.4, protein: 12.6, carbs: 40.2, fat: 9.5, saturated: null, sugar: 3.2, fiber: 4.4, alcohol: 0 };
    expect(shownNutrition(n)).toMatchObject({ kcal: 420, protein: 13, carbs: 40, fat: 10 });
    expect(nutrientRows(n).map((r) => r.key)).toEqual(["protein", "carbs", "sugar", "fiber", "fat"]);
  });
});

describe("the catalog", () => {
  it("has values for every recipe but one", () => {
    expect(catalogRecipes.filter((r) => !nutritionOf(r).ok).map((r) => r.id)).toEqual(["kelle-paca-corbasi"]);
  });

  it("energy is within 15% of protein, carbohydrate, fat and alcohol", () => {
    const off = catalogRecipes.flatMap((r) => {
      const n = nutritionOf(r);
      if (!n.ok) return [];
      const { kcal, protein, carbs, fat, alcohol } = n.perServing;
      const sum = 4 * protein + 4 * carbs + 9 * fat + 7 * alcohol;
      return Math.abs(kcal - sum) > sum * 0.15 ? [r.id] : [];
    });
    expect(off).toEqual([]);
  });

  it("stays in a believable range; the exceptions were read one by one (docs/NUTRITION.md)", () => {
    const odd = catalogRecipes.filter((r) => {
      const n = nutritionOf(r);
      return n.ok && (n.perServing.kcal < 50 || n.perServing.kcal > 1000);
    });
    expect(odd.map((r) => r.id).sort()).toMatchInlineSnapshot(`
      [
        "biber-kizartmasi",
        "cornish-pasty",
        "eggs-benedict",
        "findikli-kurabiye",
        "kunefe",
        "kuzu-kaburga-dolmasi",
        "pacanga-boregi",
        "perde-pilavi",
        "steak-frites",
        "tursu",
      ]
    `);
  });
});
