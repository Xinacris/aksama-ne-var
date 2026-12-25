import { afterEach, describe, expect, it } from "vitest";
import type { Ingredient, Recipe, Unit } from "@/data/models";
import { setLocale } from "@/i18n";
import { catalogRecipes } from "@/recipes/catalog";
import { cookServings, mentionsAmount, placeholders, recipeNeeds, recipeScalingSchema, renderTemplate, roundAmount, scaleRecipe, scaleTypeOf, templateBase, type RecipeScaling } from "@/domain/scaling";
import { generateList } from "@/domain/shopping";
import { formatIngredientQuantity } from "@/domain/shopping";

const ing = (name: string, quantity: number | null, unit: Unit | null, extra: Partial<Ingredient> = {}): Ingredient => ({ name, quantity, unit, side: "market", aisle: "Diğer", ...extra });
function recipe(servings: number, ingredients: Ingredient[], extra: Partial<Recipe> = {}): Recipe {
  return { ...catalogRecipes[0], id: "x", householdId: "11111111-1111-4111-8111-111111111111", servings, ingredients, steps: [], prepItems: [], prepMinutes: 10, cookMinutes: 30, timeNote: undefined, translations: undefined, ...extra };
}
const amounts = (r: Recipe) => r.ingredients.map(formatIngredientQuantity);

afterEach(() => setLocale("tr"));

describe("ratio 1", () => {
  it("leaves every catalog recipe exactly as written", () => {
    for (const r of catalogRecipes) {
      const s = scaleRecipe(r, r.servings);
      expect(s.ingredients).toEqual(r.ingredients);
      expect(s.steps).toEqual(r.steps);
      expect(s.cookMinutes).toBe(r.cookMinutes);
      expect(s.timeNote).toBe(r.timeNote);
      expect(recipeNeeds(r, r.servings)).toBe(r);
    }
  });
});

describe("scale types", () => {
  it("label → ingredient default → countable unit → linear", () => {
    expect(scaleTypeOf(ing("Tuz", 1, "çay kaşığı"))).toBe("seasoning");
    expect(scaleTypeOf(ing("Tuz", 1, "çay kaşığı"), "fixed")).toBe("fixed");
    expect(scaleTypeOf(ing("Yumurta", 2, "adet"))).toBe("whole");
    expect(scaleTypeOf(ing("Ayçiçek yağı", 3, "yemek kaşığı"))).toBe("pan");
    expect(scaleTypeOf(ing("Tuz", 1, "tutam"))).toBe("fixed");
    expect(scaleTypeOf(ing("Defne yaprağı", 2, "adet"))).toBe("fixed");
    expect(scaleTypeOf(ing("Kıyma", 500, "g"))).toBe("linear");
    expect(scaleTypeOf(ing("Hiç bilinmeyen şey", 2, "su bardağı"))).toBe("linear");
  });
});

