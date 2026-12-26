import { z } from "zod";
import type { Ingredient, Recipe, Unit } from "../data/models";
import { catalogEntry } from "../data/seed/ingredients";
import { defaultScaleType, isHalvable, needsDonenessCare, SCALE_TYPES, type ScaleType } from "../data/seed/scalingDefaults";
import { getLocale, t, type Locale } from "../i18n";
import { findDurations, formatTimerLength, type FoundDuration } from "./durations";
import { METRIC_ML, formatNumber, unitAmount } from "./units";

/**
 * Cooking a recipe for another number of people. The amounts written in a recipe are for its own
 * `servings`; everything the app shows (recipe page, cooking mode) and buys (shopping list, pantry)
 * goes through here, so one ratio gives one answer everywhere.
 *
 * Labels (per recipe) are data, the arithmetic is here, and neither lives in the UI. A missing or
 * outdated label means the safe default, never an error.
 */

// ───────────────────────── labels ─────────────────────────

export const STEP_TIME_TYPES = ["fixed", "mass", "batch"] as const;
export type StepTimeType = (typeof STEP_TIME_TYPES)[number];

const bilingualText = z.object({ tr: z.string().trim().min(1), en: z.string().trim().min(1) }).strict();

export const stepScalingSchema = z
  .object({
    /** How the step's main time follows the amount; absent = fixed. */
    time: z.enum(STEP_TIME_TYPES).optional(),
    /** `batch` only: how many servings fit in the pan or oven at once. */
    servingsPerBatch: z.number().int().min(1).max(20).optional(),
    /** How to tell it is done, whatever the clock says. */
    cue: bilingualText.optional(),
    /** The step with its amounts as placeholders (see `renderTemplate`). */
    text: bilingualText.optional(),
    /** true: the amounts in the text hold for any number of people ("a spoonful on each leaf"). false: checked, they don't and can't be scaled. */
    keep: z.boolean().optional(),
  })
  .strict();
export type StepScaling = z.infer<typeof stepScalingSchema>;

const indexKey = z.string().regex(/^\d+$/);
export const recipeScalingSchema = z
  .object({
    /** Ingredient index → type, only where it differs from the default. */
    ingredients: z.record(indexKey, z.enum(SCALE_TYPES)).optional(),
    /** Step index → time type, cue, text. */
    steps: z.record(indexKey, stepScalingSchema).optional(),
    /** A dish that can't sensibly be made smaller (a cake, one tray). */
    minServings: z.number().int().min(1).max(20).optional(),
  })
  .strict();
export type RecipeScaling = z.infer<typeof recipeScalingSchema>;

/** The catalog's labels are looked up lazily (recipes/scalingLabels); recipes may also carry their own. */
let lookup: (r: Pick<Recipe, "id" | "householdId" | "catalogId">) => RecipeScaling | null = () => null;
export function registerScalingLabels(fn: typeof lookup): void {
  lookup = fn;
}
export function scalingOf(r: Pick<Recipe, "id" | "householdId" | "scaling" | "catalogId">): RecipeScaling {
  return r.scaling ?? (r.householdId === null ? lookup(r) : null) ?? {};
}

// ───────────────────────── amounts ─────────────────────────

const COUNTABLE: ReadonlySet<string> = new Set<Unit>(["adet", "demet", "diş", "dilim", "paket", "kavanoz", "kutu"]);

/** Recipe label → ingredient default → `fixed` for a pinch → `whole` for countable units → `linear`. */
export function scaleTypeOf(ing: Pick<Ingredient, "name" | "unit">, label?: ScaleType): ScaleType {
  if (label) return label;
  if (ing.unit === "tutam") return "fixed";
  const byKey = defaultScaleType(catalogEntry(ing.name));
  if (byKey) return byKey;
  return ing.unit === null || COUNTABLE.has(ing.unit) ? "whole" : "linear";
}

export function scaleFactor(type: ScaleType, ratio: number): number {
  switch (type) {
    case "fixed":
      return 1;
    case "seasoning":
      return ratio <= 1 ? ratio : ratio ** 0.85;
    case "pan":
      return ratio ** 0.5;
    default:
      return ratio;
  }
}

