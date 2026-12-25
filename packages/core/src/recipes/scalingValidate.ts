import type { Recipe } from "../data/models";
import { findDurations } from "../domain/durations";
import { mentionsAmount, placeholders, recipeScalingSchema, scaleRecipe, templateBase, templateRest, type RecipeScaling } from "../domain/scaling";
import { catalogToRecipe } from "./load";
import type { CatalogRecipe } from "./schema";

/** Household sizes every labelled recipe has to survive. */
export const CHECK_SERVINGS = [1, 2, 4, 6, 8, 12] as const;

/**
 * Everything a recipe's scaling labels must satisfy: for the catalog's label files (scripts/validate-scaling.ts)
 * and for recipes added from the admin panel. `complete`: every timed step must have a type and every
 * amount in a step must be a placeholder (the catalog's rule); without it only what is there is checked.
 */
export function scalingProblems(c: CatalogRecipe, raw: unknown, opts: { complete?: boolean } = {}): string[] {
  const parsed = recipeScalingSchema.safeParse(raw);
  if (!parsed.success) return parsed.error.issues.map((i) => `scaling.${i.path.join(".") || "(root)"}: ${i.message}`);
  const s: RecipeScaling = parsed.data;
  const out: string[] = [];
  for (const i of Object.keys(s.ingredients ?? {})) if (!c.ingredients[Number(i)]) out.push(`ingredients.${i}: no such ingredient`);
  if (s.minServings && s.minServings > c.servings) out.push(`minServings ${s.minServings} is more than the recipe's own ${c.servings}`);

  for (const [i, step] of Object.entries(s.steps ?? {})) {
    const written = c.steps[Number(i)];
    if (!written) {
      out.push(`steps.${i}: no such step`);
      continue;
    }
    const timed = written.timerSeconds || findDurations(written.text.tr).length > 0;
    if (step.time && step.time !== "fixed" && !timed) out.push(`steps.${i}: "${step.time}" on a step without a time`);
    if (step.time === "batch" && !step.servingsPerBatch) out.push(`steps.${i}: batch needs servingsPerBatch`);
    if (step.time !== "batch" && step.servingsPerBatch) out.push(`steps.${i}: servingsPerBatch without batch`);
    if (opts.complete && (step.time === "mass" || step.time === "batch") && !step.cue) out.push(`steps.${i}: ${step.time} needs a cue`);
    if (step.text) {
      for (const l of ["tr", "en"] as const) {
        if (templateBase(step.text[l]) !== written.text[l]) out.push(`steps.${i}.text.${l}: not the original text at the recipe's own servings`);
        for (const p of placeholders(step.text[l])) if (!c.ingredients[p.ingredient]) out.push(`steps.${i}.text.${l}: placeholder for ingredient ${p.ingredient}, which doesn't exist`);
        if (/\{\{|\}\}/.test(templateBase(step.text[l]))) out.push(`steps.${i}.text.${l}: broken placeholder`);
      }
      const ids = (l: "tr" | "en") => placeholders(step.text![l]).map((p) => p.ingredient).sort((a, b) => a - b).join(",");
      if (ids("tr") !== ids("en")) out.push(`steps.${i}.text: TR and EN use different placeholders (${ids("tr") || "none"} / ${ids("en") || "none"})`);
    }
  }
  if (opts.complete) {
    c.steps.forEach((st, i) => {
      if (findDurations(st.text.tr).length > 0 && !s.steps?.[String(i)]?.time) out.push(`steps.${i}: timed step without a type`);
      const label = s.steps?.[String(i)];
      if (!label?.text && label?.keep === undefined && repeatsAmount(c, i)) out.push(`steps.${i}: repeats an amount but has neither placeholders nor "keep"`);
      if (label?.text && label.keep === undefined)
        for (const l of ["tr", "en"] as const) if (mentionsAmount(templateRest(label.text[l]), names(c, l))) out.push(`steps.${i}: the ${l} text has another amount that isn't marked ("${templateRest(label.text[l]).trim()}")`);
    });
    if (wantsCue(c) && !Object.values(s.steps ?? {}).some((x) => x.cue)) out.push("meat, fish or egg is cooked, but no step says how to tell it is done");
  }
  if (out.length) return out;
  return amountProblems({ ...catalogToRecipe(c), scaling: s });
}

/** No amount may become zero, negative or absurd for any household size. */
export function amountProblems(r: Recipe): string[] {
  const out: string[] = [];
  for (const n of CHECK_SERVINGS) {
    const scaled = scaleRecipe(r, n);
    const ratio = scaled.servings / r.servings;
    scaled.ingredients.forEach((ing, i) => {
      const base = r.ingredients[i];
      if (ing.quantity === null || base.quantity === null) return;
      if (!(ing.quantity > 0) || !Number.isFinite(ing.quantity)) out.push(`${ing.name} is ${ing.quantity} for ${n}`);
      if (ing.unit === base.unit && ing.quantity > base.quantity * Math.max(1, ratio) * 1.6 + 1) out.push(`${ing.name} is ${ing.quantity} ${ing.unit ?? ""} for ${n} (written ${base.quantity} for ${r.servings})`);
    });
    if (scaled.steps.some((x) => /NaN|undefined|\{\{/.test(x))) out.push(`a step can't be read for ${n}`);
    if (scaled.cookMinutes > Math.max(60, r.cookMinutes * 12)) out.push(`cooking takes ${scaled.cookMinutes} min for ${n}`);
  }
  return out;
}

const names = (c: CatalogRecipe, l: "tr" | "en") => c.ingredients.map((x) => ({ name: x.name[l] }));

/** Does step `i` repeat an ingredient amount, in either language? */
export function repeatsAmount(c: CatalogRecipe, i: number): boolean {
  return (["tr", "en"] as const).some((l) => mentionsAmount(c.steps[i].text[l], names(c, l)));
}

const ANIMAL = /^(?!.*(stock|noodle|bone))(minced|diced|beef|lamb|veal|chicken|turkey|duck|quail|whole-chicken|goose|rabbit|liver|egg$|anchovy|sea-|salmon|trout|mackerel|bonito|bluefish|whiting|red-mullet|horse-mackerel|sardine|turbot|cod|white-fish|tuna|shrimp|squid|octopus|mussel|clam)/;
/** Meat, poultry, fish or egg that goes on the heat for a stated time. */
export function wantsCue(c: CatalogRecipe): boolean {
  return c.cookMinutes > 0 && c.steps.some((s) => findDurations(s.text.tr).length > 0) && c.ingredients.some((i) => ANIMAL.test(i.pantryKey));
}