describe("amounts", () => {
  const base = recipe(4, [ing("Kıyma", 500, "g"), ing("Yumurta", 2, "adet"), ing("Kuru soğan", 1, "adet"), ing("Tuz", 1, "çay kaşığı"), ing("Domates (konserve)", 1, "kutu"), ing("Ayçiçek yağı", 4, "yemek kaşığı"), ing("Karabiber", null, null)]);
  it("4 → 1", () => {
    expect(amounts(scaleRecipe(base, 1))).toEqual(["130 g", "1", "0,5", "0,25 çay kaşığı", "1 kutu", "2 yemek kaşığı", ""]);
  });
  it("4 → 2", () => {
    expect(amounts(scaleRecipe(base, 2))).toEqual(["250 g", "1", "0,5", "0,5 çay kaşığı", "1 kutu", "2,75 yemek kaşığı", ""]);
  });
  it("4 → 6: seasoning grows slower and says so", () => {
    const s = scaleRecipe(base, 6);
    expect(amounts(s)).toEqual(["750 g", "3", "1,5", "1,5 çay kaşığı", "2 kutu", "5 yemek kaşığı", ""]);
    expect(s.ingredients[3].tasteHint).toBe(true);
    expect(scaleRecipe(base, 2).ingredients[3].tasteHint).toBeUndefined();
  });
  it("2 → 7, with units that read better", () => {
    const s = scaleRecipe(recipe(2, [ing("Un", 300, "g"), ing("Yumurta", 1, "adet"), ing("Süt", 400, "ml"), ing("Şeker", 2, "çay kaşığı")]), 7);
    expect(amounts(s)).toEqual(["1,05 kg", "4", "1,4 l", "2,25 yemek kaşığı"]);
  });
  it("a 1-egg recipe halved still takes one egg, and tins and packets are never 0", () => {
    const s = scaleRecipe(recipe(2, [ing("Yumurta", 1, "adet"), ing("Kabartma tozu", 1, "paket"), ing("Sarımsak", 1, "diş")]), 1);
    expect(s.ingredients.map((i) => i.quantity)).toEqual([1, 1, 1]);
  });
  it("substitutes scale by their own nature", () => {
    const wine = ing("Beyaz şarap", 200, "ml", { substitute: { name: "Limon suyu", quantity: 100, unit: "ml" } as Ingredient["substitute"] });
    const s = scaleRecipe(recipe(4, [wine]), 2);
    expect(s.ingredients[0].quantity).toBe(100);
    expect(s.ingredients[0].substitute?.quantity).toBe(50);
  });
  it("a spoon becomes a smaller spoon instead of an unmeasurable fraction", () => {
    expect(roundAmount(0.25, 1, "yemek kaşığı", "Un")).toEqual({ quantity: 0.75, unit: "çay kaşığı" });
    expect(roundAmount(1000, 500, "g", "Un")).toEqual({ quantity: 1, unit: "kg" });
    expect(roundAmount(67, 200, "g", "Un")).toEqual({ quantity: 65, unit: "g" });
    // A packet stays whole, unless the recipe labels it `linear` (yeast).
    expect(roundAmount(0.25, 1, "paket", "Instant maya")).toEqual({ quantity: 1, unit: "paket" });
    expect(roundAmount(0.25, 1, "paket", "Instant maya", "linear")).toEqual({ quantity: 0.25, unit: "paket" });
    expect(roundAmount(1.5, 1, "paket", "Instant maya", "linear")).toEqual({ quantity: 1.5, unit: "paket" });
  });
  it("no catalog amount is ever zero, negative, or moves the wrong way", () => {
    for (const r of catalogRecipes)
      for (const n of [1, 2, 4, 6, 8, 12]) {
        const s = scaleRecipe(r, n);
        s.ingredients.forEach((i, k) => {
          const was = r.ingredients[k].quantity;
          if (was === null) return expect(i.quantity).toBeNull();
          expect(i.quantity, `${r.id} ${i.name} @${n}`).toBeGreaterThan(0);
          if (i.unit === r.ingredients[k].unit) {
            if (n < r.servings) expect(i.quantity!, `${r.id} ${i.name} @${n}`).toBeLessThanOrEqual(was);
            if (n > r.servings) expect(i.quantity!, `${r.id} ${i.name} @${n}`).toBeGreaterThanOrEqual(was);
          }
        });
      }
  }, 30_000);
});

describe("minServings", () => {
  const cake = recipe(8, [ing("Un", 400, "g")], { scaling: { minServings: 4 }, leftoverDays: 3 });
  it("cooks the minimum and says which", () => {
    expect(cookServings(cake, 1)).toEqual({ base: 8, requested: 1, servings: 4, min: 4 });
    expect(amounts(scaleRecipe(cake, 1))).toEqual(["200 g"]);
    expect(cookServings(cake, 6)).toMatchObject({ servings: 6, min: null });
  });
});

describe("the shopping list", () => {
  it("sums exact amounts and rounds once at the end", () => {
    const r = recipe(4, [ing("Domates", 100, "g")]);
    const needs = [recipeNeeds(r, 1), recipeNeeds(r, 1), recipeNeeds(r, 1)];
    const rows = generateList({ planned: needs, pantry: [], manualItems: [], checks: [], recipesById: new Map([[r.id, r]]) });
    expect(rows[0].amounts).toEqual([{ amount: 75, unit: "g" }]);
    const third = recipeNeeds(recipe(3, [ing("Yumurta", 1, "adet")]), 1);
    const eggs = generateList({ planned: [third, third, third], pantry: [], manualItems: [], checks: [], recipesById: new Map() });
    expect(eggs[0].amounts[0].amount).toBeCloseTo(1);
  });
});

