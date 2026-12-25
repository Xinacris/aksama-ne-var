import { expect, it } from "vitest";
import { CATALOG_FILES } from "../../../data/recipes/index";
import type { CatalogRecipe } from "../../../src/recipes/schema";
import { catalogRecipes } from "../../../src/recipes/catalog";
import { scalingOf } from "../../../src/domain/scaling";

const all = Object.values(CATALOG_FILES).flatMap((rows) => rows as CatalogRecipe[]);
const has = (c: CatalogRecipe, re: RegExp) => c.ingredients.some((i) => re.test(i.name.en) && !/stock|smoked|cube/i.test(i.name.en));
const guilty = (which: RegExp, bad: RegExp) =>
  all.filter((c) => has(c, which)).flatMap((c) => [...(c.description ? [c.description] : []), ...c.steps.map((s) => s.text)].filter((t) => bad.test(`${t.tr} | ${t.en}`)).map((t) => `${c.slug}: ${t.en}`));

it("no recipe tells the cook to wash raw poultry", () => {
  expect(guilty(/chicken|turkey|duck|quail/i, /(rinse|wash) the (raw )?(chicken|turkey|duck|quail|livers)|(tavu[kğ]|hindi|ördek|bıldırcın)\S*( \S+){0,3} (yıka|çalkala)/i)).toEqual([]);
});

it("liver, mince and poultry are never left pink", () => {
  const pink = /(stay|still|leaving|slightly|little)[^.|]* pink|pembe (kal(sın|malı|acak|ınca)|bırak)/i;
  expect(guilty(/liver|kidney|minced|mince|chicken|turkey/i, pink)).toEqual([]);
  const cues = catalogRecipes.flatMap((r) => Object.values(scalingOf(r).steps ?? {}).flatMap((s) => (s.cue && pink.test(`${s.cue.tr} | ${s.cue.en}`) ? [`${r.name}: ${s.cue.en}`] : [])));
  expect(cues).toEqual([]);
});

it("marinade that touched raw chicken is not brushed on", () => {
  expect(guilty(/chicken/i, /leftover marinade|remaining marinade|kalan marina/i)).toEqual([]);
});
