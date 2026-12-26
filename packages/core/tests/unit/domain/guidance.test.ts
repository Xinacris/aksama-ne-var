import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { GUIDANCE_FILES } from "../../../data/guidance/index";
import { GLOSSARY } from "../../../data/guidance/glossary";
import { SAFETY_NOTES } from "../../../data/guidance/safety";
import { CATALOG_FILES } from "../../../data/recipes/index";
import { glossaryParts } from "@/domain/glossary";
import { guidanceHash, renderGuidance, usableGuidance, type Guidance } from "@/domain/guidance";
import { safetyFor, safetyNotes } from "@/domain/safety";
import { scalingOf } from "@/domain/scaling";
import { INGREDIENT_CATALOG } from "@/data/seed/ingredients";
import { setLocale } from "@/i18n";
import { guidanceFile, loadGuidance } from "@/recipes/guidance";
import { guidanceProblems } from "@/recipes/guidanceValidate";
import { catalogToRecipe } from "@/recipes/load";
import type { CatalogRecipe } from "@/recipes/schema";
import "@/recipes/scalingLabels";

const all = Object.values(CATALOG_FILES).flat() as CatalogRecipe[];
const bySlug = new Map(all.map((c) => [c.slug, c]));
const sote = bySlug.get("tavuk-sote")!;
const examples = JSON.parse(readFileSync(path.join(import.meta.dirname, "../../../data/guidance/agent/examples.json"), "utf8")) as Record<string, Omit<Guidance, "hash">>;
const raw = catalogToRecipe(sote);
const scaling = scalingOf(raw);
/** Label cues win, so the example's own is left out where the step has one (as guidance-batch.ts does). */
const good = (): Guidance => ({ hash: guidanceHash(raw), ...structuredClone(examples["tavuk-sote"]) });
const problems = (change: (g: Guidance) => void) => {
  const g = good();
  change(g);
  return guidanceProblems(sote, g, scaling).join("\n");
};

beforeEach(() => setLocale("tr"));

describe("guidance text", () => {
  it("only belongs to the text it was written for", () => {
    const g = { hash: guidanceHash(raw), ...examples["tavuk-sote"].tr };
    expect(usableGuidance(raw, g)).not.toBeNull();
    expect(usableGuidance({ ...raw, steps: raw.steps.map((s, i) => (i ? s : `${s} `)) }, g)).toBeNull();
    expect(usableGuidance({ ...raw, servings: 6 }, g)).toBeNull();
    expect(usableGuidance(raw, null)).toBeNull();
  });
  it("shows amounts for the people cooked for, in the current language", () => {
    expect(renderGuidance("{{8}} yağı ekle", raw, 4)).toBe("2 yemek kaşığı yağı ekle");
    expect(renderGuidance("{{0}}", raw, 8)).toBe("1,4 kg");
    setLocale("en");
    expect(renderGuidance("add {{8}} of oil", raw, 4)).toBe("add 2 tbsp (30 ml) of oil");
  });
  it("never goes below the recipe's minimum", () => {
    const k = catalogToRecipe(bySlug.get("karniyarik")!);
    expect(renderGuidance("{{1}}", k, 1)).toBe(renderGuidance("{{1}}", k, 2));
  });
});

describe("loading", () => {
  it("finds a recipe's file from its own fields and gives the language asked for", async () => {
    expect((await loadGuidance(raw, "tr"))?.prep[1]).toContain("yemeklik");
    expect((await loadGuidance(raw, "en"))?.prep[1]).toContain("chickpea");
  });
  it("gives nothing for a household's own recipe, a changed one or one without guidance", async () => {
    expect(await loadGuidance({ ...raw, householdId: "11111111-1111-4111-8111-111111111111" }, "tr")).toBeNull();
    expect(await loadGuidance({ ...raw, steps: [...raw.steps].reverse() }, "tr")).toBeNull();
    expect(await loadGuidance({ ...raw, catalogId: undefined }, "tr")).toBeNull();
  });
  it("prefers what the owner wrote by hand for an added recipe", async () => {
    const own = { ...raw, guidance: { ...good(), tr: { ...good().tr, equipment: ["Tava"] } } };
    expect((await loadGuidance(own, "tr"))?.equipment).toEqual(["Tava"]);
  });
});

