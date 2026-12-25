import type { Household, Member, PlanDay, PlanItem, Recipe } from "../data/models";
import { t } from "../i18n";
import { cookServings, recipeNeeds, scaleRecipe, type CookServings, type ScaledRecipe } from "./scaling";
import { eveningOutcome, isLeftoverSource, type LunchSetting } from "./leftovers";
import { dayFor, menuFor, type PlanState } from "./plan";
import { formatAmounts, toBase, type Amount } from "./shopping";

/**
 * How many people a meal is for. `householdSize` is who eats at home (children and a partner without
 * the app included); an evening's `eaters` overrides it for that evening only; portions kept for later
 * come on top, for the dish whose leftovers matter.
 */

export const MAX_HOUSEHOLD_SIZE = 12;
/** What onboarding starts from: the answer is one tap away either side. */
export const DEFAULT_SIZE = 2;
/** A dinner with guests can be bigger than any household. */
export const MAX_EATERS = 20;

export type SizedHousehold = LunchSetting & Pick<Household, "householdSize">;

export function householdSizeOf(h: Pick<Household, "householdSize"> | null | undefined, memberCount = 1): number {
  return Math.min(MAX_HOUSEHOLD_SIZE, Math.max(1, h?.householdSize ?? memberCount));
}

/**
 * One person, on their own in the app too: no partner invitation, no matching. A second app member
 * always counts, whatever the size says, so nobody's swipes are ignored.
 */
export function livesAlone(h: Pick<Household, "householdSize"> | null | undefined, members: readonly Pick<Member, "id">[]): boolean {
  return members.length <= 1 && householdSizeOf(h, members.length) === 1;
}

/** The size can't go below the number of people using the app in this household. */
export function clampHouseholdSize(n: number, memberCount: number): number {
  return Math.min(MAX_HOUSEHOLD_SIZE, Math.max(1, memberCount, Math.round(n)));
}

export function eatersOn(day: Pick<PlanDay, "eaters"> | undefined, size: number): number {
  return day?.eaters ?? size;
}

export interface MealPortions extends CookServings {
  /** People at the table that evening. */
  eaters: number;
  /** Portions kept for later, on top. */
  leftover: number;
}

/**
 * Servings of one planned dish: everyone at the table, plus portions for later where the leftover
 * settings (or "Yarına da kalsın") ask for them. A dish that already is a leftover is not cooked.
 */
export function mealPortions(state: PlanState, household: SizedHousehold | null, item: PlanItem, memberCount: number): MealPortions {
  const recipe = state.recipesById.get(item.recipeId);
  const size = householdSizeOf(household, memberCount);
  const eaters = eatersOn(dayFor(state.days, item.date), size);
  const leftover = item.source === "leftover" ? 0 : (item.leftoverPortions ?? defaultLeftoverPortions(state, household, item, size));
  const base = recipe ? cookServings(recipe, eaters + leftover) : { base: 1, requested: eaters + leftover, servings: eaters + leftover, min: null };
  return { ...base, eaters, leftover };
}

/** One more meal for everyone at home when the evening's dish is meant to last (lunch tomorrow or the fridge). */
function defaultLeftoverPortions(state: PlanState, household: SizedHousehold | null, item: PlanItem, size: number): number {
  if (!household || !isLeftoverSource(menuFor(state.items, item.date), item)) return 0;
  const outcome = eveningOutcome(state, household, item.date);
  return outcome?.kind === "lunch" || outcome?.kind === "fridge" ? size : 0;
}

/** The planned dish as it is cooked: rounded amounts, rendered steps. */
export function plannedRecipe(state: PlanState, household: SizedHousehold | null, item: PlanItem, memberCount: number): ScaledRecipe | null {
  const r = state.recipesById.get(item.recipeId);
  return r ? scaleRecipe(r, mealPortions(state, household, item, memberCount).requested) : null;
}

/** The planned dish's exact amounts, for the shopping list and the pantry. */
export function plannedNeeds(state: PlanState, household: SizedHousehold | null, item: PlanItem, memberCount: number): Recipe | null {
  const r = state.recipesById.get(item.recipeId);
  return r ? recipeNeeds(r, mealPortions(state, household, item, memberCount).requested) : null;
}

// ───────────────────────── one more person ─────────────────────────

export interface ExtraNeed {
  name: string;
  label: string;
  /** "250 g", as sold. */
  text: string;
}

/**
 * What to get on top when more people come than was planned: the difference between two versions of the
 * same dishes (exact amounts from `recipeNeeds`). Staples are at home; measured stock that covers the
 * new need is left out.
 */
export function extraNeeds(before: readonly Recipe[], after: readonly Recipe[], pantry: readonly { name: string; quantity: number | null; unit: import("../data/models").Unit | null; status?: string }[]): ExtraNeed[] {
  const sum = (rs: readonly Recipe[]) => {
    const m = new Map<string, { label: string; parts: Map<string, number> }>();
    for (const r of rs)
      for (const i of r.ingredients) {
        if (i.staple || i.quantity === null) continue;
        const a = toBase(i.name, i.quantity, i.unit);
        const row = m.get(i.name) ?? { label: i.label ?? i.name, parts: new Map<string, number>() };
        row.parts.set(a.unit, (row.parts.get(a.unit) ?? 0) + (a.amount ?? 0));
        m.set(i.name, row);
      }
    return m;
  };
  const was = sum(before);
  const out: ExtraNeed[] = [];
  for (const [name, row] of sum(after)) {
    const amounts: Amount[] = [];
    for (const [unit, need] of row.parts) {
      const had = was.get(name)?.parts.get(unit) ?? 0;
      const stock = pantry
        .filter((p) => p.name === name && p.quantity !== null && p.status !== "low")
        .map((p) => toBase(p.name, p.quantity, p.unit))
        .filter((a) => a.unit === unit)
        .reduce((s, a) => s + (a.amount ?? 0), 0);
      const extra = need - Math.max(had, stock);
      if (extra > 1e-6) amounts.push({ amount: extra, unit });
    }
    if (amounts.length) out.push({ name, label: row.label, text: formatAmounts(name, amounts) });
  }
  return out;
}

// ───────────────────────── copy ─────────────────────────

/** "Bu tarif en az 4 kişilik yapılır, kalanı 3 gün saklayabilirsin." */
export function minServingsNote(c: Pick<CookServings, "min">, r: Pick<Recipe, "leftoverDays">): string | null {
  return c.min === null ? null : t("portions.minNote", { min: c.min, count: r.leftoverDays });
}

/** Dishes worth cooking double for tomorrow: not salads, nor what the catalog says doesn't last. */
export function keepsForTomorrow(r: Pick<Recipe, "course" | "leftoverLikelihood" | "leftoverDays" | "stub">): boolean {
  return !r.stub && r.course !== "salata" && r.leftoverLikelihood !== "low" && r.leftoverDays >= 1;
}