const OPENED: ReadonlySet<string> = new Set<Unit>(["paket", "kutu", "kavanoz"]);
const toStep = (n: number, step: number) => Math.max(step, Math.round((n + 1e-9) / step) * step);
const tidy = (n: number) => Math.round(n * 1000) / 1000;

function metric(n: number, small: "g" | "ml", big: "kg" | "l"): { quantity: number; unit: Unit } {
  const v = n < 1 ? 0.5 : n < 10 ? toStep(n, 1) : n < 100 ? toStep(n, 5) : n < 1000 ? toStep(n, 10) : toStep(n, 50);
  return v >= 1000 ? { quantity: tidy(v / 1000), unit: big } : { quantity: tidy(v), unit: small };
}

/** A spoon or cup amount in the measure that reads best: a quarter tablespoon is ¾ teaspoon. */
function spoonful(n: number, unit: Unit): { quantity: number; unit: Unit } {
  const ml = n * METRIC_ML[unit]!;
  if (unit === "su bardağı" && n < 0.25) return spoonful(ml / 15, "yemek kaşığı");
  if (unit === "çay bardağı" && n < 0.5) return spoonful(ml / 15, "yemek kaşığı");
  if ((unit === "yemek kaşığı" || unit === "tatlı kaşığı") && n < 0.5) return { quantity: toStep(ml / 5, 0.25), unit: "çay kaşığı" };
  if (unit === "çay kaşığı" && n >= 6) return { quantity: toStep(ml / 15, 0.25), unit: "yemek kaşığı" };
  return { quantity: toStep(n, n > 4 ? 0.5 : 0.25), unit };
}

function pieces(n: number, base: number, halvable: boolean): number {
  // "½ paket" in the recipe itself: halves are fine for this one.
  const half = halvable || !Number.isInteger(base);
  return half && n < 3 ? toStep(n, 0.5) : toStep(n, 1);
}

/** Round a scaled amount to something a person can measure. Never zero, never past the original in the wrong direction. */
export function roundAmount(raw: number, base: number, unit: Unit | null, name: string, type?: ScaleType): { quantity: number; unit: Unit | null } {
  let out: { quantity: number; unit: Unit | null };
  if (unit === "g") out = metric(raw, "g", "kg");
  else if (unit === "kg") out = metric(raw * 1000, "g", "kg");
  else if (unit === "ml") out = metric(raw, "ml", "l");
  else if (unit === "l") out = metric(raw * 1000, "ml", "l");
  else if (unit && METRIC_ML[unit]) out = spoonful(raw, unit);
  // Packets and tins stay whole unless the recipe labels them `linear` (yeast: a full packet ruins a small dough).
  else if (type === "linear" && unit && OPENED.has(unit)) out = { quantity: toStep(raw, raw < 1 ? 0.25 : 0.5), unit };
  else out = { quantity: pieces(raw, base, isHalvable(catalogEntry(name)) || unit === "demet"), unit };
  if (out.unit === unit && ((raw <= base && out.quantity > base) || (raw >= base && out.quantity < base))) return { quantity: base, unit };
  return out;
}

export interface ScaledIngredient extends Ingredient {
  /** Seasoning cooked for more people: "tadına bakarak ayarla". Display only. */
  tasteHint?: boolean;
}

function scaleOne(ing: Ingredient, ratio: number, type: ScaleType, rounded: boolean): ScaledIngredient {
  const q = ing.quantity;
  if (q === null || ratio === 1) return ing;
  const raw = q * scaleFactor(type, ratio);
  const amount = rounded && raw !== q ? roundAmount(raw, q, ing.unit, ing.name, type) : { quantity: raw, unit: ing.unit };
  return { ...ing, ...amount, ...(rounded && type === "seasoning" && ratio > 1 ? { tasteHint: true } : {}) };
}

function scaleIngredients(r: Recipe, ratio: number, rounded: boolean): ScaledIngredient[] {
  if (ratio === 1) return r.ingredients;
  const labels = scalingOf(r).ingredients ?? {};
  return r.ingredients.map((ing, i) => {
    const out = scaleOne(ing, ratio, scaleTypeOf(ing, labels[String(i)]), rounded);
    const sub = ing.substitute;
    if (!sub || sub.quantity === null) return out;
    // The alcohol-free substitute follows its own nature, not the wine's.
    const s = scaleOne({ ...sub, note: undefined }, ratio, scaleTypeOf(sub), rounded);
    return { ...out, substitute: { ...sub, quantity: s.quantity, unit: s.unit } };
  });
}

