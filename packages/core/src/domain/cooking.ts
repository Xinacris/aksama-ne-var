import type { CookingSession, CookingTimer, Ingredient, PantryItem, PlanItem, PrepItem, PrepTask, Recipe, Slot, Unit } from "../data/models";
import { findDurations, formatTimerLength, type FoundDuration } from "./durations";
import { scaleRecipe, stepViewOf, type ScaledRecipe } from "./scaling";
import { formatIngredientQuantity, ingredientStatus, recipeLabel, type ListRow } from "./shopping";
import { leadDays } from "./prep";
import { METRIC_ML } from "./units";
import { t } from "../i18n";

/**
 * Cooking mode, pure parts: what to cook, the merged "Hazırlık" list, step
 * positions per dish, overall progress and timers kept as absolute end times.
 */

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export type CookTarget = { kind: "menu"; date: string } | { kind: "recipe"; recipeId: string };

/** `/pisir/2026-10-12` is that evening's menu; anything else is a recipe id. */
export function parseCookTarget(id: string): CookTarget {
  return ISO.test(id) ? { kind: "menu", date: id } : { kind: "recipe", recipeId: id };
}

/** Cooking order of a menu: soup, main, side, salad — the design's tab order — then dessert. */
const ORDER: Slot[] = ["corba", "ana", "yaninda", "salata", "tatli"];

/** Dishes to cook: planned, with steps, not a dolapta leftover (already cooked). */
export function dishesToCook(target: CookTarget, items: PlanItem[], recipesById: Map<string, Recipe>): Recipe[] {
  if (target.kind === "recipe") {
    const r = recipesById.get(target.recipeId);
    return r && r.steps.length ? [r] : [];
  }
  return ORDER.map((slot) => items.find((i) => i.date === target.date && i.slot === slot && i.source !== "leftover"))
    .map((i) => (i ? recipesById.get(i.recipeId) : undefined))
    .filter((r): r is Recipe => !!r && r.steps.length > 0);
}

export interface PrepListRow {
  key: string;
  /** Stored ingredient name ("evde var", list). */
  name: string;
  /** Shown name in the current language. */
  label: string;
  amount: string;
  /** Dishes using it, for menus ("köfte, pilav"). */
  forDishes: string[];
  staple: boolean;
}

/** All ingredients of the menu merged by name; amounts added when the units can be summed. */
export function mergedIngredients(recipes: Recipe[]): PrepListRow[] {
  const rows = new Map<string, { name: string; parts: Ingredient[]; dishes: string[]; staple: boolean }>();
  for (const r of recipes) {
    for (const ing of r.ingredients) {
      const key = ing.name.toLocaleLowerCase("tr");
      const row = rows.get(key) ?? { name: ing.name, parts: [], dishes: [], staple: !!ing.staple };
      row.parts.push(ing);
      if (!row.dishes.includes(recipeLabel(r))) row.dishes.push(recipeLabel(r));
      row.staple = row.staple && !!ing.staple;
      rows.set(key, row);
    }
  }
  const out: PrepListRow[] = [];
  for (const [key, row] of rows) {
    out.push({ key, name: row.name, label: row.parts[0]?.label ?? row.name, amount: mergeAmounts(row.parts), forDishes: row.dishes, staple: row.staple });
  }
  // Staples (salt, spices) last: they are usually at hand.
  return out.sort((a, b) => Number(a.staple) - Number(b.staple));
}

/** Several dishes together: nobody measures 6,75 spoons, so above four the total goes to halves. */
function measurableSum(sum: number, unit: Unit | null): number {
  return unit && METRIC_ML[unit] && unit !== "ml" && unit !== "l" && sum > 4 ? Math.round(sum * 2) / 2 : sum;
}

function mergeAmounts(parts: Ingredient[]): string {
  const measured = parts.filter((p) => p.quantity !== null);
  if (!measured.length) return "";
  if (measured.length === 1) return formatIngredientQuantity(measured[0]);
  const sameUnit = measured.every((p) => p.unit === measured[0].unit);
  if (sameUnit) return formatIngredientQuantity({ quantity: measurableSum(measured.reduce((s, p) => s + (p.quantity ?? 0), 0), measured[0].unit), unit: measured[0].unit });
  // Different kitchen measures: list them ("1 yemek kaşığı + 2 tatlı kaşığı").
  return measured.map((p) => formatIngredientQuantity(p)).join(" + ");
}

