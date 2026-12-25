// One entry per guidance file, fetched on demand. Written by scripts/guidance-batch.ts.
import type { GuidanceFile } from "../../src/domain/guidance";

/** How many files a cuisine/category is split into; which one a recipe is in follows from its id (recipes/guidance.ts). */
export const GUIDANCE_PARTS: Record<string, number> = {
  "turkish/main": 16,
  "turkish/soup": 9,
};

type Load = () => Promise<{ default: GuidanceFile }>;
export const GUIDANCE_FILES: Record<string, { tr: Load; en: Load }> = {
  "turkish/main-12": { tr: () => import("./turkish/main-12.tr.json"), en: () => import("./turkish/main-12.en.json") },
  "turkish/main-16": { tr: () => import("./turkish/main-16.tr.json"), en: () => import("./turkish/main-16.en.json") },
  "turkish/soup-5": { tr: () => import("./turkish/soup-5.tr.json"), en: () => import("./turkish/soup-5.en.json") },
};
