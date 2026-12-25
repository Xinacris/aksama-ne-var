import { describe, expect, it } from "vitest";
import type { CookingSession, Household, PlanItem } from "@/data/models";
import { changeSessionServings, sessionDish, stepTimerSlots } from "@/domain/cooking";
import { clampHouseholdSize, extraNeeds, householdSizeOf, livesAlone, mealPortions, minServingsNote } from "@/domain/portions";
import { keepForTomorrow, leftoverFollowUps, moveDayToTomorrow, setEaters, type PlanState } from "@/domain/plan";
import { recipeNeeds } from "@/domain/scaling";
import { check, day, item, pantry, R, recipesById } from "@/testing/builders";
import { generateList, ingredientKey, ingredientStatus, planFinish } from "@/domain/shopping";

const MON = "2026-10-12";
const TUE = "2026-10-13";
const WED = "2026-10-14";
const home = (householdSize: number | undefined, extra: Partial<Household> = {}) => ({ lunchAtHome: "yes" as const, lunchDays: [], householdSize, ...extra });
const st = (items: PlanItem[], days = [day(MON)]): PlanState => ({ items, days, matches: [], recipesById });

describe("household size", () => {
  it("defaults to the member count and never drops below it", () => {
    expect(householdSizeOf({}, 2)).toBe(2);
    expect(householdSizeOf({ householdSize: 5 }, 2)).toBe(5);
    expect(clampHouseholdSize(1, 2)).toBe(2);
    expect(clampHouseholdSize(40, 1)).toBe(12);
  });
  it("living alone needs size 1 and no second member", () => {
    const m = [{ id: "a" }];
    expect(livesAlone({ householdSize: 1 }, m)).toBe(true);
    expect(livesAlone({ householdSize: 2 }, m)).toBe(false);
    expect(livesAlone({ householdSize: 1 }, [...m, { id: "b" }])).toBe(false);
  });
});

describe("servings of a planned meal", () => {
  const kofte = item(MON, "ana", "İzmir köfte");
  it("is everyone at home", () => {
    expect(mealPortions(st([kofte]), home(5), kofte, 2)).toMatchObject({ eaters: 5, leftover: 0, servings: 5 });
  });
  it("guests change this evening only", () => {
    const ops = setEaters(MON, 8, 2);
    expect(ops).toEqual([{ op: "upsertDay", date: MON, patch: { eaters: 8 } }]);
    const other = item(TUE, "ana", "Karnıyarık");
    const s = st([kofte, other], [day(MON, { eaters: 8 })]);
    expect(mealPortions(s, home(2), kofte, 2).servings).toBe(8);
    expect(mealPortions(s, home(2), other, 2).servings).toBe(2);
    expect(setEaters(MON, 2, 2)[0]).toMatchObject({ patch: { eaters: null } });
  });
  it("leftovers wanted for lunch add one meal for the household, once, to the main dish", () => {
    const side = item(MON, "yaninda", "Bulgur pilavı");
    const s = st([kofte, side], [day(MON, { leftoverChoice: "lunch" })]);
    expect(mealPortions(s, home(2), kofte, 2)).toMatchObject({ eaters: 2, leftover: 2, servings: 4 });
    expect(mealPortions(s, home(2), side, 2)).toMatchObject({ leftover: 0, servings: 2 });
    const explicit = { ...kofte, leftoverPortions: 1 };
    expect(mealPortions(st([explicit], [day(MON, { leftoverChoice: "lunch" })]), home(1), explicit, 1).servings).toBe(2);
  });
  it("a dish that is itself a leftover adds nothing", () => {
    const left = item(TUE, "ana", "İzmir köfte", { source: "leftover", leftoverFrom: MON });
    expect(mealPortions(st([left]), home(2), left, 2).leftover).toBe(0);
  });
});

/** Apply plan-item ops, the way the store does. */
function apply(items: PlanItem[], ops: ReturnType<typeof keepForTomorrow>): PlanItem[] {
  let out = [...items];
  for (const o of ops) {
    if (o.op === "addItem") out.push({ ...item(o.row.date, o.row.slot, "Kuru fasulye"), ...o.row } as PlanItem);
    if (o.op === "removeItem") out = out.filter((i) => i.id !== o.id);
    if (o.op === "updateItem") out = out.map((i) => (i.id === o.id ? { ...i, ...o.patch } : i));
  }
  return out;
}

describe("'Yarına da kalsın'", () => {
  const bean = item(MON, "ana", "Kuru fasulye");
  const on = keepForTomorrow(st([bean]), { itemId: bean.id, on: true, portions: 1, by: "ali" });
  const kept = apply([bean], on);
  it("cooks two portions and plans the leftover for tomorrow", () => {
    expect(kept.find((i) => i.id === bean.id)?.leftoverPortions).toBe(1);
    expect(kept.find((i) => i.date === TUE)).toMatchObject({ source: "leftover", leftoverFrom: MON, recipeId: bean.recipeId });
    expect(mealPortions(st(kept, [day(MON, { leftoverChoice: "fridge" })]), home(1), kept[0], 1).servings).toBe(2);
  });
  it("off takes both back", () => {
    const off = apply(kept, keepForTomorrow(st(kept), { itemId: bean.id, on: false, portions: 1, by: "ali" }));
    expect(off).toHaveLength(1);
    expect(off[0].leftoverPortions).toBe(0);
  });
  it("never replaces what tomorrow already has", () => {
    const busy = [bean, item(TUE, "ana", "Karnıyarık")];
    expect(apply(busy, keepForTomorrow(st(busy), { itemId: bean.id, on: true, portions: 1, by: "ali" }))).toHaveLength(2);
  });
  it("the leftover follows its dish: moved along, or removed with it", () => {
    const moved = apply(kept, moveDayToTomorrow(st(kept), MON, "ali"));
    const after = apply(moved, leftoverFollowUps(kept, moved, []));
    expect(after.find((i) => i.source === "leftover")).toMatchObject({ date: WED, leftoverFrom: TUE });
    const gone = kept.filter((i) => i.source === "leftover");
    expect(apply(gone, leftoverFollowUps(kept, gone, []))).toEqual([]);
  });
  it("taking tomorrow's leftover off cooks the normal amount again, unless it is already cooked", () => {
    const only = kept.filter((i) => i.source !== "leftover");
    expect(apply(only, leftoverFollowUps(kept, only, []))[0].leftoverPortions).toBe(0);
    expect(leftoverFollowUps(kept, only, [day(MON, { status: "cooked" })])).toEqual([]);
  });
});

