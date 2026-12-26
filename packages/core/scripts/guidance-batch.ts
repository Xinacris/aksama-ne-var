/**
 * Beginner guidance for the catalog, in batches written by subagents (docs/PROGRESS.md › Round 3.9 phase 3).
 *
 *   npx tsx packages/core/scripts/guidance-batch.ts plan               make the batches (once)
 *   npx tsx packages/core/scripts/guidance-batch.ts show <BATCH>       write work/<BATCH>.txt: the recipes as the agent reads them
 *   npx tsx packages/core/scripts/guidance-batch.ts check <BATCH>      check staging/<BATCH>.json, list exact problems
 *   npx tsx packages/core/scripts/guidance-batch.ts review <BATCH>     write work/<BATCH>.review.txt for the reviewer (agent/REVIEW.md)
 *   npx tsx packages/core/scripts/guidance-batch.ts settle <BATCH> [slug…]  after the review (slug: the reviewer was wrong): put what passed into data/guidance, note the
 *                                                                      rest in state.json (failed once → rewrite, failed twice → skipped)
 *   npx tsx packages/core/scripts/guidance-batch.ts rewrite            put everything that failed once into new batches R001…
 *   npx tsx packages/core/scripts/guidance-batch.ts drop <slug…>       take a recipe's guidance out again
 *   npx tsx packages/core/scripts/guidance-batch.ts retry <NEW> <slug…>  a new batch from single recipes
 *   npx tsx packages/core/scripts/guidance-batch.ts read <slug…>       print finished guidance for reading
 *   npx tsx packages/core/scripts/guidance-batch.ts status [list]      what is done, what is left
 *
 * A staging file is { slug: { tr, en, issue? } }; the hash is added here. Recipes and scaling labels are only read.
 * A recipe with an `issue` isn't merged: it is kept in agent/issues.json until someone has decided.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CATALOG_FILES } from "../data/recipes/index";
import { fingerprint, guidanceHash, renderGuidance, type Guidance, type GuidanceFile, type GuidanceText } from "../src/domain/guidance";
import { scalingOf } from "../src/domain/scaling";
import { setLocale } from "../src/i18n/index";
import { findDurations } from "../src/domain/durations";
import { guidanceProblems } from "../src/recipes/guidanceValidate";
import { catalogToRecipe } from "../src/recipes/load";
import type { CatalogRecipe } from "../src/recipes/schema";
import "../src/recipes/scalingLabels";

const DATA = path.join(import.meta.dirname, "../data/guidance");
const AGENT = path.join(DATA, "agent");
const PLAN = path.join(AGENT, "batches.json");
const ISSUES = path.join(AGENT, "issues.json");
const STATE = path.join(AGENT, "state.json");
const SIZE = 10;
const PER_FILE = 20;
const LANGS = ["tr", "en"] as const;
type Staged = { tr: GuidanceText; en: GuidanceText; issue?: string };

/** failed: why, one list per try. rewriting: already in an R batch. skipped: failed twice, stays without guidance. */
type State = { settled: string[]; failed: Record<string, string[][]>; rewriting: string[]; skipped: string[]; repaired?: Record<string, string>; overruled?: Record<string, string> };
const state = () => json<State>(STATE, { settled: [], failed: {}, rewriting: [], skipped: [] });

const recipes = new Map<string, CatalogRecipe>();
for (const rows of Object.values(CATALOG_FILES)) for (const c of rows as CatalogRecipe[]) recipes.set(c.slug, c);
const cellOf = (c: CatalogRecipe) => `${c.cuisine}/${c.category}`;
const cells = new Map<string, number>();
for (const c of recipes.values()) cells.set(cellOf(c), (cells.get(cellOf(c)) ?? 0) + 1);
const partsOf = (cell: string) => Math.ceil(cells.get(cell)! / PER_FILE);
const fileOf = (c: CatalogRecipe) => `${cellOf(c)}-${(parseInt(fingerprint(c.id).slice(0, 8), 16) % partsOf(cellOf(c))) + 1}`;

