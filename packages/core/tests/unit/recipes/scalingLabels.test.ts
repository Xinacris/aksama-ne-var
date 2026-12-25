import { expect, it } from "vitest";
import { CATALOG_FILES } from "../../../data/recipes/index";
import { SCALING_FILES } from "../../../data/scaling/index";
import { scaleRecipe, scalingOf } from "../../../src/domain/scaling";
import { catalogRecipes } from "../../../src/recipes/catalog";
import { labelHash, type LabelFile } from "../../../src/recipes/scalingLabels";
import { CHECK_SERVINGS, scalingProblems } from "../../../src/recipes/scalingValidate";
import type { CatalogRecipe } from "../../../src/recipes/schema";

const byId = new Map(Object.values(CATALOG_FILES).flatMap((rows) => (rows as CatalogRecipe[]).map((c) => [c.id, c] as const)));

it("every stored label belongs to a recipe, was written for its current text, and passes the validator", { timeout: 60_000 }, () => {
  const problems: string[] = [];
  for (const [file, rows] of Object.entries(SCALING_FILES))
    for (const [id, { hash, labels }] of Object.entries(rows as LabelFile)) {
      const c = byId.get(id);
      if (!c) problems.push(`${file}: ${id} is no recipe`);
      else if (hash !== labelHash(c)) problems.push(`${file}: ${c.slug} was changed after it was labelled`);
      else problems.push(...scalingProblems(c, labels, { complete: true }).map((p) => `${c.slug}: ${p}`));
    }
  expect(problems).toEqual([]);
});

it("yeast and baking powder follow the flour, not the packet", () => {
  for (const r of catalogRecipes)
    r.ingredients.forEach((g, i) => {
      if (g.unit !== "paket" || !/maya|kabartma/i.test(g.name)) return;
      const s = scaleRecipe(r, 1);
      expect(s.ingredients[i].quantity! / g.quantity!, r.name).toBeLessThanOrEqual((s.servings / r.servings) * 1.5);
    });
});

it("the app reads the labels, and no recipe changes at its own servings", { timeout: 60_000 }, () => {
  const labelled = catalogRecipes.filter((r) => Object.keys(scalingOf(r)).length);
  expect(labelled.length).toBeGreaterThan(0);
  for (const r of catalogRecipes) {
    const same = scaleRecipe(r, Math.max(r.servings, scalingOf(r).minServings ?? 1));
    expect([same.steps, same.ingredients.map((i) => i.quantity)]).toEqual([r.steps, r.ingredients.map((i) => i.quantity)]);
    for (const n of CHECK_SERVINGS) expect(scaleRecipe(r, n).steps.join(" ")).not.toMatch(/\{\{|\}\}|NaN|undefined/);
  }
});