describe("guests after shopping", () => {
  const kofte = R("İzmir köfte");
  const kiyma = ingredientKey("Kıyma");
  const list = (people: number, checks = [] as ReturnType<typeof check>[]) => generateList({ planned: [recipeNeeds(kofte, people)], pantry: [], manualItems: [], checks, recipesById });
  const bought = { ...check(kiyma, "ali"), amounts: list(4).find((r) => r.key === kiyma)!.amounts };
  it("a bought item comes back with only the difference", () => {
    const row = list(8, [bought]).find((r) => r.key === kiyma)!;
    expect(row.checkedBy).toBeNull();
    expect(row.amounts).toEqual([{ amount: 500, unit: "g" }]);
    expect(list(4, [bought]).find((r) => r.key === kiyma)!.checkedBy).toBe("ali");
    expect(list(2, [bought]).find((r) => r.key === kiyma)!.checkedBy).toBe("ali");
  });
  it("finishing the shopping still puts what was bought at home", () => {
    const f = planFinish(list(8, [bought]));
    expect(f.boughtCount).toBe(1);
    expect(f.pantryAdds[0]).toMatchObject({ name: "Kıyma" });
  });
  it("a check from before amounts were stored still counts as bought", () => {
    expect(list(8, [check(kiyma, "ali")]).find((r) => r.key === kiyma)!.checkedBy).toBe("ali");
  });
  it("lists what is missing on top of the plan, minus what the pantry covers", () => {
    const extra = extraNeeds([recipeNeeds(kofte, 4)], [recipeNeeds(kofte, 6)], []);
    expect(extra.map((e) => e.name)).toContain("Kıyma");
    expect(extraNeeds([recipeNeeds(kofte, 4)], [recipeNeeds(kofte, 6)], [pantry("Kıyma", 2, "kg")]).map((e) => e.name)).not.toContain("Kıyma");
    expect(extraNeeds([recipeNeeds(kofte, 4)], [recipeNeeds(kofte, 2)], [])).toEqual([]);
  });
  it("the pantry check compares with the scaled amount", () => {
    const stock = [pantry("Kıyma", 600, "g")];
    const need = (n: number) => recipeNeeds(kofte, n).ingredients.find((i) => i.name === "Kıyma")!;
    expect(ingredientStatus(need(4), [], stock)).toBe("evde");
    expect(ingredientStatus(need(8), [], stock)).toBe("eksik");
  });
});

describe("changing servings while cooking", () => {
  const r = { ...R("İzmir köfte"), scaling: { steps: { "2": { time: "batch" as const, servingsPerBatch: 4 } } }, steps: ["200 g kıymayı yoğur.", "300 g patatesi doğra.", "Köfteleri 6 dakika kızart."] };
  const base = { positions: { [r.id]: 1 }, timers: [], phase: "steps" } as unknown as CookingSession;
  it("steps begun keep their amounts, later ones follow", () => {
    const portions = changeSessionServings(base, [{ recipeId: r.id, servings: 8, was: 4 }]);
    const dish = sessionDish({ portions }, r, 4);
    expect(dish.servings).toBe(8);
    expect(dish.stepViews[0].baseAmounts).toBe(false);
    expect(dish.stepViews[1].baseAmounts).toBe(true);
    expect(dish.stepViews[2].batches?.count).toBe(2);
  });
  it("a running timer is left alone", () => {
    const timer = { id: "t1", recipeId: r.id, step: 2, slot: 0, label: "x", durationSec: 360, endsAt: 1, dismissed: false } as never;
    const portions = changeSessionServings({ ...base, timers: [timer] }, [{ recipeId: r.id, servings: 8, was: 4 }]);
    const dish = sessionDish({ portions }, r, 4);
    expect(dish.stepViews[2].batches).toBeNull();
  });
  it("one timer button per batch", () => {
    const dish = sessionDish({}, r, 12);
    const list = stepTimerSlots([], dish, 2).slots;
    expect(list).toHaveLength(3);
    expect(list[1]).toMatchObject({ slot: 1, batch: { n: 2, of: 3 }, duration: { seconds: 360 } });
  });
});

describe("copy", () => {
  it("says the minimum with the recipe's own keeping days", () => {
    expect(minServingsNote({ min: 4 }, { leftoverDays: 3 })).toBe("Bu tarif en az 4 kişilik yapılır, kalanı 3 gün saklayabilirsin.");
    expect(minServingsNote({ min: null }, { leftoverDays: 3 })).toBeNull();
  });
});