describe("validator", () => {
  it("accepts the examples", () => expect(problems(() => {})).toBe(""));
  it.each<[string, (g: Guidance) => void, string]>([
    ["another version", (g) => (g.hash = "0".repeat(16)), "another version"],
    ["a missing step", (g) => g.en.steps.pop(), "en.steps: 5 entries"],
    ["a list that differs between languages", (g) => g.tr.prep.pop(), "prep: 4 items in TR, 5 in EN"],
    ["different placeholders", (g) => (g.en.steps[1].how[0] = "Add the oil."), "different placeholders"],
    ["a cue in one language only", (g) => delete g.en.steps[0].cue, "only in one language"],
    ["an ingredient the recipe lacks", (g) => (g.tr.steps[1].how[0] = "{{8}} yağa biraz ceviz at."), "ceviz"],
    ["the same in English", (g) => (g.en.prep[0] = "Chop the walnuts."), "walnuts"],
    ["an invented temperature", (g) => (g.tr.steps[1].how[1] = "Fırını 180°C yap."), "180°C isn't in the recipe"],
    ["an invented time", (g) => (g.tr.steps[2].how[1] = "7 dakika pişir."), "isn't a time of this step"],
    ["an amount written out", (g) => (g.tr.steps[0].how[0] = "700 g tavuğu kurula."), "written out"],
    ["a number from nowhere", (g) => (g.en.prep[4] = "Wipe all 45 mushrooms."), "number 45"],
    ["an unknown placeholder", (g) => (g.tr.steps[1].how[0] = "{{42}} ekle."), "no such ingredient"],
    ["an ingredient without an amount", (g) => (g.tr.steps[5].how[1] = "{{9}} at."), "it has no amount"],
    ["a word nobody explains", (g) => (g.en.steps[5].how[0] = "Baste it with the sauce."), "isn't explained"],
    ["a line too long to read while cooking", (g) => (g.tr.prep[0] = "a ".repeat(200)), "at most 260"],
    ["a timed step without a cue", (g) => { delete g.tr.steps[2].cue; delete g.en.steps[2].cue; }, "a timed step needs one"],
  ])("refuses %s", (_name, change, said) => expect(problems(change)).toContain(said));
  it("repeats a time only where it doesn't change with the amount", () => {
    expect(problems((g) => { g.tr.steps[2].how[1] = "Soğanı ekle, 5 dakika karıştır."; })).toBe("");
    const mass = { steps: { "2": { time: "mass" as const, cue: { tr: "yumuşayınca", en: "soft" } } } };
    const g = good();
    g.tr.steps[2].how[1] = "Soğanı ekle, 5 dakika karıştır.";
    delete g.tr.steps[2].cue;
    delete g.en.steps[2].cue;
    expect(guidanceProblems(sote, g, mass).join()).toContain("changes with the amount");
  });
});

describe("the catalog's files", () => {
  it("hold only sound guidance, each in the file its recipe is looked up in", async () => {
    const byId = new Map(all.map((c) => [c.id, c]));
    let n = 0;
    for (const [file, load] of Object.entries(GUIDANCE_FILES)) {
      const tr = (await load.tr()).default;
      const en = (await load.en()).default;
      expect(Object.keys(en)).toEqual(Object.keys(tr));
      for (const id of Object.keys(tr)) {
        const c = byId.get(id)!;
        const r = catalogToRecipe(c);
        const { hash, ...text } = tr[id];
        const { hash: hashEn, ...textEn } = en[id];
        expect(hashEn).toBe(hash);
        expect(guidanceFile(r)).toBe(file);
        expect([c.slug, ...guidanceProblems(c, { hash, tr: text, en: textEn }, scalingOf(r))]).toEqual([c.slug]);
        n++;
      }
    }
    expect(n).toBeGreaterThanOrEqual(3);
  }, 120_000);
});

