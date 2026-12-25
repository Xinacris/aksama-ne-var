import type { Member, PlanItem, PrepOffset, PrepTask, Recipe, User } from "../data/models";
import { addDays, clockTime, fromIsoDate, toIsoDate } from "./dates";
import { genitive, lowerFirstTr } from "../lib/text";
import { getLocale, intlTag, t } from "../i18n";

export const MORNING_TIME = "09:00";
export const NIGHT_BEFORE_TIME = "21:00";

function at(dateIso: string, hhmm: string): Date {
  const d = fromIsoDate(dateIso);
  const [h, m] = hhmm.split(":").map(Number);
  d.setHours(h, m, 0, 0);
  return d;
}

/** Offset in minutes before dinner, or null for the fixed slots. */
export function offsetMinutes(offset: PrepOffset): number | null {
  const m = /^-(\d+)min$/.exec(offset);
  return m ? Number(m[1]) : null;
}

const DAY_MIN = 24 * 60;

/** Whole days a prep item has to be done ahead ("-11520min" → 8); 0 for anything shorter than a day. */
export function leadDays(offset: PrepOffset): number {
  return Math.floor((offsetMinutes(offset) ?? 0) / DAY_MIN);
}

/** When a prep item is due for a dinner on `dateIso` at `dinnerTime`. */
export function prepDueAt(dateIso: string, offset: PrepOffset, dinnerTime: string): Date {
  if (offset === "morning") return at(dateIso, MORNING_TIME);
  if (offset === "night-before") return at(addDays(dateIso, -1), NIGHT_BEFORE_TIME);
  const mins = offsetMinutes(offset) ?? 0;
  return new Date(at(dateIso, dinnerTime).getTime() - mins * 60000);
}

/** Timeline label: "Sabah", "Pişirmeden 1 sa önce", "Pişirmeden 45 dk önce", "Akşamdan". */
export function offsetLabel(offset: PrepOffset): string {
  if (offset === "morning") return t("prep.offset.morning");
  if (offset === "night-before") return t("prep.offset.nightBefore");
  const mins = offsetMinutes(offset) ?? 0;
  if (mins >= DAY_MIN) return t("prep.offset.days", { d: leadDays(offset) });
  // "Pişirmeden": a bare "1 sa önce" reads like "1 hour ago".
  if (mins >= 60 && mins % 60 === 0) return t("prep.offset.hours", { h: mins / 60 });
  if (mins > 60) return t("prep.offset.hoursMins", { h: Math.floor(mins / 60), m: mins % 60 });
  return t("prep.offset.mins", { m: mins });
}

/** "Sabah 09:00", "Öğleden sonra 15:30", "Akşam 21:00" */
export function dayPartTime(d: Date): string {
  const h = d.getHours();
  return t(h < 12 ? "prep.part.morning" : h < 17 ? "prep.part.afternoon" : "prep.part.evening", { time: clockTime(d) });
}

const ORDER: Record<string, number> = { "night-before": 0, morning: 1 };
function sortKey(offset: PrepOffset): number {
  if (offset in ORDER) return ORDER[offset];
  const mins = offsetMinutes(offset) ?? 0;
  return mins >= DAY_MIN ? -mins : 10_000 - mins;
}

export function taskKey(t: Pick<PrepTask, "date" | "recipeId" | "label">): string {
  return `${t.date}|${t.recipeId}|${t.label}`;
}

export type TaskDraft = Omit<PrepTask, "id" | "createdAt" | "updatedAt"> & { id?: string };

/**
 * Regenerate prep tasks from the planned items. Tasks are assigned by
 * alternating household members in time order (first member gets the
 * first task of the day), and existing completion state is preserved.
 */
