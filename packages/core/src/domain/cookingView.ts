import type { CookingSession, PantryItem, Recipe } from "../data/models";
import { recipesMap, type AppState } from "../store/app";
import { dishesToCook, sessionDish, type CookTarget, type MissingForCooking } from "./cooking";
import { ingredientKey, type ListRow } from "./shopping";
import { dayFor, menuFor, menuItems, totalMinutes, type PlanState } from "./plan";
import { eatersOn, extraNeeds, householdSizeOf, keepsForTomorrow, mealPortions, plannedRecipe, type ExtraNeed, type MealPortions } from "./portions";
import { isLeftoverSource } from "./leftovers";
import { recipeNeeds, scaleRecipe, type ScaledRecipe } from "./scaling";

/** Store state → what the screens show about portions. One place for web and phone. */

type ViewState = Pick<AppState, "planItems" | "planDays" | "matches" | "recipes" | "household" | "members">;

const planOf = (s: ViewState): PlanState => ({ items: s.planItems, days: s.planDays, matches: s.matches, recipesById: recipesMap(s.recipes) });

/** People at the table on `date`. */
export function peopleOn(s: ViewState, date: string): number {
  return eatersOn(dayFor(s.planDays, date), householdSizeOf(s.household, s.members.length));
}

/** The evening's dishes as they will be cooked, by recipe id. */
export function eveningRecipes(s: ViewState, date: string): Map<string, ScaledRecipe> {
  const st = planOf(s);
  const out = new Map<string, ScaledRecipe>();
  for (const i of menuItems(menuFor(s.planItems, date))) {
    const r = plannedRecipe(st, s.household, i, s.members.length);
    if (r) out.set(r.id, r);
  }
  return out;
}

export function eveningMinutes(s: ViewState, date: string): number {
  return totalMinutes(menuFor(s.planItems, date), eveningRecipes(s, date));
}

export interface RecipePortions {
  /** The recipe for the servings shown. */
  recipe: ScaledRecipe;
  /** People eating: what the stepper shows. */
  eaters: number;
  /** Portions for later on top of that (planned dish only). */
  leftover: number;
  /** The evening this stepper changes; null: just looking, nothing is saved. */
  date: string | null;
  /** "Yarına da kalsın" for this dish: null when it isn't offered. */
  keep: { itemId: string; on: boolean; portions: number } | null;
}

/** Recipe detail: the planned evening's servings when opened from the plan, else the household's (or `looking`). */
export function recipePortions(s: ViewState & Pick<AppState, "today">, recipe: Recipe, date: string | null, looking: number | null): RecipePortions {
  const item = date ? s.planItems.find((i) => i.date === date && i.recipeId === recipe.id && i.source !== "leftover") : undefined;
  if (date && item) {
    const st = planOf(s);
    const p: MealPortions = mealPortions(st, s.household, item, s.members.length);
    const open = date >= s.today && dayFor(s.planDays, date)?.status !== "cooked";
    const size = householdSizeOf(s.household, s.members.length);
    const offer = open && isLeftoverSource(menuFor(s.planItems, date), item) && keepsForTomorrow(recipe);
    return {
      recipe: scaleRecipe(recipe, p.requested),
      eaters: p.eaters,
      leftover: p.leftover,
      date: open ? date : null,
      keep: offer ? { itemId: item.id, on: p.leftover > 0, portions: size } : null,
    };
  }
  const eaters = looking ?? householdSizeOf(s.household, s.members.length);
  return { recipe: scaleRecipe(recipe, eaters), eaters, leftover: 0, date: null, keep: null };
}

export interface CookingPortions {
  dishes: ScaledRecipe[];
  eaters: number;
  /** To get before cooking, when more people come than was planned at the start. */
  extra: ExtraNeed[];
}

/**
 * Cooking mode: every dish for the people eating, with steps already begun kept as they were cooked.
 * `plannedFor` is how many the evening was planned for when the screen opened (extra amounts compare to it).
 */
export function cookingPortions(
  s: ViewState & Pick<AppState, "pantry">,
  target: CookTarget,
  session: CookingSession | null,
  opts: { looking?: number | null; plannedFor?: number | null } = {},
): CookingPortions {
  const st = planOf(s);
  const size = householdSizeOf(s.household, s.members.length);
  const eaters = target.kind === "menu" ? peopleOn(s, target.date) : (session?.eaters ?? opts.looking ?? size);
  const requested = (r: Recipe, people: number): number => {
    const item = target.kind === "menu" ? s.planItems.find((i) => i.date === target.date && i.recipeId === r.id && i.source !== "leftover") : undefined;
    return item ? people + mealPortions(st, s.household, item, s.members.length).leftover : people;
  };
  const raw = dishesToCook(target, s.planItems, st.recipesById);
  const dishes = raw.map((r) => (session ? sessionDish(session, r, requested(r, eaters)) : scaleRecipe(r, requested(r, eaters))));
  const was = opts.plannedFor ?? eaters;
  const extra =
    was < eaters
      ? extraNeeds(
          raw.map((r) => recipeNeeds(r, requested(r, was))),
          raw.map((r) => recipeNeeds(r, requested(r, eaters))),
          s.pantry,
        )
      : [];
  return { dishes, eaters, extra };
}


/**
 * The heads-up before cooking without saying anything twice: what was partly bought or is partly at
 * home goes under "extra" with just the difference; what isn't there at all stays under "missing".
 */
export function beforeCooking(missing: MissingForCooking, extra: ExtraNeed[], rows: ListRow[], pantry: PantryItem[]): MissingForCooking & { extra: ExtraNeed[] } {
  const partly = (name: string) => rows.some((r) => r.key === ingredientKey(name) && (!!r.bought || !!r.checkedBy)) || pantry.some((p) => p.name === name);
  const gone = new Set(missing.ingredients.map((m) => m.name));
  const shown = extra.filter((e) => partly(e.name) || !gone.has(e.name));
  const names = new Set(shown.map((e) => e.name));
  const ingredients = missing.ingredients.filter((m) => !names.has(m.name));
  return { prep: missing.prep, ahead: missing.ahead, ingredients, extra: shown, count: missing.prep.length + missing.ahead.length + ingredients.length + shown.length };
}