describe("glossary", () => {
  const terms = (text: string, l: "tr" | "en") => glossaryParts(text, l).flatMap((p) => (p.term ? [p.term.id] : []));
  it("has 40 to 70 terms, each finding its own name", () => {
    expect(GLOSSARY.length).toBeGreaterThanOrEqual(40);
    expect(GLOSSARY.length).toBeLessThanOrEqual(70);
    expect(new Set(GLOSSARY.map((g) => g.id)).size).toBe(GLOSSARY.length);
    for (const g of GLOSSARY) for (const l of ["tr", "en"] as const) expect(() => new RegExp(g[l].match, "u")).not.toThrow();
  });
  it("finds words with their endings and keeps the text whole", () => {
    const text = "Soğanı kısık ateşte kavururken İRMİĞİ karıştır.";
    expect(glossaryParts(text, "tr").map((p) => p.text).join("")).toBe(text);
    expect(terms(text, "tr")).toEqual(["low-heat", "saute"]);
    expect(terms("Simmer over low heat until al dente.", "en")).toEqual(["simmer", "low-heat", "al-dente"]);
  });
  it.each([
    ["Kavurma dilimlerini diz", "tr"],
    ["Yoğurdu ekle", "tr"],
    ["Kıymayı ekle", "tr"],
    ["Kaynar suyu dök", "tr"],
    ["Süzme yoğurdu koy", "tr"],
    ["Süzgece koy", "tr"],
    ["Ateşi kısma", "tr"],
    ["Steaming hot", "en"],
    ["Add the skimmed milk", "en"],
  ] as const)("doesn't take a food for a method: %s", (text, l) => expect(terms(text, l)).toEqual([]));
  it("links a word once per screen", () => {
    const seen = new Set<string>();
    expect(glossaryParts("Kavur.", "tr", seen).some((p) => p.term)).toBe(true);
    expect(glossaryParts("Kavur.", "tr", seen).some((p) => p.term)).toBe(false);
  });
});

describe("safety notes", () => {
  const ids = (slug: string) => safetyNotes(catalogToRecipe(bySlug.get(slug)!)).map((n) => n.note.id);
  it("follow the ingredients", () => {
    expect(ids("tavuk-sote")).toEqual(["poultry", "leftovers"]);
    expect(ids("izmir-kofte")).toEqual(["mince", "leftovers"]);
    expect(ids("menemen")[0]).toBe("egg");
    expect(ids("mercimek-corbasi")).not.toContain("beans");
  });
  it("cover every raw meat, poultry, fish and egg we sell", () => {
    const cooked = /sucuk|pastirma|kavurma|sausage|salami|smoked|bacon|lakerda|tuna-canned|anchovy-fillet|beef-bone|tail-fat/;
    const missed = INGREDIENT_CATALOG.filter((c) => c.aisle === "Kasap" && !cooked.test(c.key)).filter((c) => safetyNotes({ steps: [], leftoverDays: 3, ingredients: [{ name: c.name, quantity: 1, unit: "g", side: c.side, aisle: c.aisle }] }).length < 2);
    expect(missed.map((c) => c.key)).toEqual([]);
  });
  it("give way to a recipe that is at least as strict", () => {
    const limit = (steps: string[], days = 3) => Object.fromEntries(safetyNotes({ ...raw, steps, leftoverDays: days }).map((n) => [n.note.id, n.limit]));
    expect(limit(["İç sıcaklığı 75°C olana kadar pişir."]).poultry).toBe(false);
    expect(limit(["İç sıcaklığı 65°C olana kadar pişir."]).poultry).toBe(true);
    expect(limit(["180°C fırında, ortası pişene kadar tut."]).poultry).toBe(true);
    expect(limit([], 2).leftovers).toBe(false);
    expect(limit([], 3).leftovers).toBe(true);
  });
  it("are said once for an evening", () => {
    const list = safetyFor(["tavuk-sote", "izmir-kofte"].map((s) => catalogToRecipe(bySlug.get(s)!)));
    expect(list.map((n) => n.note.id)).toEqual(["poultry", "mince", "leftovers"]);
  });
  it("carry the official temperatures", () => expect(Object.fromEntries(SAFETY_NOTES.filter((n) => n.celsius).map((n) => [n.id, n.celsius]))).toEqual({ poultry: 74, mince: 71, offal: 71, cut: 63, fish: 63 }));
});