// ───────────────────────── servings ─────────────────────────

export interface CookServings {
  /** The recipe's own servings: what its amounts are written for. */
  base: number;
  /** Servings asked for. */
  requested: number;
  /** Servings actually cooked (never below the recipe's minimum). */
  servings: number;
  /** The recipe's minimum, when the request was below it. */
  min: number | null;
}

export function cookServings(r: Pick<Recipe, "id" | "householdId" | "scaling" | "servings" | "catalogId">, requested: number): CookServings {
  const want = Math.max(1, Math.round(requested));
  const min = scalingOf(r).minServings ?? 1;
  return { base: r.servings, requested: want, servings: Math.max(want, min), min: want < min ? min : null };
}

/**
 * The recipe with exact, unrounded amounts for `requested` people: what the shopping list sums and
 * the pantry loses. Rounded once, at the end, by whoever shows it.
 */
export function recipeNeeds(r: Recipe, requested: number): Recipe {
  const { servings, base } = cookServings(r, requested);
  return servings === base ? r : { ...r, ingredients: scaleIngredients(r, servings / base, false) };
}

// ───────────────────────── step text ─────────────────────────

/**
 * `{{ingredient|amount|unit|as written}}`: "{{3|40|g|40 gram}} tereyağını erit". The last part is the
 * recipe's own wording, used at the recipe's own servings, so rendering there gives back the exact text.
 * An empty unit prints the bare number ("{{2|3||three}} garlic cloves").
 */
const PLACEHOLDER = /\{\{(\d+)\|(\d+(?:\.\d+)?)\|([^|{}]*)\|([^|{}]*)\}\}/g;

export interface Placeholder {
  ingredient: number;
  amount: number;
  unit: Unit | null;
  literal: string;
}

export function placeholders(template: string): Placeholder[] {
  return [...template.matchAll(PLACEHOLDER)].map((m) => ({ ingredient: Number(m[1]), amount: Number(m[2]), unit: (m[3] || null) as Unit | null, literal: m[4] }));
}

/** The step at the recipe's own servings: every placeholder as it was written. */
export function templateBase(template: string): string {
  return template.replace(PLACEHOLDER, (_m, _i, _a, _u, literal: string) => literal);
}

/** What a template leaves as written: used to find amounts nobody marked. */
export function templateRest(template: string): string {
  return template.replace(PLACEHOLDER, " … ");
}

export function renderTemplate(template: string, r: Recipe, ratio: number): string {
  if (ratio === 1) return templateBase(template);
  const labels = scalingOf(r).ingredients ?? {};
  return template.replace(PLACEHOLDER, (_m, i: string, a: string, u: string, literal: string) => {
    const ing = r.ingredients[Number(i)];
    if (!ing) return literal;
    const base = Number(a);
    // The bare number stands for the ingredient's own unit ("three" garlic cloves).
    const unit = ((u || ing.unit) ?? null) as Unit | null;
    const raw = base * scaleFactor(scaleTypeOf(ing, labels[i]), ratio);
    if (raw === base) return literal;
    const out = roundAmount(raw, base, unit, ing.name);
    if (!u || !out.unit || out.unit === "adet") return formatNumber(out.quantity);
    return unitAmount(out.quantity, out.unit);
  });
}

