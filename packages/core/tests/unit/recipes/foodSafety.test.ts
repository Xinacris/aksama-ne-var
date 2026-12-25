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

const bySlug = new Map(all.map((c) => [c.slug, c]));
const step = (slug: string, n: number) => bySlug.get(slug)!.steps[n - 1];

it("raw liver is not rinsed either", () => {
  expect(guilty(/liver/i, /(rinse|wash) the ([a-z]+ )?livers?|ciğer\S*( \S+){0,3} (yıka|çalkala)/i)).toEqual([]);
});

it("anchovies that are only marinated are frozen for 7 days first, and it is said before starting", () => {
  for (const slug of ["hamsi-salatasi", "boquerones-en-vinagre"]) {
    const c = bySlug.get(slug)!;
    expect(c.steps[0].text.tr).toMatch(/-20°C'de en az 7 gün dondur/);
    expect(c.steps[0].text.en).toMatch(/-20°C for at least 7 days/);
    expect(c.timeNote?.tr).toContain("7 gün");
    // 7 full days and a night to thaw.
    expect(c.prepAhead?.[0].when).toBe("-11520min");
    expect(c.prepAhead?.[1]).toMatchObject({ when: "night-before", freezer: true });
  }
  expect(bySlug.get("lakerda-salatasi")!.ingredients[0].pantryKey).toBe("lakerda");
});

it("the steps that decide it name a centre temperature in both languages", () => {
  const want: [string, number, string][] = [["nasi-kuning", 3, "74°C"], ["bildircin-kizartmasi", 3, "74°C"], ["arnavut-cigeri", 5, "71°C"], ["dana-ciger-tava", 4, "71°C"], ["kuzu-ciger-tava", 4, "71°C"], ["klasik-hamburger", 3, "71°C"], ["eggs-benedict", 3, "71°C"]];
  for (const [slug, n, temp] of want) for (const l of ["tr", "en"] as const) expect(step(slug, n).text[l], slug).toContain(temp);
  expect(step("rajma", 2).text.en).toContain("Boil hard for 10 minutes first");
});

it("raw and runny egg says who should not eat it", () => {
  for (const [slug, n] of [["tiramisu", 1], ["cikolatali-mousse", 1], ["cilbir", 2], ["eggs-benedict", 5], ["sahanda-yumurta", 3], ["peynirli-menemen", 5], ["huevos-rotos", 5], ["galette", 4], ["omlet-aux-fines-herbes", 4], ["nasi-goreng", 6], ["full-english", 6]] as const) {
    expect(step(slug, n).text.tr, slug).toContain("Hamileler, küçük çocuklar, yaşlılar");
    expect(step(slug, n).text.en, slug).toMatch(/pregnant women, young children, older people/i);
  }
});