const json = <T>(file: string, empty: T): T => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : empty);
const save = (file: string, data: unknown) => writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`);
const plan = () => json<Record<string, string[]>>(PLAN, {});
const dataFile = (file: string, l: string) => path.join(DATA, `${file}.${l}.json`);
const stored = (c: CatalogRecipe, l: "tr" | "en") => json<GuidanceFile>(dataFile(fileOf(c), l), {})[c.id];
const scalingFor = (c: CatalogRecipe) => scalingOf(catalogToRecipe(c));
const done = (c: CatalogRecipe) => stored(c, "tr")?.hash === guidanceHash(catalogToRecipe(c));

/** A tool the text uses but the list forgot. Both languages get it, so the lists stay the same length. */
const TOOLS: [RegExp, RegExp, string, string][] = [
  [/(?<!\p{L})rendele(?!nmiş)/iu, /rende/iu, "Rende", "A grater"],
  [/süzge/iu, /süzg|kevgir/iu, "Süzgeç", "A sieve"],
  [/fırça(?:yla|la)/iu, /fırça/iu, "Mutfak fırçası", "A pastry brush"],
];
function withTools(g: { tr: GuidanceText; en: GuidanceText }) {
  if (!Array.isArray(g.tr?.equipment) || !Array.isArray(g.en?.equipment)) return;
  const text = [...(g.tr.prep ?? []), ...(g.tr.steps ?? []).flatMap((s) => s.how ?? [])].join(" ");
  for (const [used, listed, tr, en] of TOOLS)
    if (g.tr.equipment.length < 10 && used.test(text) && !g.tr.equipment.some((e) => listed.test(e))) {
      g.tr.equipment.push(tr);
      g.en.equipment.push(en);
    }
}

/** The step label's own cue is always on screen, so a second one is dropped rather than sent back. */
function tidy(c: CatalogRecipe, s: Staged): Guidance {
  withTools(s);
  const labels = scalingFor(c)?.steps ?? {};
  const one = (t: GuidanceText): GuidanceText => ({ equipment: t?.equipment, prep: t?.prep, steps: t?.steps?.map?.((x, i) => (labels[String(i)]?.cue && x.cue ? { ...x, cue: undefined } : x)) });
  return { hash: guidanceHash(catalogToRecipe(c)), tr: one(s.tr), en: one(s.en) };
}

function check(batch: string) {
  const staged = json<Record<string, Staged>>(path.join(AGENT, "staging", `${batch}.json`), {});
  const ok = new Map<string, Guidance>();
  const bad = new Map<string, string[]>();
  const issues = new Map<string, string>();
  for (const slug of plan()[batch] ?? Object.keys(staged)) {
    const c = recipes.get(slug);
    const s = staged[slug];
    if (!c || !s) bad.set(slug, ["missing"]);
    else {
      // Writers sometimes put the issue inside a language: it counts all the same.
      for (const side of [s.tr, s.en] as (GuidanceText & { issue?: string })[])
        if (side?.issue) {
          s.issue ||= side.issue;
          delete side.issue;
        }
      if (s.issue) issues.set(slug, s.issue);
      const g = tidy(c, s);
      const problems = guidanceProblems(c, JSON.parse(JSON.stringify(g)), scalingFor(c));
      if (problems.length) bad.set(slug, problems);
      else ok.set(slug, JSON.parse(JSON.stringify(g)) as Guidance);
    }
  }
  for (const slug of Object.keys(staged)) if (plan()[batch] && !plan()[batch].includes(slug)) bad.set(slug, ["not in this batch"]);
  return { ok, bad, issues };
}

function writeIndex() {
  const files = [...new Set([...recipes.values()].map(fileOf))].filter((f) => existsSync(dataFile(f, "tr"))).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const used = [...new Set(files.map((f) => f.replace(/-\d+$/, "")))];
  writeFileSync(
    path.join(DATA, "index.ts"),
    `// One entry per guidance file, fetched on demand. Written by scripts/guidance-batch.ts.
import type { GuidanceFile } from "../../src/domain/guidance";

/** How many files a cuisine/category is split into; which one a recipe is in follows from its id (recipes/guidance.ts). */
export const GUIDANCE_PARTS: Record<string, number> = {
${used.map((c) => `  "${c}": ${partsOf(c)},\n`).join("")}};

