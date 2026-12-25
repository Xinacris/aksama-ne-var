/**
 * Scaling labels for the catalog, in batches written by subagents (docs/PROGRESS.md › Round 3.7 phase 4).
 *
 *   npx tsx packages/core/scripts/scaling-batch.ts plan               make the batches (once)
 *   npx tsx packages/core/scripts/scaling-batch.ts show <BATCH>       the recipes of a batch, as the agent reads them
 *   npx tsx packages/core/scripts/scaling-batch.ts check <BATCH>      check staging/<BATCH>.json, list exact problems
 *   npx tsx packages/core/scripts/scaling-batch.ts merge <BATCH…>     put what passes into data/scaling (never run by agents)
 *   npx tsx packages/core/scripts/scaling-batch.ts status             what is done, what is left
 *
 * Agents name labels only. Step templates are built here from the exact words the agent points at,
 * so the recipe text can't change.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { CATALOG_FILES } from "../data/recipes/index";
import { UNITS } from "../src/data/models";
import { pantryEntry } from "../src/data/seed/ingredients";
import { SCALE_TYPES } from "../src/data/seed/scalingDefaults";
import { findDurations } from "../src/domain/durations";
import { scaleTypeOf, type RecipeScaling, type StepScaling } from "../src/domain/scaling";
import { labelHash, type LabelFile } from "../src/recipes/scalingLabels";
import { repeatsAmount, scalingProblems, wantsCue } from "../src/recipes/scalingValidate";
import type { CatalogRecipe } from "../src/recipes/schema";

const DATA = path.join(import.meta.dirname, "../data/scaling");
const PLAN = path.join(DATA, "agent/batches.json");
const SIZE = 20;

const cellOf = new Map<string, string>();
const recipes = new Map<string, CatalogRecipe>();
for (const [file, rows] of Object.entries(CATALOG_FILES))
  for (const c of rows as CatalogRecipe[]) {
    recipes.set(c.slug, c);
    cellOf.set(c.slug, file.replace(/\.json$/, "").replace(/-\d+$/, ""));
  }

type Plan = Record<string, string[]>;
const plan = (): Plan => JSON.parse(readFileSync(PLAN, "utf8")) as Plan;
const read = (cell: string) => JSON.parse(readFileSync(path.join(DATA, `${cell}.json`), "utf8")) as LabelFile;
const done = (c: CatalogRecipe) => read(cellOf.get(c.slug)!)[c.id]?.hash === labelHash(c);
const timed = (c: CatalogRecipe, i: number) => findDurations(c.steps[i].text.tr);

// ── what the agent writes ──
const both = z.object({ tr: z.string().trim().min(1), en: z.string().trim().min(1) }).strict();
const stagedStep = z
  .object({
    time: z.enum(["fixed", "mass", "batch"]).optional(),
    servingsPerBatch: z.number().int().min(1).max(20).optional(),
    cue: both.optional(),
    amounts: z.array(z.object({ i: z.number().int().min(0), amount: z.number().positive(), unit: z.enum(UNITS).nullable(), tr: z.string().min(1), en: z.string().min(1) }).strict()).min(1).optional(),
    keep: z.enum(["per-piece", "one-language"]).optional(),
  })
  .strict();
const stagedRecipe = z.object({ ingredients: z.record(z.string(), z.enum(SCALE_TYPES)).optional(), steps: z.record(z.string(), stagedStep).optional(), minServings: z.number().int().min(1).max(20).optional() }).strict();

/** The words → a placeholder; they must stand in the text exactly once. */
function template(text: string, amounts: { i: number; amount: number; unit: string | null; literal: string }[], where: string, problems: string[]): string {
  let out = text;
  for (const a of amounts) {
    const esc = a.literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Whole numbers and words: "2" isn't in "20", "iki" isn't in "ikiye". Already placed fragments don't count.
    const at = new RegExp(`(?<![\\p{L}\\d.,/])${esc}(?!\\d|[.,/]\\d${/\s/.test(a.literal) ? "" : "|\\p{L}"})(?![^{]*\\}\\})`, "gu");
    const n = [...out.matchAll(at)].length;
    if (n !== 1) problems.push(`${where}: "${a.literal}" stands in the text ${n} times; copy the exact words, with enough around the number to be unique`);
    else if (!/\d|[¼½¾]|yarım|çeyrek|bir|iki|üç|dört|beş|altı|yedi|sekiz|half|quarter|\ba\b|\ban\b|one|two|three|four|five|six|seven|eight/i.test(a.literal)) problems.push(`${where}: "${a.literal}" holds no number`);
    else out = out.replace(at, () => `{{${a.i}|${a.amount}|${a.unit ?? ""}|${a.literal}}}`);
  }
  return out;
}

