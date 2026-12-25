import type { CatalogEntry } from "./ingredients";

/**
 * How an ingredient's amount follows the number of people when the recipe itself says nothing
 * (domain/scaling resolves: recipe label → this default → `whole` for countable units → `linear`).
 *
 * - `linear`    amount × ratio
 * - `seasoning` like linear when cooking less; grows slower (ratio^0.85) when cooking more
 * - `pan`       oil for frying or greasing: ratio^0.5
 * - `whole`     × ratio, counted in pieces
 * - `fixed`     never changes
 */
export const SCALE_TYPES = ["linear", "seasoning", "pan", "whole", "fixed"] as const;
export type ScaleType = (typeof SCALE_TYPES)[number];

/** Strong flavours outside the spice aisle: doubling the dish doesn't take twice as much. */
const SEASONING = new Set([
  "dried-mint",
  "hot-pepper",
  "red-chilli",
  "hot-sauce",
  "sambal",
  "worcestershire",
  "fish-sauce",
  "shrimp-paste",
  "curry-paste",
  "stock-cube-chicken",
  "stock-cube-beef",
  "stock-cube-vegetable",
  "vanilla",
  "vanilla-extract",
  "mastic",
  "rose-water",
  "fresh-rosemary",
  "fresh-sage",
  "fresh-thyme",
  "curry-leaves",
]);

/** One leaf or stick flavours the pot whatever its size. */
const FIXED = new Set(["bay-leaf", "star-anise", "kaffir-lime-leaf"]);

/** Neutral oils are there for the pan far more often than for the dish. Olive oil and butter are usually part of the dish. */
const PAN = new Set(["vegetable-oil", "sunflower-oil"]);

/** A default for this ingredient, or null when its unit should decide. */
export function defaultScaleType(entry: Pick<CatalogEntry, "key" | "aisle"> | undefined): ScaleType | null {
  if (!entry) return null;
  if (FIXED.has(entry.key)) return "fixed";
  if (PAN.has(entry.key)) return "pan";
  if (entry.aisle === "Baharat" || SEASONING.has(entry.key)) return "seasoning";
  return null;
}

/** Pieces nobody halves, even though they are vegetables, fruit or bread. */
const NOT_HALVED = new Set([
  "garlic",
  "red-chilli",
  "hot-pepper",
  "shallot",
  "pearl-onion",
  "artichoke",
  "zucchini-flower",
  "cherry-tomato",
  "burger-bun",
  "hot-dog-bun",
  "tart-shell",
  "rice-paper",
  "wonton-wrapper",
  "spring-onion",
  "chestnut",
  "strawberry",
]);
const HALVED_ANYWAY = new Set(["stock-cube-chicken", "stock-cube-beef", "stock-cube-vegetable", "stale-bread"]);

/** Would a cook really use half of one? Onions, lemons, a flatbread: yes. Eggs, tins, packets, fish: no. */
export function isHalvable(entry: Pick<CatalogEntry, "key" | "aisle"> | undefined): boolean {
  if (!entry) return false;
  if (HALVED_ANYWAY.has(entry.key)) return true;
  if (NOT_HALVED.has(entry.key)) return false;
  return entry.aisle === "Sebze" || entry.aisle === "Meyve" || entry.aisle === "Fırın ve hamur";
}

const DELICATE = /^(chicken|turkey|duck|quail|whole-chicken|minced|egg|sea-bass|sea-bream|salmon|trout|mackerel|bonito|bluefish|whiting|red-mullet|horse-mackerel|sardine|turbot|cod|white-fish|tuna|shrimp|squid|octopus|mussel|clam|anchovy|beef-sausage)(?!.*(stock|noodle))/;

/** Poultry, minced meat, fish and egg: a cooking time is never shortened without a doneness cue. */
export function needsDonenessCare(entry: Pick<CatalogEntry, "key"> | undefined): boolean {
  return !!entry && DELICATE.test(entry.key);
}
