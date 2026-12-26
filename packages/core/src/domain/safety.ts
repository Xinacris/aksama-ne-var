import { SAFETY_NOTES, SAFETY_RULES, SAFETY_SOURCE, type SafetyId, type SafetyNote } from "../../data/guidance/safety";
import type { Recipe } from "../data/models";
import { catalogEntry } from "../data/seed/ingredients";

export { SAFETY_SOURCE, type SafetyNote };

/** A temperature inside the food, in the recipe's own steps ("iç sıcaklığı 74°C"). Oven temperatures have three digits. */
const CENTRE = /(?:iç|orta|merkez|kalın yer|centre|center|inside|middle|thickest)[^.]{0,60}?(?<!\d)(\d{2})\s?°\s?C|(?<!\d)(\d{2})\s?°\s?C[^.]{0,40}(?:iç|orta|merkez|centre|center|inside|middle)/i;

/** The notes for one dish; `limit` false when the recipe is at least as strict (a centre temperature as high, fewer days in the fridge): the recipe wins. */
export function safetyNotes(r: Pick<Recipe, "steps" | "ingredients" | "leftoverDays">): { note: SafetyNote; limit: boolean }[] {
  const keys = r.ingredients.flatMap((i) => catalogEntry(i.name)?.key ?? []);
  const own = CENTRE.exec(r.steps.join(" ").replaceAll("İ", "i"));
  const degrees = own ? Number(own[1] ?? own[2]) : 0;
  const ids = new Set<SafetyId>(SAFETY_RULES.flatMap(([id, re]) => (keys.some((k) => re.test(k)) ? [id] : [])));
  if (ids.size || r.leftoverDays) ids.add("leftovers");
  return SAFETY_NOTES.filter((n) => ids.has(n.id)).map((note) => ({ note, limit: note.id === "leftovers" ? !(r.leftoverDays && r.leftoverDays < 3) : !note.celsius || degrees < note.celsius }));
}

/** An evening's notes, each once; a limit is left out only when every dish that brings it has its own. */
export function safetyFor(dishes: readonly Pick<Recipe, "steps" | "ingredients" | "leftoverDays">[]): { note: SafetyNote; limit: boolean }[] {
  const by = new Map<SafetyId, { note: SafetyNote; limit: boolean }>();
  for (const d of dishes) for (const x of safetyNotes(d)) by.set(x.note.id, { note: x.note, limit: x.limit || (by.get(x.note.id)?.limit ?? false) });
  return SAFETY_NOTES.flatMap((n) => by.get(n.id) ?? []);
}