const NUMBERS: Record<string, number> = { yarım: 0.5, çeyrek: 0.25, "½": 0.5, "¼": 0.25, "¾": 0.75, half: 0.5, quarter: 0.25, bir: 1, a: 1, an: 1, one: 1, iki: 2, two: 2, üç: 3, three: 3, dört: 4, four: 4, beş: 5, five: 5, altı: 6, six: 6, yedi: 7, seven: 7, sekiz: 8, eight: 8 };
/** The number in the words, or null when it can't be read for sure. */
function numberIn(literal: string): number | null {
  const d = /(\d+)(?:[.,](\d+)|\/(\d+))?\s*([¼½¾])?/.exec(literal);
  if (d) return d[3] ? Number(d[1]) / Number(d[3]) : Number(d[2] ? `${d[1]}.${d[2]}` : d[1]) + (d[4] ? NUMBERS[d[4]] : 0);
  const w = literal.toLocaleLowerCase("tr").split(/[^\p{L}¼½¾]+/u).map((x) => NUMBERS[x]).filter((x) => x !== undefined);
  return w.length === 1 ? w[0] : null;
}

function build(c: CatalogRecipe, raw: unknown): { labels: RecipeScaling | null; problems: string[] } {
  const p = stagedRecipe.safeParse(raw);
  if (!p.success) return { labels: null, problems: p.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
  const problems: string[] = [];
  const ingredients = Object.fromEntries(
    Object.entries(p.data.ingredients ?? {}).filter(([i, type]) => {
      const ing = c.ingredients[Number(i)];
      if (!ing) return true;
      return scaleTypeOf({ name: pantryEntry(ing.pantryKey)!.name, unit: ing.unit ?? null }) !== type;
    }),
  );
  const steps: Record<string, StepScaling> = {};
  for (const [i, s] of Object.entries(p.data.steps ?? {})) {
    const text = c.steps[Number(i)]?.text;
    if (!text) {
      problems.push(`steps.${i}: no such step`);
      continue;
    }
    const { amounts, keep, ...rest } = s;
    const step: StepScaling = { ...rest };
    // A time type on a step without a time does nothing; its cue is still useful.
    if (!timed(c, Number(i)).length) {
      delete step.time;
      delete step.servingsPerBatch;
    }
    if (amounts) {
      for (const a of amounts) {
        const ing = c.ingredients[a.i];
        if (!ing) problems.push(`steps.${i}: no ingredient ${a.i}`);
        // The words must say the number that is written next to them.
        for (const l of ["tr", "en"] as const) {
          const n = numberIn(a[l]);
          if (n !== null && Math.abs(n - a.amount) > 0.01 && Math.abs(n - a.amount / 1000) > 0.0001 && Math.abs(n - a.amount * 1000) > 0.1) problems.push(`steps.${i}: amount ${a.amount} but the ${l} words "${a[l]}" say ${n}`);
        }
      }
      step.text = {
        tr: template(text.tr, amounts.map((a) => ({ ...a, literal: a.tr })), `steps.${i} tr`, problems),
        en: template(text.en, amounts.map((a) => ({ ...a, literal: a.en })), `steps.${i} en`, problems),
      };
    }
    if (keep) step.keep = keep === "per-piece";
    if (Object.keys(step).length) steps[i] = step;
  }
  const labels: RecipeScaling = { ...(Object.keys(ingredients).length ? { ingredients } : {}), ...(Object.keys(steps).length ? { steps } : {}), ...(p.data.minServings && p.data.minServings > 1 ? { minServings: p.data.minServings } : {}) };
  if (!problems.length) problems.push(...scalingProblems(c, labels, { complete: true }));
  return { labels, problems };
}

function check(batch: string): { ok: Map<string, RecipeScaling>; bad: Map<string, string[]> } {
  const ok = new Map<string, RecipeScaling>();
  const bad = new Map<string, string[]>();
  const file = path.join(DATA, `agent/staging/${batch}.json`);
  let staged: Record<string, unknown> = {};
  try {
    staged = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  } catch (e) {
    console.log(`${file} can't be read as JSON: ${(e as Error).message}`);
  }
  for (const slug of plan()[batch] ?? []) {
    if (!(slug in staged)) {
      bad.set(slug, ["missing from your file"]);
      continue;
    }
    const { labels, problems } = build(recipes.get(slug)!, staged[slug]);
    if (labels && !problems.length) ok.set(slug, labels);
    else bad.set(slug, problems);
  }
  return { ok, bad };
}

function show(batch: string): string {
  return plan()
    [batch].map((slug) => {
      const c = recipes.get(slug)!;
      const timedSteps = c.steps.flatMap((_, i) => (timed(c, i).length ? [i] : []));
      const amountSteps = c.steps.flatMap((_, i) => (repeatsAmount(c, i) ? [i] : []));
      return [
        `### ${slug} (${c.category}, serves ${c.servings}; ${c.tags.filter((t) => ["Fırında", "Tavada", "Kızartma", "Tencere", "Izgara", "Haşlama", "Hamur işi"].includes(t)).join(", ") || "-"})`,
        ...c.ingredients.map((x, i) => `I${i} ${x.name.en}: ${x.amount ?? "-"} ${x.unit ?? ""}${x.note ? ` (${x.note.en})` : ""} [${scaleTypeOf({ name: pantryEntry(x.pantryKey)!.name, unit: x.unit ?? null })}]`),
        ...c.steps.map((s, i) => `S${i} TR: ${s.text.tr}\n   EN: ${s.text.en}`),
        `REQUIRED: time for ${timedSteps.map((i) => `S${i}`).join(" ") || "nothing"}; amounts or keep for ${amountSteps.map((i) => `S${i}`).join(" ") || "nothing"}; ${wantsCue(c) ? "at least one cue (meat, fish or egg)" : "cue only with mass/batch"}`,
      ].join("\n");
    })
    .join("\n\n");
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "plan") {
  if (existsSync(PLAN)) throw new Error("batches.json exists; it is the record of the work, delete it by hand to start over");
  const pilot = (process.env.PILOT ?? "").split(",").filter(Boolean);
  for (const s of pilot) if (!recipes.has(s)) throw new Error(`no recipe ${s}`);
  const rest = [...recipes.keys()].filter((s) => !pilot.includes(s));
  const out: Plan = { P1: pilot };
  for (let i = 0; i * SIZE < rest.length; i++) out[`B${String(i + 1).padStart(2, "0")}`] = rest.slice(i * SIZE, (i + 1) * SIZE);
  writeFileSync(PLAN, JSON.stringify(out, null, 1) + "\n");
  console.log(Object.keys(out).length, "batches");
} else if (cmd === "retry") {
  // retry <NEW> <slug…>: a fresh batch of recipes that failed.
  const p = plan();
  p[args[0]] = args.slice(1);
  writeFileSync(PLAN, JSON.stringify(p, null, 1) + "\n");
} else if (cmd === "show") {
  for (const b of args) writeFileSync(path.join(DATA, `agent/work/${b}.txt`), show(b) + "\n");
  console.log(args.map((b) => `${b}.txt`).join(" "));
} else if (cmd === "check") {
  const { ok, bad } = check(args[0]);
  for (const [slug, problems] of bad) console.log(`✗ ${slug}\n${[...new Set(problems)].slice(0, 8).map((x) => `    ${x}`).join("\n")}`);
  console.log(`${ok.size} ok, ${bad.size} to fix`);
} else if (cmd === "merge") {
  const failed: string[] = [];
  for (const b of args) {
    const { ok, bad } = check(b);
    for (const [slug, labels] of ok) {
      const c = recipes.get(slug)!;
      const cell = cellOf.get(slug)!;
      const file = { ...read(cell), [c.id]: { hash: labelHash(c), labels } };
      // One recipe per line, in a stable order: small diffs, small file.
      const lines = Object.keys(file).sort().map((id) => `${JSON.stringify(id)}: ${JSON.stringify(file[id])}`);
      writeFileSync(path.join(DATA, `${cell}.json`), `{\n${lines.join(",\n")}\n}\n`);
    }
    failed.push(...bad.keys());
    console.log(`${b}: ${ok.size} merged, ${bad.size} failed`);
  }
  if (failed.length) console.log(`failed: ${failed.join(" ")}`);
} else if (cmd === "status") {
  const left = Object.entries(plan()).filter(([b]) => !b.startsWith("R")).flatMap(([b, slugs]) => (slugs.every((s) => done(recipes.get(s)!)) ? [] : [`${b}(${slugs.filter((s) => !done(recipes.get(s)!)).length})`]));
  const n = [...recipes.values()].filter(done).length;
  console.log(`${n} / ${recipes.size} labelled; open: ${left.join(" ") || "none"}`);
  if (args[0] === "list") console.log([...recipes.values()].filter((c) => !done(c)).map((c) => c.slug).join("\n"));
} else throw new Error("plan | show | check | merge | status | retry");
