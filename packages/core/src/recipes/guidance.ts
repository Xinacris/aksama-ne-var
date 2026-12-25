import { GUIDANCE_FILES, GUIDANCE_PARTS } from "../../data/guidance/index";
import type { Recipe } from "../data/models";
import { fingerprint, usableGuidance, type GuidanceFile, type GuidanceText } from "../domain/guidance";
import type { Locale } from "../i18n";

/**
 * The catalog's guidance: one small file per about 20 recipes and language, fetched when a dish is cooked
 * (on the web its own download, on the phone part of the app, so it works offline).
 */

/** Which file a recipe's guidance is in: from its cuisine, category and id alone, so no index of 1,000 ids is needed. */
export function guidanceFile(r: Pick<Recipe, "catalogId" | "cuisine" | "category">): string | null {
  if (!r.catalogId || !r.cuisine || !r.category) return null;
  const cell = `${r.cuisine}/${r.category}`;
  const parts = GUIDANCE_PARTS[cell];
  return parts ? `${cell}-${(parseInt(fingerprint(r.catalogId).slice(0, 8), 16) % parts) + 1}` : null;
}

const files = new Map<string, Promise<GuidanceFile>>();

/** `raw`: the untranslated recipe. Null when there is none, it was written for an older text, or it can't be fetched. */
export async function loadGuidance(raw: Recipe, locale: Locale): Promise<GuidanceText | null> {
  if (raw.guidance) return usableGuidance(raw, { hash: raw.guidance.hash, ...raw.guidance[locale] });
  const file = raw.householdId === null ? guidanceFile(raw) : null;
  const load = file ? GUIDANCE_FILES[file]?.[locale] : undefined;
  if (!file || !load) return null;
  const key = `${file}.${locale}`;
  try {
    let job = files.get(key);
    if (!job) files.set(key, (job = load().then((m) => m.default)));
    return usableGuidance(raw, (await job)[raw.catalogId!]);
  } catch {
    files.delete(key); // offline: asked again next time
    return null;
  }
}