const NUMBER = String.raw`(?:\d+(?:[.,/]\d+)?|[¼½¾]|yarım|çeyrek|bir|iki|üç|dört|beş|altı|half an?|one|two|three|four|five|six)`;
const MEASURE = String.raw`(?:g|gr|gram|grams|kg|kilo|ml|cl|l|lt|litre|litres|liter|liters|(?:su|çay)\s+bardağı|bardak|(?:yemek|tatlı|çay)\s+kaşığı|kaşık|adet|diş|demet|dilim|paket|kutu|cups?|tbsp|tsp|tablespoons?|teaspoons?|spoonfuls?|cloves?|bunch(?:es)?|slices?|packs?|packets?|tins?|cans?)`;
/** Words after a number that make it a time, a temperature, a size or a count of actions. */
const NOT_AMOUNT = String.raw`(?:dakika|dk|saat|sa|saniye|sn|gün|gece|derece|santim|cm|mm|kez|kere|defa|kat|parça|eşit|minutes?|mins?|hours?|hrs?|seconds?|secs?|days?|nights?|degrees?|times|layers?|pieces?|equal|more|parts?)(?!\p{L})`;
const MEASURED = new RegExp(String.raw`(?<![\p{L}\d])${NUMBER}\s*${MEASURE}(?!\p{L})`, "iu");

/** Does the step repeat an ingredient amount ("200 ml suyu ekle", "2 yumurtayı kır")? Times and temperatures don't count. */
export function mentionsAmount(text: string, ingredients: readonly Pick<Ingredient, "name" | "label">[]): boolean {
  if (MEASURED.test(text)) return true;
  const stems = ingredients
    .flatMap((i) => [i.name, i.label ?? ""])
    .flatMap((n) => n.toLocaleLowerCase("tr").split(/[^\p{L}]+/u))
    .filter((w) => w.length >= 3)
    // Longer words lose their last letter to suffixes (ekmek → ekmeği); short ones must match whole ("mint" isn't "min").
    .map((w) => (w.length >= 5 ? w.slice(0, -1) : w));
  if (!stems.length) return false;
  const word = `(?:${[...new Set(stems)].join("|")})`;
  // "2 large eggs", but not "5 minutes, fry the onion" or "bir kapta yoğurdu": one/bir counts only right before the ingredient.
  const counted = String.raw`(?:\d+(?:[.,/]\d+)?|[¼½¾]|yarım|çeyrek|iki|üç|dört|beş|altı|half an?|two|three|four|five|six)\s+(?!${NOT_AMOUNT})(?:\p{L}+\s+)?${word}`;
  return new RegExp(String.raw`(?<![\p{L}\d])(?:${counted}|(?:bir|one)\s+${word})`, "iu").test(text.toLocaleLowerCase("tr"));
}

// ───────────────────────── times ─────────────────────────

export interface StepView {
  text: string;
  /** People this step is cooked for (a step already begun keeps its own number). */
  servings: number;
  /** Amounts in this step are the recipe's own ("Bu adımdaki ölçüler 4 kişilik tarife göre"). */
  baseAmounts: boolean;
  /** How to tell it's done, in the current language. */
  cue: string | null;
  /** The main time was scaled: approximate. */
  approx: boolean;
  /** Pan by pan: "2 parti × 6 dk". */
  batches: { count: number; seconds: number } | null;
  /** Times in the step, after scaling (the timer buttons). */
  durations: FoundDuration[];
}

function massFactor(ratio: number): number {
  return Math.min(1.6, Math.max(0.6, ratio ** 0.67));
}

/** Minutes a cook would set: whole ones up to half an hour, then steps of five. */
function roundSeconds(s: number): number {
  const min = s / 60;
  if (min < 1) return Math.max(5, Math.round(s / 5) * 5);
  return (min < 30 ? Math.round(min) : Math.round(min / 5) * 5) * 60;
}

/** The step's main time: its longest one. */
function mainDuration(found: FoundDuration[]): number {
  let at = -1;
  found.forEach((d, i) => {
    if (at < 0 || d.seconds > found[at].seconds) at = i;
  });
  return at;
}

const BARE_TIME = /(?:dakika|dk\.?|saat|sa\.?|saniye|sn\.?|minutes?|mins?\.?|hours?|h|hrs?\.?|seconds?|secs?\.?)$/iu;

function pick(text: { tr: string; en: string } | undefined, locale: Locale): string | null {
  return text ? text[locale] : null;
}