describe("step text", () => {
  const tpl = { tr: "{{0|200|ml|200 ml}} suyu ekle, {{1|2||iki}} yumurtayı kır.", en: "Add {{0|200|ml|200 ml}} water and break {{1|2||two}} eggs." };
  const written = "200 ml suyu ekle, iki yumurtayı kır.";
  const r = recipe(4, [ing("Su", 200, "ml"), ing("Yumurta", 2, "adet")], { steps: [written], scaling: { steps: { "0": { text: tpl } } } });
  it("renders the original wording at base servings and scaled amounts otherwise", () => {
    expect(templateBase(tpl.tr)).toBe(written);
    expect(renderTemplate(tpl.tr, r, 1)).toBe(written);
    expect(scaleRecipe(r, 6).steps[0]).toBe("300 ml suyu ekle, 3 yumurtayı kır.");
    expect(scaleRecipe(r, 6).stepViews[0].baseAmounts).toBe(false);
    expect(placeholders(tpl.en).map((p) => p.ingredient)).toEqual([0, 1]);
  });
  it("an outdated template is ignored; the step says whose amounts it shows", () => {
    const old = { ...r, steps: ["250 ml suyu ekle."] };
    const v = scaleRecipe(old, 6);
    expect(v.steps[0]).toBe("250 ml suyu ekle.");
    expect(v.stepViews[0].baseAmounts).toBe(true);
    expect(scaleRecipe(old, 4).stepViews[0].baseAmounts).toBe(false);
  });
  it("times and temperatures are not ingredient amounts", () => {
    const list = [{ name: "Yumurta" }, { name: "Su" }];
    expect(mentionsAmount("200 derece fırında 25 dakika pişir.", list)).toBe(false);
    expect(mentionsAmount("İki yumurtayı kır.", list)).toBe(true);
    // Times, places and counts of actions near an ingredient are not amounts.
    const mint = [{ name: "Kuru nane", label: "Dried mint" }, { name: "Yoğurt", label: "Yoghurt" }] as Ingredient[];
    for (const x of ["Stir for 5 minutes.", "Cook the mint for 2 minutes, then serve.", "Bir kapta yoğurdu çırp.", "Hamuru 8 eşit parçaya böl."]) expect(mentionsAmount(x, mint), x).toBe(false);
    expect(mentionsAmount("Bir yemek kaşığı yağ ekle.", list)).toBe(true);
    expect(mentionsAmount("Add two eggs.", [{ name: "Yumurta", label: "Egg" } as Ingredient])).toBe(true);
  });
});

describe("step times", () => {
  const steps = ["Köfteleri 6 dakika kızart."];
  const with_ = (scaling: RecipeScaling, items = [ing("Patates", 1, "kg")], s = steps) => recipe(4, items, { steps: s, scaling, cookMinutes: 60 });
  it("fixed by default", () => {
    const s = scaleRecipe(with_({}), 8);
    expect(s.steps).toEqual(steps);
    expect(s.cookMinutes).toBe(60);
  });
  it("batch: one timer per pan, total recomputed", () => {
    const s = scaleRecipe(with_({ steps: { "0": { time: "batch", servingsPerBatch: 4 } } }), 6);
    expect(s.stepViews[0].batches).toEqual({ count: 2, seconds: 360 });
    expect(s.cookMinutes).toBe(66);
    expect(scaleRecipe(with_({ steps: { "0": { time: "batch", servingsPerBatch: 4 } } }), 2).stepViews[0].batches).toBeNull();
  });
  it("mass: ratio^0.67, clamped, approximate, and the text agrees", () => {
    const m = with_({ steps: { "0": { time: "mass" } } }, undefined, ["Fırında 60 dakika pişir."]);
    const s = scaleRecipe(m, 6);
    expect(s.steps[0]).toBe("Fırında yaklaşık 1 sa 20 dk pişir.");
    expect(s.stepViews[0]).toMatchObject({ approx: true, durations: [{ seconds: 4800 }] });
    expect(s.cookMinutes).toBe(80);
    expect(scaleRecipe(m, 12).stepViews[0].durations[0].seconds).toBe(95 * 60);
    expect(scaleRecipe(m, 1).stepViews[0].durations[0].seconds).toBe(35 * 60);
  });
  it("never shortens poultry, mince, fish or egg without a doneness cue", () => {
    const steps = ["Fırında 60 dakika pişir."];
    const chicken = [ing("Tavuk but", 1, "kg")];
    const cue = { tr: "suyu berrak akınca", en: "when the juices run clear" };
    expect(scaleRecipe(with_({ steps: { "0": { time: "mass" } } }, chicken, steps), 2).steps[0]).toBe(steps[0]);
    const safe = scaleRecipe(with_({ steps: { "0": { time: "mass", cue } } }, chicken, steps), 2);
    expect(safe.stepViews[0].durations[0].seconds).toBeLessThan(3600);
    expect(safe.stepViews[0].cue).toBe(cue.tr);
  });
});

describe("labels", () => {
  it("bad labels are rejected by the schema", () => {
    expect(recipeScalingSchema.safeParse({ ingredients: { "0": "pan" }, minServings: 4 }).success).toBe(true);
    expect(recipeScalingSchema.safeParse({ ingredients: { a: "pan" } }).success).toBe(false);
    expect(recipeScalingSchema.safeParse({ steps: { "0": { time: "slow" } } }).success).toBe(false);
  });
});
