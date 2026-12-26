// One entry per guidance file, fetched on demand. Written by scripts/guidance-batch.ts.
import type { GuidanceFile } from "../../src/domain/guidance";

/** How many files a cuisine/category is split into; which one a recipe is in follows from its id (recipes/guidance.ts). */
export const GUIDANCE_PARTS: Record<string, number> = {
  "american/dessert": 1,
  "american/main": 2,
  "american/salad": 1,
  "american/side": 1,
  "american/soup": 1,
  "british/dessert": 1,
  "british/main": 1,
  "british/side": 1,
  "french/dessert": 1,
  "indian/main": 2,
  "indonesian/main": 2,
  "italian/dessert": 1,
  "italian/main": 3,
  "turkish/dessert": 4,
  "turkish/main": 16,
  "turkish/salad": 5,
  "turkish/side": 3,
  "turkish/soup": 9,
};

type Load = () => Promise<{ default: GuidanceFile }>;
export const GUIDANCE_FILES: Record<string, { tr: Load; en: Load }> = {
  "american/dessert-1": { tr: () => import("./american/dessert-1.tr.json"), en: () => import("./american/dessert-1.en.json") },
  "american/main-1": { tr: () => import("./american/main-1.tr.json"), en: () => import("./american/main-1.en.json") },
  "american/main-2": { tr: () => import("./american/main-2.tr.json"), en: () => import("./american/main-2.en.json") },
  "american/salad-1": { tr: () => import("./american/salad-1.tr.json"), en: () => import("./american/salad-1.en.json") },
  "american/side-1": { tr: () => import("./american/side-1.tr.json"), en: () => import("./american/side-1.en.json") },
  "american/soup-1": { tr: () => import("./american/soup-1.tr.json"), en: () => import("./american/soup-1.en.json") },
  "british/dessert-1": { tr: () => import("./british/dessert-1.tr.json"), en: () => import("./british/dessert-1.en.json") },
  "british/main-1": { tr: () => import("./british/main-1.tr.json"), en: () => import("./british/main-1.en.json") },
  "british/side-1": { tr: () => import("./british/side-1.tr.json"), en: () => import("./british/side-1.en.json") },
  "french/dessert-1": { tr: () => import("./french/dessert-1.tr.json"), en: () => import("./french/dessert-1.en.json") },
  "indian/main-1": { tr: () => import("./indian/main-1.tr.json"), en: () => import("./indian/main-1.en.json") },
  "indonesian/main-2": { tr: () => import("./indonesian/main-2.tr.json"), en: () => import("./indonesian/main-2.en.json") },
  "italian/dessert-1": { tr: () => import("./italian/dessert-1.tr.json"), en: () => import("./italian/dessert-1.en.json") },
  "italian/main-2": { tr: () => import("./italian/main-2.tr.json"), en: () => import("./italian/main-2.en.json") },
  "turkish/dessert-3": { tr: () => import("./turkish/dessert-3.tr.json"), en: () => import("./turkish/dessert-3.en.json") },
  "turkish/dessert-4": { tr: () => import("./turkish/dessert-4.tr.json"), en: () => import("./turkish/dessert-4.en.json") },
  "turkish/main-2": { tr: () => import("./turkish/main-2.tr.json"), en: () => import("./turkish/main-2.en.json") },
  "turkish/main-4": { tr: () => import("./turkish/main-4.tr.json"), en: () => import("./turkish/main-4.en.json") },
  "turkish/main-6": { tr: () => import("./turkish/main-6.tr.json"), en: () => import("./turkish/main-6.en.json") },
  "turkish/main-8": { tr: () => import("./turkish/main-8.tr.json"), en: () => import("./turkish/main-8.en.json") },
  "turkish/main-12": { tr: () => import("./turkish/main-12.tr.json"), en: () => import("./turkish/main-12.en.json") },
  "turkish/main-16": { tr: () => import("./turkish/main-16.tr.json"), en: () => import("./turkish/main-16.en.json") },
  "turkish/salad-1": { tr: () => import("./turkish/salad-1.tr.json"), en: () => import("./turkish/salad-1.en.json") },
  "turkish/side-1": { tr: () => import("./turkish/side-1.tr.json"), en: () => import("./turkish/side-1.en.json") },
  "turkish/soup-4": { tr: () => import("./turkish/soup-4.tr.json"), en: () => import("./turkish/soup-4.en.json") },
  "turkish/soup-5": { tr: () => import("./turkish/soup-5.tr.json"), en: () => import("./turkish/soup-5.en.json") },
};
