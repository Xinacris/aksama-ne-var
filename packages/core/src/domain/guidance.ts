import { z } from "zod";
import type { Recipe } from "../data/models";
import { renderTemplate, scaleRecipe } from "./scaling";
import { formatIngredientQuantity } from "./shopping";

/**
 * Guidance for someone who has never cooked: a layer next to the recipe, which stays as it is. Data only;
 * it is loaded per small file (recipes/guidance.ts), checked by recipes/guidanceValidate.ts and shown in
 * cooking mode under "Detaylı anlatım". Anything missing or written for an older text shows nothing.
 */

const line = z.string().trim().min(1);
export const guidanceStepSchema = z.object({ how: z.array(line).min(1).max(4), cue: line.optional(), rescue: line.optional() }).strict();
/** One language of one recipe. `steps`: one entry per recipe step, in order. */
export const guidanceTextSchema = z.object({ equipment: z.array(line).min(1), prep: z.array(line), steps: z.array(guidanceStepSchema).min(1) }).strict();
export type GuidanceText = z.infer<typeof guidanceTextSchema>;
export const guidanceSchema = z.object({ hash: z.string().regex(/^[0-9a-f]{16}$/), tr: guidanceTextSchema, en: guidanceTextSchema }).strict();
/** Both languages and the recipe text they were written for: how hand-written guidance travels with an added recipe. */
export type Guidance = z.infer<typeof guidanceSchema>;
/** One data file: catalog id → text in the file's language. */
export type GuidanceFile = Record<string, GuidanceText & { hash: string }>;

/** FNV-1a, twice with different seeds: no crypto module on the phone, and nobody attacks this. */
export function fingerprint(text: string): string {
  const fnv = (seed: number) => {
    let h = seed;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
    return h.toString(16).padStart(8, "0");
  };
  return fnv(0x811c9dc5) + fnv(0x9e3779b9);
}

/** What guidance depends on: servings, ingredients with amounts, both languages of the steps. Needs the untranslated recipe. */
export function guidanceHash(r: Pick<Recipe, "servings" | "ingredients" | "steps" | "translations">): string {
  return fingerprint(JSON.stringify([r.servings, r.ingredients.map((i) => [i.name, i.quantity, i.unit]), r.steps, r.translations?.en?.steps ?? []]));
}

/** The text for this recipe, or null when it was written for another version of it. */
export function usableGuidance(r: Recipe, g: (GuidanceText & { hash: string }) | null | undefined): GuidanceText | null {
  return g && g.steps.length === r.steps.length && g.hash === guidanceHash(r) ? g : null;
}

/** `{{3}}`: the whole amount of ingredient 3, with its unit, for the people cooked for. */
export const WHOLE_AMOUNT = /\{\{(\d+)\}\}/g;

/** A guidance line for `servings` people: `{{3}}` and the step labels' own `{{3|40|g|40 gram}}`. */
export function renderGuidance(text: string, r: Recipe, servings: number): string {
  if (!text.includes("{{")) return text;
  const scaled = scaleRecipe(r, servings);
  return renderTemplate(
    text.replace(WHOLE_AMOUNT, (_m, i: string) => (scaled.ingredients[Number(i)] ? formatIngredientQuantity(scaled.ingredients[Number(i)]) : "")),
    r,
    scaled.servings / r.servings,
  ).replace(/ {2,}/g, " ").trim();
}