type Load = () => Promise<{ default: GuidanceFile }>;
export const GUIDANCE_FILES: Record<string, { tr: Load; en: Load }> = {
${files.map((f) => `  "${f}": { tr: () => import("./${f}.tr.json"), en: () => import("./${f}.en.json") },\n`).join("")}};
`,
  );
}

function put(c: CatalogRecipe, g: Guidance | null) {
  for (const l of LANGS) {
    const file = dataFile(fileOf(c), l);
    const rows = json<GuidanceFile>(file, {});
    if (g) rows[c.id] = { hash: g.hash, ...g[l] };
    else delete rows[c.id];
    mkdirSync(path.dirname(file), { recursive: true });
    save(file, Object.fromEntries(Object.entries(rows).sort(([a], [b]) => (a < b ? -1 : 1))));
  }
}

function describe(c: CatalogRecipe): string {
  const labels = scalingFor(c)?.steps ?? {};
  const out = [`## ${c.slug} — ${c.title.tr} / ${c.title.en} (${c.cuisine} ${c.category}, for ${c.servings})`];
  const before = state().failed[c.slug];
  if (before) {
    const batch = Object.entries(plan()).find(([, slugs]) => slugs.includes(c.slug))![0];
    const old = json<Record<string, Staged>>(path.join(AGENT, "staging", `${batch}.json`), {})[c.slug];
    out.push(`AN EARLIER TEXT FAILED THE REVIEW: ${before.at(-1)!.join(" | ")}`);
    if (old) out.push(`EARLIER TEXT (copy it and change only the lines that are wrong, in TR and EN; don't rephrase what is right): ${JSON.stringify({ tr: old.tr, en: old.en })}`);
  }
  c.ingredients.forEach((i, n) => {
    const amount = i.amount ? `${i.amount} ${i.unit ?? ""}`.trim() : "no amount: never write {{" + n + "}}";
    out.push(`I${n}: ${i.name.tr} / ${i.name.en} [${amount}]${i.note ? ` (${i.note.tr} / ${i.note.en})` : ""}`);
  });
  for (const p of c.prepAhead ?? []) out.push(`AHEAD (${p.when}, the app already reminds of it): ${p.text.tr} / ${p.text.en}`);
  c.steps.forEach((s, n) => {
    const l = labels[String(n)];
    out.push(`S${n} TR: ${s.text.tr}`, `S${n} EN: ${s.text.en}`);
    const times = findDurations(s.text.tr);
    const facts = [
      times.length ? ((l?.time ?? "fixed") === "fixed" ? "has a timer; its minutes may be repeated" : "has a timer; NEVER write minutes here") : "no timer: write no minutes",
      l?.cue ? `the app already shows the cue "${l.cue.tr}" / "${l.cue.en}": no cue field` : times.length ? "cue REQUIRED" : "",
    ].filter(Boolean);
    out.push(`   → ${facts.join("; ")}`);
  });
  return out.join("\n");
}

/** What the reader will see: each headline with its guidance, amounts filled in. */
function forReview(c: CatalogRecipe, g: Guidance): string {
  const labels = scalingFor(c)?.steps ?? {};
  const out = [`## ${c.slug} — ${c.title.tr} / ${c.title.en} (for ${c.servings})`];
  for (const l of LANGS) {
    setLocale(l);
    const r = catalogToRecipe(c);
    const fill = (t: string) => renderGuidance(t, r, r.servings);
    const name = (i: CatalogRecipe["ingredients"][number]) => `${i.name[l]} ${fill(`{{${c.ingredients.indexOf(i)}}}`)}${i.note ? ` (${i.note[l]})` : ""}`.replace(/\s+/g, " ").trim();
    out.push(`[${l.toUpperCase()}] INGREDIENTS: ${c.ingredients.map(name).join("; ")}`);
    for (const p of c.prepAhead ?? []) out.push(`DONE AHEAD: ${p.text[l]}`);
    out.push(`EQUIPMENT: ${g[l].equipment.join(" · ")}`, `PREP: ${g[l].prep.map(fill).join(" / ")}`);
    g[l].steps.forEach((x, i) => {
      const own = labels[String(i)]?.cue?.[l];
      out.push(`STEP ${i + 1}: ${c.steps[i].text[l]}`, ...x.how.map((h) => `  - ${fill(h)}`));
      if (own) out.push(`  RECIPE SAYS READY WHEN: ${own}`);
      else if (x.cue) out.push(`  READY WHEN: ${fill(x.cue)}`);
      if (x.rescue) out.push(`  IF IT GOES WRONG: ${fill(x.rescue)}`);
    });
  }
  return out.join("\n");
}

