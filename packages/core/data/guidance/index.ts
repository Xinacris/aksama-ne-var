// One entry per guidance file, fetched on demand. Written by scripts/guidance-batch.ts.
import type { GuidanceFile } from "../../src/domain/guidance";

/** How many files a cuisine/category is split into; which one a recipe is in follows from its id (recipes/guidance.ts). */
export const GUIDANCE_PARTS: Record<string, number> = {
  "turkish/dessert": 4,
  "turkish/main": 16,
  "turkish/salad": 5,
  "turkish/side": 3,
  "turkish/soup": 9,
};

type Load = () => Promise<{ default: GuidanceFile }>;
export const GUIDANCE_FILES: Record<string, { tr: Load; en: Load }> = {
  "turkish/dessert-3": { tr: () => import("./turkish/dessert-3.tr.json"), en: () => import("./turkish/dessert-3.en.json") },
  "turkish/main-2": { tr: () => import("./turkish/main-2.tr.json"), en: () => import("./turkish/main-2.en.json") },
  "turkish/main-6": { tr: () => import("./turkish/main-6.tr.json"), en: () => import("./turkish/main-6.en.json") },
  "turkish/main-8": { tr: () => import("./turkish/main-8.tr.json"), en: () => import("./turkish/main-8.en.json") },
  "turkish/main-12": { tr: () => import("./turkish/main-12.tr.json"), en: () => import("./turkish/main-12.en.json") },
  "turkish/main-16": { tr: () => import("./turkish/main-16.tr.json"), en: () => import("./turkish/main-16.en.json") },
  "turkish/salad-1": { tr: () => import("./turkish/salad-1.tr.json"), en: () => import("./turkish/salad-1.en.json") },
  "turkish/side-1": { tr: () => import("./turkish/side-1.tr.json"), en: () => import("./turkish/side-1.en.json") },
  "turkish/soup-4": { tr: () => import("./turkish/soup-4.tr.json"), en: () => import("./turkish/soup-4.en.json") },
  "turkish/soup-5": { tr: () => import("./turkish/soup-5.tr.json"), en: () => import("./turkish/soup-5.en.json") },
};