/** Prep-ahead reminders for this evening that are not done yet (shown on top of "Hazırlık"). */
export function pendingPrep(tasks: PrepTask[], target: CookTarget, recipeIds: string[], todayIso: string): PrepTask[] {
  const date = target.kind === "menu" ? target.date : todayIso;
  return tasks.filter((t) => t.date === date && recipeIds.includes(t.recipeId) && t.status === "pending").sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

export interface MissingIngredient extends PrepListRow {
  /** Already on the shopping list (not bought yet): "Listeye ekle" would add nothing. */
  onList: boolean;
  /** First use in the menu, for "Listeye ekle" (unit, aisle, recipe). */
  ingredient: Ingredient;
  recipeId: string;
}

export interface MissingForCooking {
  /** Prep-ahead tasks for this evening not marked done. */
  prep: PrepTask[];
  /**
   * What takes days and has no reminder because the dish wasn't planned for this evening
   * ("8 gün önceden: hamsileri … buzluğa koy"): said before the first step, not in the middle of cooking.
   */
  ahead: { recipeId: string; label: string; offset: PrepItem["offset"] }[];
  /** Ingredients neither bought (ticked in Liste) nor "evde var"; staples count as at hand. */
  ingredients: MissingIngredient[];
  count: number;
}

/**
 * What is actually missing before cooking ("Başlamadan önce · 3 eksik").
 * Nothing missing → cooking mode opens on step 1.
 */
export function missingForCooking(args: {
  recipes: Recipe[];
  rows: ListRow[];
  pantry: PantryItem[];
  tasks: PrepTask[];
  target: CookTarget;
  today: string;
}): MissingForCooking {
  const prep = pendingPrep(args.tasks, args.target, args.recipes.map((r) => r.id), args.today);
  const firstUse = new Map<string, { ing: Ingredient; recipeId: string }>();
  for (const r of args.recipes)
    for (const ing of r.ingredients) {
      const seen = firstUse.get(ing.name);
      if (!seen) firstUse.set(ing.name, { ing, recipeId: r.id });
      // The whole menu's need decides whether the stock is enough.
      else if (seen.ing.unit === ing.unit && seen.ing.quantity !== null && ing.quantity !== null) firstUse.set(ing.name, { ...seen, ing: { ...seen.ing, quantity: seen.ing.quantity + ing.quantity } });
    }
  const ingredients: MissingIngredient[] = [];
  for (const row of mergedIngredients(args.recipes)) {
    if (row.staple) continue;
    const use = firstUse.get(row.name)!;
    const status = ingredientStatus(use.ing, args.rows, args.pantry);
    if (status === "evde") continue;
    ingredients.push({ ...row, onList: status === "listede", ingredient: use.ing, recipeId: use.recipeId });
  }
  const date = args.target.kind === "menu" ? args.target.date : args.today;
  const ahead = args.recipes.flatMap((r) =>
    r.prepItems
      .filter((p) => leadDays(p.offset) > 0 && !args.tasks.some((x) => x.date === date && x.recipeId === r.id && x.offset === p.offset))
      .map((p) => ({ recipeId: r.id, label: p.label, offset: p.offset })),
  );
  return { prep, ahead, ingredients, count: prep.length + ahead.length + ingredients.length };
}

// ───────────────────────── steps ─────────────────────────

export function stepOf(session: Pick<CookingSession, "positions">, recipe: Recipe): number {
  return Math.min(Math.max(0, session.positions[recipe.id] ?? 0), Math.max(0, recipe.steps.length - 1));
}

/** Move within a dish; returns the new positions (others keep theirs). */
export function moveStep(positions: Record<string, number>, recipe: Recipe, delta: number): Record<string, number> {
  const cur = positions[recipe.id] ?? 0;
  const next = Math.min(Math.max(0, cur + delta), recipe.steps.length - 1);
  return { ...positions, [recipe.id]: next };
}

/** "adım 3/7": steps reached across all dishes (the current one counts). */
export function overallProgress(session: Pick<CookingSession, "positions" | "phase">, recipes: Recipe[]): { step: number; total: number } {
  const total = recipes.reduce((s, r) => s + r.steps.length, 0);
  if (session.phase === "done") return { step: total, total };
  if (session.phase === "prep") return { step: 0, total };
  const passed = recipes.reduce((s, r) => s + Math.min(session.positions[r.id] ?? 0, r.steps.length - 1), 0);
  return { step: Math.min(total, passed + 1), total };
}

/** Timer buttons for a step: at most two durations ("10 dakika haşla, sonra 1 saat pişir"). */
export function stepTimers(text: string): FoundDuration[] {
  return findDurations(text).slice(0, 2);
}

/** Buttons for a step cooked pan by pan: one per batch, at most this many. */
const MAX_BATCH_TIMERS = 10;

/** The step's times for the servings cooked, with one entry per batch where it goes pan by pan. */
function stepButtons(recipe: Recipe | ScaledRecipe, step: number): { duration: FoundDuration; batch?: { n: number; of: number } }[] {
  const view = stepViewOf(recipe, step);
  if (!view) return stepTimers(recipe.steps[step] ?? "").map((duration) => ({ duration }));
  const found = view.durations.slice(0, 2);
  if (!view.batches) return found.map((duration) => ({ duration }));
  const { count, seconds } = view.batches;
  const of = Math.min(count, MAX_BATCH_TIMERS);
  const main = view.durations.find((d) => d.seconds === seconds) ?? { seconds, text: "", index: 0 };
  // Slots stay put when the number of batches changes: other times first, then the batches.
  return [...found.filter((d) => d !== main).map((duration) => ({ duration })), ...Array.from({ length: of }, (_, i) => ({ duration: main, batch: { n: i + 1, of } }))];
}

// ───────────────────────── servings while cooking ─────────────────────────

/** Servings being cooked now: the session's latest word, else what was planned. */
export function sessionServings(session: Pick<CookingSession, "portions">, recipeId: string, planned: number): number {
  return session.portions?.[recipeId]?.at(-1)?.servings ?? planned;
}

function servingsAtStep(history: { from: number; servings: number }[], step: number): number {
  let out = history[0].servings;
  for (const h of history) if (h.from <= step) out = h.servings;
  return out;
}

/** The dish as this session cooks it: amounts for the latest servings, steps already begun for theirs. */
export function sessionDish(session: Pick<CookingSession, "portions">, recipe: Recipe, planned: number): ScaledRecipe {
  const history = session.portions?.[recipe.id];
  return scaleRecipe(recipe, sessionServings(session, recipe.id, planned), history && history.length > 1 ? (i) => servingsAtStep(history, i) : undefined);
}

/** A step counts as begun once it is behind the cook, or a timer was started from it. */
function firstUnbegunStep(session: Pick<CookingSession, "positions" | "timers" | "phase">, recipeId: string): number {
  if (session.phase === "prep") return 0;
  const at = session.positions[recipeId] ?? 0;
  const timed = session.timers.filter((x) => x.recipeId === recipeId).map((x) => x.step);
  return Math.max(at, ...timed.map((s) => s + 1));
}

/** One more (or one fewer) at the table while cooking: amounts and steps not begun follow; timers are left alone. */
export function changeSessionServings(
  session: Pick<CookingSession, "portions" | "positions" | "timers" | "phase">,
  dishes: readonly { recipeId: string; servings: number; was: number }[],
): NonNullable<CookingSession["portions"]> {
  const out = { ...session.portions };
  for (const d of dishes) {
    const from = firstUnbegunStep(session, d.recipeId);
    const history = out[d.recipeId] ?? [{ from: 0, servings: d.was }];
    const kept = history.filter((h) => h.from < from);
    out[d.recipeId] = [...kept, { from, servings: d.servings }];
  }
  return out;
}

// ───────────────────────── timers ─────────────────────────

export function newTimer(args: { id: string; recipe: Recipe; step: number; seconds: number; now: Date; slot?: number }): CookingTimer {
  return {
    id: args.id,
    recipeId: args.recipe.id,
    step: args.step,
    ...(args.slot != null ? { slot: args.slot } : {}),
    label: `${recipeLabel(args.recipe)} · ${formatTimerLength(args.seconds)}`,
    seconds: args.seconds,
    endsAt: new Date(args.now.getTime() + args.seconds * 1000).toISOString(),
    dismissed: false,
  };
}

/** Seconds left; computed from the end time, so a reload or another tab shows the same thing. */
export function remainingSeconds(t: Pick<CookingTimer, "endsAt"> & { seconds?: number; pausedLeft?: number | null }, now: Date): number {
  if (t.pausedLeft != null) return t.pausedLeft;
  const left = Math.max(0, Math.ceil((Date.parse(t.endsAt) - now.getTime()) / 1000));
  // A render clock up to a second old must not show "20:01" for a 20-minute timer.
  return t.seconds ? Math.min(t.seconds, left) : left;
}

export function isFinished(t: Pick<CookingTimer, "endsAt"> & { pausedLeft?: number | null }, now: Date): boolean {
  return t.pausedLeft == null && remainingSeconds(t, now) === 0;
}

export function isPaused(t: Pick<CookingTimer, "pausedLeft">): boolean {
  return t.pausedLeft != null;
}

/** Pause a running timer: the seconds left are frozen; a finished or paused one is returned as is. */
export function pauseTimer(t: CookingTimer, now: Date): CookingTimer {
  if (isPaused(t) || isFinished(t, now)) return t;
  return { ...t, pausedLeft: remainingSeconds(t, now) };
}

/** Resume: a new end time from the frozen seconds (a new `endsAt`, so the alarm can ring for it). */
export function resumeTimer(t: CookingTimer, now: Date): CookingTimer {
  if (!isPaused(t)) return t;
  return { ...t, endsAt: new Date(now.getTime() + (t.pausedLeft ?? 0) * 1000).toISOString(), pausedLeft: null };
}

/** Start again from the full length (also brings back a dismissed one). */
export function restartTimer(t: CookingTimer, now: Date): CookingTimer {
  return { ...t, endsAt: new Date(now.getTime() + t.seconds * 1000).toISOString(), pausedLeft: null, dismissed: false };
}

/** Edit: add (or with a negative delta, take away) time; a finished timer starts counting again. Never below 1 s. */
export function addTimerTime(t: CookingTimer, deltaSeconds: number, now: Date): CookingTimer {
  const left = Math.max(1, remainingSeconds(t, now) + deltaSeconds);
  const seconds = Math.max(t.seconds, left);
  if (isPaused(t)) return { ...t, seconds, pausedLeft: left };
  return { ...t, seconds, endsAt: new Date(now.getTime() + left * 1000).toISOString(), dismissed: false };
}

/** Running first (soonest end first), then finished ones not yet dismissed. */
export function visibleTimers(timers: CookingTimer[], now: Date): CookingTimer[] {
  return timers
    .filter((t) => !t.dismissed)
    .sort((a, b) => Number(isFinished(a, now)) - Number(isFinished(b, now)) || a.endsAt.localeCompare(b.endsAt));
}

export interface TimerSlot {
  duration: FoundDuration;
  /** 0 or 1: the button's place under the step. */
  slot: number;
  /** The timer this button started, while it isn't closed. */
  timer: CookingTimer | null;
  /** "1. parti": which pan this is, when the step is cooked in batches. */
  batch?: { n: number; of: number };
}

/**
 * The step's timer buttons, each with the timer it started. Matched by `slot`, not by length:
 * +1 dk changes `seconds`, and the countdown must stay where it was. Older timers without
 * a slot fall back to the length, then to the first free button.
 */
export function stepTimerSlots(timers: CookingTimer[], recipe: Recipe, step: number): TimerSlot[] {
  const found = stepButtons(recipe, step);
  const mine = timers.filter((t) => t.recipeId === recipe.id && t.step === step && !t.dismissed);
  const used = new Set<string>();
  const take = (pred: (t: CookingTimer) => boolean) => {
    const t = mine.find((x) => !used.has(x.id) && pred(x)) ?? null;
    if (t) used.add(t.id);
    return t;
  };
  const slots: TimerSlot[] = found.map((f, slot) => ({ ...f, slot, timer: take((t) => t.slot === slot) }));
  for (const s of slots) s.timer ??= take((t) => t.slot == null && t.seconds === s.duration.seconds);
  for (const s of slots) s.timer ??= take((t) => t.slot == null);
  return slots;
}

/** Timers not shown under the current step (other steps, other dishes): the compact strip. */
export function otherTimers(timers: CookingTimer[], recipe: Recipe, step: number, now: Date): CookingTimer[] {
  const inline = new Set(stepTimerSlots(timers, recipe, step).flatMap((s) => (s.timer ? [s.timer.id] : [])));
  return visibleTimers(timers, now).filter((t) => !inline.has(t.id));
}

/**
 * What a timer is called in cooking mode: its step ("Adım 2"), with the dish in front when the
 * menu has several ("Pilav · Adım 2"). The recipe name alone made rows wrap and said nothing.
 */
export function timerStepLabel(timer: Pick<CookingTimer, "step" | "recipeId">, dish: Recipe | null | undefined, withDish: boolean): string {
  const step = t("cook.timerStep", { n: timer.step + 1 });
  return withDish && dish ? `${recipeLabel(dish)} · ${step}` : step;
}

/** Timers that just finished and still need the banner. */
export function ringingTimers(timers: CookingTimer[], now: Date): CookingTimer[] {
  return timers.filter((t) => !t.dismissed && isFinished(t, now));
}
