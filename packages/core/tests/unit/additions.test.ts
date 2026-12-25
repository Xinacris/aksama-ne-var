import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createDataContext } from "../../src/data/context";
import { memoryStore } from "../../src/data/storage";
import { additionProblems } from "../../src/recipes/additionProblems";
import { additionsToRecipes, fetchAdditions, nextMonday, readAdditions } from "../../src/recipes/additions";
import { catalogRecipes } from "../../src/recipes/catalog";
import { qualityProblems } from "../../src/recipes/quality";
import { scalingProblems } from "../../src/recipes/scalingValidate";
import type { CatalogRecipe } from "../../src/recipes/schema";

const dish = (JSON.parse(readFileSync(new URL("../../data/recipes/turkish/main-1.json", import.meta.url), "utf8")) as CatalogRecipe[]).find((r) => !qualityProblems(r).length && r.steps.some((s) => s.timerSeconds))!;
const fresh = (p: Partial<CatalogRecipe> = {}): CatalogRecipe => ({ ...dish, id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", slug: "yeni-yemek", title: { tr: "Yepyeni yemek", en: "Brand new dish" }, ...p });
const ok = (body: unknown) => async () => ({ ok: true, status: 200, json: async () => body });
const offline = async () => {
  throw new Error("offline");
};

describe("catalog additions on the device", () => {
  it("adds published recipes to the list and keeps them for offline", async () => {
    const store = memoryStore();
    const got = await fetchAdditions(store, ok({ recipes: [{ recipe: fresh(), scaling: { minServings: 2 } }] }));
    expect(got!.map((r) => [r.id, r.householdId, r.scaling?.minServings])).toEqual([["yeni-yemek", null, 2]]);
    // The next start has no connection: the last copy is there from the first moment.
    expect(await fetchAdditions(store, offline)).toBeNull();
    const list = await createDataContext({ store }).repos.recipes.list(null);
    expect(list.length).toBe(catalogRecipes.length + 1);
    expect(list.at(-1)!.name).toBe("Yepyeni yemek");
  });
  it("falls back to the bundled catalog when nothing was ever fetched or the copy is broken", async () => {
    const store = memoryStore();
    expect(await fetchAdditions(store, offline)).toBeNull();
    store.setItem("anv.catalogAdditions", "{broken");
    expect(readAdditions(store)).toEqual([]);
    expect((await createDataContext({ store }).repos.recipes.list(null)).length).toBe(catalogRecipes.length);
  });
  it("keeps the last copy when the server can't say", async () => {
    const store = memoryStore();
    await fetchAdditions(store, ok({ recipes: [{ recipe: fresh() }] }));
    expect(await fetchAdditions(store, ok({ recipes: null }))).toBeNull();
    expect(readAdditions(store).length).toBe(1);
  });
  it("skips what this version can't read and what it already has", () => {
    const strange = fresh({ slug: "tuhaf", ingredients: [{ ...dish.ingredients[0], pantryKey: "from-the-future" }] });
    expect(additionsToRecipes([{ recipe: strange }, { recipe: dish }, { recipe: 5 }, null, { recipe: fresh() }]).map((r) => r.id)).toEqual(["yeni-yemek"]);
  });
  it("updates a running app, and says when nothing changed", async () => {
    const ctx = createDataContext({ store: memoryStore() });
    const rows = additionsToRecipes([{ recipe: fresh() }]);
    expect([ctx.setCatalogAdditions(rows), ctx.setCatalogAdditions(rows)]).toEqual([true, false]);
    expect((await ctx.repos.recipes.get("yeni-yemek"))!.name).toBe("Yepyeni yemek");
    expect(ctx.setCatalogAdditions([])).toBe(true);
    expect((await ctx.repos.recipes.list(null)).length).toBe(catalogRecipes.length);
  });
});

describe("what may be published", () => {
  it("accepts a sound recipe", () => expect(additionProblems(fresh(), null)).toEqual([]));
  it("refuses duplicate titles and slugs, here and among the other additions", () => {
    expect(additionProblems(fresh({ title: { ...dish.title } }), null).join()).toContain("already in the catalog");
    expect(additionProblems(fresh({ slug: dish.slug }), null).join()).toContain("is taken");
    const other = [{ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", slug: "x", titles: ["YEPYENİ Yemek"] }];
    expect(additionProblems(fresh(), null, other).join()).toContain("already in the catalog");
    expect(additionProblems(fresh(), null, [{ ...other[0], id: fresh().id }])).toEqual([]);
  });
  it("refuses pork, unknown pantry keys, and wine without a substitute", () => {
    const ing = (p: object) => fresh({ ingredients: [...dish.ingredients.slice(0, 5), { ...dish.ingredients[5], ...p }] });
    expect(additionProblems(ing({ name: { tr: "Jambon", en: "Ham" } }), null).join()).toContain("pork");
    expect(additionProblems(ing({ pantryKey: "nope" }), { minServings: 1 }).join()).toContain("unknown pantryKey");
    expect(additionProblems(ing({ pantryKey: "red-wine" }), null).join()).toContain("alcohol-free substitute");
  });
  it("checks the scaling labels too", () => expect(additionProblems(fresh(), { steps: { "99": { time: "fixed" } } }).join()).toContain("no such step"));
});

describe("scaling labels", () => {
  const timed = dish.steps.findIndex((s) => s.timerSeconds);
  it("needs a type for every timed step when complete", () => {
    expect(scalingProblems(dish, {}, { complete: true }).join()).toContain("timed step without a type");
    expect(scalingProblems(dish, {})).toEqual([]);
  });
  it("catches texts that aren't the original, and TR/EN that differ", () => {
    const t = dish.steps[timed].text;
    const p = (s: string) => `{{0|1|g|${s[0]}}}${s.slice(1)}`;
    expect(scalingProblems(dish, { steps: { [timed]: { text: { tr: `${t.tr} x`, en: t.en } } } }).join()).toContain("not the original text");
    expect(scalingProblems(dish, { steps: { [timed]: { text: { tr: p(t.tr), en: t.en } } } }).join()).toContain("different placeholders");
    expect(scalingProblems(dish, { steps: { [timed]: { text: { tr: p(t.tr), en: p(t.en) } } } })).toEqual([]);
  });
  it("catches a batch without a size and a minimum above the recipe", () => {
    expect(scalingProblems(dish, { steps: { [timed]: { time: "batch" } } }).join()).toContain("servingsPerBatch");
    expect(scalingProblems(dish, { minServings: dish.servings + 1 }).join()).toContain("minServings");
  });
});

it("publishes next Monday morning, Istanbul time", () => {
  // Friday 25 Dec 2026; Sunday 23:30 in Istanbul; a Monday.
  expect(nextMonday(new Date("2026-12-25T10:00:00Z")).toISOString()).toBe("2026-12-28T03:00:00.000Z");
  expect(nextMonday(new Date("2026-12-27T20:30:00Z")).toISOString()).toBe("2026-12-28T03:00:00.000Z");
  expect(nextMonday(new Date("2026-12-28T10:00:00Z")).toISOString()).toBe("2027-01-04T03:00:00.000Z");
});