function stepView(r: Recipe, i: number, cook: number, locale: Locale): { view: StepView; deltaSeconds: number } {
  const ratio = cook / r.servings;
  const label = scalingOf(r).steps?.[String(i)];
  const written = r.steps[i];
  const template = pick(label?.text, locale);
  // An outdated template (the step was rewritten since) is ignored: the written text always wins.
  const usable = template !== null && templateBase(template) === written;
  let text = usable ? renderTemplate(template, r, ratio) : written;
  // `keep: false` next to a template: something in the step couldn't be scaled with the rest.
  const baseAmounts = ratio !== 1 && (usable ? label?.keep === false : !label?.keep) && mentionsAmount(written, r.ingredients);
  const cue = pick(label?.cue, locale);
  let durations = findDurations(text);
  const main = mainDuration(durations);
  const base = main >= 0 ? durations[main].seconds : 0;

  if (main >= 0 && label?.time === "batch" && label.servingsPerBatch) {
    const count = Math.ceil(cook / label.servingsPerBatch);
    const before = Math.ceil(r.servings / label.servingsPerBatch);
    return {
      view: { text, servings: cook, baseAmounts, cue, approx: count !== before, batches: count > 1 ? { count, seconds: base } : null, durations },
      deltaSeconds: (count - before) * base,
    };
  }

  if (main >= 0 && label?.time === "mass" && ratio !== 1) {
    const careful = !cue && r.ingredients.some((x) => needsDonenessCare(catalogEntry(x.name)));
    const seconds = roundSeconds(base * (careful ? Math.max(1, massFactor(ratio)) : massFactor(ratio)));
    if (seconds !== base) {
      const d = durations[main];
      if (BARE_TIME.test(d.text)) {
        const before = text.slice(0, d.index);
        const said = /(yaklaşık|about|around|roughly)\s*$/iu.test(before);
        const time = formatTimerLength(seconds);
        text = before + (said ? time : t("scale.approx", { time })) + text.slice(d.index + d.text.length);
        const again = findDurations(text);
        durations = again.length === durations.length ? again.map((x, n) => (n === main ? { ...x, seconds } : x)) : durations.map((x, n) => (n === main ? { ...x, seconds } : x));
      } else durations = durations.map((x, n) => (n === main ? { ...x, seconds } : x));
      return { view: { text, servings: cook, baseAmounts, cue, approx: true, batches: null, durations }, deltaSeconds: seconds - base };
    }
  }
  return { view: { text, servings: cook, baseAmounts, cue, approx: false, batches: null, durations }, deltaSeconds: 0 };
}

/** "2 parti × 6 dk". */
export function batchText(b: { count: number; seconds: number }): string {
  return t("scale.batches", { count: b.count, time: formatTimerLength(b.seconds) });
}

// ───────────────────────── the whole recipe ─────────────────────────

/** A display copy for the servings cooked: rounded amounts, rendered steps, recomputed time. */
export interface ScaledRecipe extends Recipe {
  ingredients: ScaledIngredient[];
  portions: CookServings;
  stepViews: StepView[];
}

/**
 * The recipe as it reads for `requested` people. At the recipe's own servings every amount and step
 * is exactly as written. `stepServings` lets steps already started keep the servings they were cooked for.
 */
export function scaleRecipe(r: Recipe, requested: number, stepServings?: (step: number) => number): ScaledRecipe {
  const portions = cookServings(r, requested);
  const locale = getLocale();
  const parts = r.steps.map((_, i) => stepView(r, i, stepServings ? cookServings(r, stepServings(i)).servings : portions.servings, locale));
  const delta = Math.round(parts.reduce((s, p) => s + p.deltaSeconds, 0) / 60);
  const changed = delta !== 0;
  return {
    ...r,
    servings: portions.servings,
    ingredients: scaleIngredients(r, portions.servings / r.servings, true),
    steps: parts.map((p) => p.view.text),
    stepViews: parts.map((p) => p.view),
    cookMinutes: Math.max(r.cookMinutes > 0 ? 1 : 0, r.cookMinutes + delta),
    // A hand-written time ("45 dk (hazır mantıyla)") no longer holds once the time was recomputed.
    ...(changed ? { timeNote: undefined } : {}),
    portions,
  };
}

/** Already scaled copies keep what they know; a plain recipe is read as written. */
export function stepViewOf(r: Recipe | ScaledRecipe, step: number): StepView | null {
  return "stepViews" in r ? ((r as ScaledRecipe).stepViews[step] ?? null) : null;
}