/** overruled: recipes the reviewer failed for something that isn't a mistake (decided by whoever runs the batches, logged in state.json). */
function settle(batch: string, overruled: string[]) {
  const reviewFile = path.join(AGENT, "staging", `${batch}.review.json`);
  if (!existsSync(reviewFile)) throw new Error(`${batch}: no review yet`);
  const st = state();
  if (st.settled.includes(batch)) throw new Error(`${batch}: already settled`);
  const review = json<Record<string, string[]>>(reviewFile, {});
  const r = check(batch);
  const issues = json<Record<string, string>>(ISSUES, {});
  let n = 0;
  const failed: string[] = [];
  for (const slug of plan()[batch]) {
    if (overruled.includes(slug)) delete review[slug];
    if (r.issues.has(slug)) issues[slug] = r.issues.get(slug)!;
    const why = [...(r.bad.get(slug) ?? []), ...(review[slug] ?? [])];
    if (why.length) {
      failed.push(slug);
      (st.failed[slug] ??= []).push(why);
      if (st.failed[slug].length > 1) st.skipped.push(slug);
    } else if (!r.issues.has(slug)) {
      put(recipes.get(slug)!, r.ok.get(slug)!);
      n++;
    }
  }
  for (const slug of overruled) st.overruled = { ...st.overruled, [slug]: (json<Record<string, string[]>>(reviewFile, {})[slug] ?? []).join(" | ") };
  st.settled.push(batch);
  save(STATE, st);
  save(ISSUES, issues);
  console.log(`${batch}: ${n} in, ${r.issues.size} with an issue, ${failed.length} failed`);
  for (const slug of failed) console.log(`   ✗ ${slug}: ${st.failed[slug].at(-1)!.join(" | ").slice(0, 400)}`);
  for (const [slug, text] of r.issues) console.log(`   ! ${slug}: ${text}`);
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "plan") {
  if (existsSync(PLAN)) throw new Error("batches.json exists");
  const open = [...recipes.values()].filter((c) => !done(c));
  // The pilot: varied dishes, chosen by hand.
  const pilot = args.length ? args : [];
  for (const s of pilot) if (!recipes.has(s)) throw new Error(`no recipe "${s}"`);
  const rest = open.filter((c) => !pilot.includes(c.slug)).sort((a, b) => cellOf(a).localeCompare(cellOf(b)));
  const out: Record<string, string[]> = {};
  for (let i = 0; i < pilot.length; i += SIZE) out[`P${i / SIZE + 1}`] = pilot.slice(i, i + SIZE);
  for (let i = 0; i < rest.length; i += SIZE) out[`B${String(i / SIZE + 1).padStart(3, "0")}`] = rest.slice(i, i + SIZE).map((c) => c.slug);
  save(PLAN, out);
  console.log(`${Object.keys(out).length} batches, ${open.length} recipes`);
} else if (cmd === "show") {
  for (const b of args) {
    mkdirSync(path.join(AGENT, "work"), { recursive: true });
    writeFileSync(path.join(AGENT, "work", `${b}.txt`), `${plan()[b].map((s) => describe(recipes.get(s)!)).join("\n\n")}\n`);
  }
} else if (cmd === "check") {
  const { ok, bad, issues } = check(args[0]);
  for (const [slug, p] of bad) console.log(`✗ ${slug}\n${p.map((x) => `   ${x}`).join("\n")}`);
  for (const [slug, text] of issues) console.log(`! ${slug}: ${text}`);
  console.log(`${ok.size} ok, ${bad.size} with problems`);
} else if (cmd === "review") {
  for (const b of args) {
    const { ok } = check(b);
    writeFileSync(path.join(AGENT, "work", `${b}.review.txt`), `${[...ok].map(([slug, g]) => forReview(recipes.get(slug)!, g)).join("\n\n")}\n`);
    console.log(`${b}: ${ok.size} to review`);
  }
} else if (cmd === "settle") {
  settle(args[0], args.slice(1));
  writeIndex();
} else if (cmd === "put") {
  // Text repaired by hand after its batch was settled, or held back by an issue that has since been fixed in the recipe.
  const [batch, ...slugs] = args;
  const { ok, bad } = check(batch);
  const st = state();
  const issues = json<Record<string, string>>(ISSUES, {});
  for (const slug of slugs) {
    if (!ok.has(slug)) throw new Error(`${slug}: ${bad.get(slug)?.join(" | ") ?? "not in this batch"}`);
    put(recipes.get(slug)!, ok.get(slug)!);
    const why = issues[slug] ?? st.failed[slug]?.at(-1)?.join(" | ");
    if (why) st.repaired = { ...st.repaired, [slug]: why };
    delete st.failed[slug];
    delete issues[slug];
    st.skipped = st.skipped.filter((x) => x !== slug);
  }
  save(STATE, st);
  save(ISSUES, issues);
  writeIndex();
  console.log(`${slugs.length} put in from ${batch}`);
} else if (cmd === "rewrite") {
  const st = state();
  const again = Object.keys(st.failed).filter((s) => st.failed[s].length === 1 && !st.rewriting.includes(s));
  if (args[0] !== "all") again.length -= again.length % SIZE; // the rest waits for the next full batch
  const all = plan();
  let k = Object.keys(all).filter((b) => b.startsWith("R")).length;
  const made: string[] = [];
  for (let i = 0; i < again.length; i += SIZE) {
    const name = `R${String(++k).padStart(3, "0")}`;
    all[name] = again.slice(i, i + SIZE);
    made.push(name);
  }
  save(PLAN, all);
  save(STATE, { ...st, rewriting: [...st.rewriting, ...again] });
  console.log(`${again.length} recipes in ${made.join(" ") || "no batch"}`);
} else if (cmd === "tools") {
  let n = 0;
  for (const c of recipes.values()) {
    const tr = stored(c, "tr");
    const en = stored(c, "en");
    if (!tr || !en) continue;
    const { hash } = tr;
    const g = { tr: { equipment: [...tr.equipment], prep: tr.prep, steps: tr.steps }, en: { equipment: [...en.equipment], prep: en.prep, steps: en.steps } };
    withTools(g);
    if (g.tr.equipment.length === tr.equipment.length) continue;
    put(c, { hash, ...g });
    n++;
  }
  console.log(`${n} tool lists completed`);
} else if (cmd === "drop") {
  for (const s of args) put(recipes.get(s)!, null);
  writeIndex();
} else if (cmd === "retry") {
  const [name, ...slugs] = args;
  for (const s of slugs) if (!recipes.has(s)) throw new Error(`no recipe "${s}"`);
  save(PLAN, { ...plan(), [name]: slugs });
} else if (cmd === "read") {
  for (const s of args) {
    const c = recipes.get(s)!;
    console.log(`\n# ${s}`);
    for (const l of LANGS) {
      const g = stored(c, l);
      if (!g) {
        console.log("  (no guidance)");
        continue;
      }
      console.log(`[${l}] ${g.equipment.join(" · ")}\n  prep: ${g.prep.join("\n        ")}`);
      g.steps.forEach((x, i) => console.log(`  ${i}. ${c.steps[i].text[l]}\n     - ${x.how.join("\n     - ")}${x.cue ? `\n     cue: ${x.cue}` : ""}${x.rescue ? `\n     rescue: ${x.rescue}` : ""}`));
    }
  }
} else if (cmd === "status") {
  const all = [...recipes.values()];
  const open = Object.entries(plan()).flatMap(([b, slugs]) => (slugs.every((s) => done(recipes.get(s)!)) ? [] : [`${b}(${slugs.filter((s) => !done(recipes.get(s)!)).length})`]));
  console.log(`${all.filter(done).length} / ${all.length} with guidance; open: ${open.join(" ") || "none"}`);
  if (args[0] === "list") console.log(all.filter((c) => !done(c)).map((c) => c.slug).join("\n"));
} else throw new Error("plan | show | check | review | settle | rewrite | drop | retry | read | status");