export function generatePrepTasks(args: {
  householdId: string;
  items: PlanItem[];
  recipesById: Map<string, Recipe>;
  members: Member[];
  existing: PrepTask[];
  dinnerTime: string;
  createdBy: string;
}): TaskDraft[] {
  const { items, recipesById, members, existing, dinnerTime } = args;
  const existingByKey = new Map(existing.map((t) => [taskKey(t), t]));
  const byDate = new Map<string, { recipe: Recipe; offset: PrepOffset; label: string; freezer: boolean }[]>();
  for (const item of items) {
    if (item.source === "leftover") continue; // already cooked: nothing to prepare
    const recipe = recipesById.get(item.recipeId);
    if (!recipe) continue;
    for (const p of recipe.prepItems) {
      const list = byDate.get(item.date) ?? [];
      if (!list.some((x) => x.recipe.id === recipe.id && x.label === p.label)) {
        list.push({ recipe, offset: p.offset, label: p.label, freezer: !!p.freezer });
      }
      byDate.set(item.date, list);
    }
  }
  const out: TaskDraft[] = [];
  const memberIds = members.map((m) => m.userId);
  for (const [date, list] of [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    list.sort((a, b) => sortKey(a.offset) - sortKey(b.offset));
    list.forEach((p, idx) => {
      const key = taskKey({ date, recipeId: p.recipe.id, label: p.label });
      const prev = existingByKey.get(key);
      out.push({
        ...(prev ? { id: prev.id } : {}),
        householdId: args.householdId,
        date,
        recipeId: p.recipe.id,
        label: p.label,
        offset: p.offset,
        freezer: p.freezer,
        dueAt: prepDueAt(date, p.offset, dinnerTime).toISOString(),
        assigneeId: prev?.assigneeId ?? (memberIds.length ? memberIds[idx % memberIds.length] : null),
        status: prev?.status ?? "pending",
        doneBy: prev?.doneBy ?? null,
        doneAt: prev?.doneAt ?? null,
        createdBy: prev?.createdBy ?? args.createdBy,
      });
    });
  }
  return out;
}

/** A task that needed days of lead, not done, and its day has passed: the dish was planned too late for it. */
export function isLate(task: Pick<PrepTask, "offset" | "dueAt" | "date" | "status">, todayIso: string): boolean {
  return leadDays(task.offset) > 0 && task.status === "pending" && task.date >= todayIso && toIsoDate(new Date(task.dueAt)) < todayIso;
}

/** Tasks due on the given local day (night-before tasks show up the evening before). */
export function tasksDueOn(tasks: PrepTask[], dayIso: string): PrepTask[] {
  return tasks
    .filter((t) => {
      const due = new Date(t.dueAt);
      const d = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`;
      return d === dayIso;
    })
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

/**
 * Today's top reminder, in due order: the first task that is still pending,
 * or that was completed recently (so the banner can show "tamamladı" with
 * an undo). Then what should have been started days ago for a coming evening.
 * If everything is long done, the last completed one is shown.
 */
export const RECENT_DONE_MS = 2 * 60 * 60 * 1000;

export function topReminder(tasks: PrepTask[], todayIso: string, nowDate: Date = new Date()): PrepTask | null {
  const today = tasksDueOn(tasks, todayIso);
  const current = today.find(
    (t) => t.status === "pending" || (t.doneAt !== null && nowDate.getTime() - new Date(t.doneAt).getTime() < RECENT_DONE_MS),
  );
  if (current) return current;
  const late = tasks.filter((t) => isLate(t, todayIso)).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (late) return late;
  const done = today.filter((t) => t.status === "done").sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? ""));
  return done[0] ?? null;
}

const PROPER_START = ["İzmir", "Hünkar", "Rus"];

/** Dish name inside a sentence: "tavuk sote", but "İzmir köfte". */
export function dishInSentence(name: string): string {
  if (PROPER_START.some((p) => name.startsWith(p))) return name;
  return getLocale() === "tr" ? lowerFirstTr(name) : name.charAt(0).toLocaleLowerCase("en") + name.slice(1);
}

const BACK_VOWELS = "aıou";
const ALL_VOWELS = "aeıioöuü";

/** Imperative → "…mayı/meyi unutma": "çıkar" → "çıkarmayı unutma". */
export function dontForget(label: string): string {
  const text = lowerFirstTr(label.trim());
  let last = "e";
  for (let i = text.length - 1; i >= 0; i--) {
    if (ALL_VOWELS.includes(text[i])) {
      last = text[i];
      break;
    }
  }
  const suffix = BACK_VOWELS.includes(last) ? "mayı" : "meyi";
  return `${text}${suffix} unutma`;
}

/** "Akşama İzmir köfte var, kıymayı buzluktan çıkarmayı unutma." */
export function reminderSentence(task: Pick<PrepTask, "label" | "date" | "dueAt"> & Partial<Pick<PrepTask, "offset" | "status">>, dish: Recipe | undefined, todayIso: string): string {
  const name = dish ? dishInSentence(dish.shortName ?? dish.name) : t("prep.dinner");
  const { offset, status } = task;
  const late = offset && status && isLate({ ...task, offset, status }, todayIso);
  const key = late ? "prep.reminder.late" : task.date === todayIso ? "prep.reminder.tonight" : task.date === addDays(todayIso, 1) ? "prep.reminder.tomorrow" : "prep.reminder.soon";
  const label = task.label.trim();
  return t(key, {
    days: offset ? leadDays(offset) : 0,
    dish: name,
    Dish: name.charAt(0).toLocaleUpperCase(intlTag()) + name.slice(1),
    todoTr: dontForget(label),
    todo: label.charAt(0).toLocaleLowerCase(intlTag()) + label.slice(1),
  });
}

/** "Sabah 09:00 · Ali'nin işi"; `late` replaces the time of a day that has passed. */
export function reminderMeta(task: Pick<PrepTask, "dueAt" | "assigneeId">, users: Map<string, User>, late?: string): string {
  const due = late ?? dayPartTime(new Date(task.dueAt));
  const who = task.assigneeId ? users.get(task.assigneeId) : undefined;
  return who ? t("prep.meta", { due, who: who.name, whoGen: genitive(who.name) }) : due;
}
