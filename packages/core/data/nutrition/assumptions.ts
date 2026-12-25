/**
 * What is eaten when it isn't what the ingredient list says: frying oil, coatings, marinades, bones.
 * This is the one place for such assumptions; docs/NUTRITION.md explains the rates and their sources.
 */

/** Grams of oil that end up in 100 g of the raw food (with its coating), as a share. */
export const OIL_UPTAKE = {
  /** French fries: 14.7 g fat per 100 g (FDC 170698); raw potato loses about half its weight, so 7 g per 100 g raw. */
  potato: 0.07,
  /** Floured or breaded, then fried: squid goes from 1.4 to 7.5 g fat per 100 g (FDC 174223 → 171982). */
  coated: 0.08,
  /** Wet batter. Estimate between coated food and dough. */
  batter: 0.12,
  /** Fried dough: a doughnut has 22.9 g fat per 100 g (FDC 174992), part of it from the dough itself. */
  dough: 0.15,
  /** Filled yufka or pastry. Estimate. */
  pastry: 0.12,
  /** Aubergine soaks up most. Estimate. */
  aubergine: 0.18,
  /** Whole or halved with the skin on: much less cut surface than slices or cubes. Estimate. */
  wholeAubergine: 0.1,
  /** Other vegetables without a coating. Estimate. */
  vegetable: 0.08,
  /** Poultry with its skin gives off as much fat as it takes up: thigh 16.6 g raw, 15.0 g fried (FDC 172385 → 173624). */
  skin: 0.03,
  /** Uncoated meatballs also give off fat. Estimate. */
  meatball: 0.04,
} as const;
export type Uptake = keyof typeof OIL_UPTAKE;

/** For a recipe that isn't listed below (imported, written by hand, added by the owner): how oil for frying is recognised, and what is taken up. */
export const DEFAULT_FRYING = { bathGrams: 230, notedGrams: 90, uptake: "coated" as Uptake };

export interface Frying {
  /** What goes into the oil: pantry keys, or a weight in grams when the recipe uses an ingredient twice. */
  parts: [string[] | number, Uptake][];
  /** Grams of the same oil that go into the dough or the sauce and are eaten. */
  kept?: number;
}

const f = (uptake: Uptake, ...keys: string[]): Frying => ({ parts: [[keys, uptake]] });

/** Catalog recipes where part of the oil stays in the pan, by recipe id. The largest oil ingredient is meant, or the one whose note says "kızart…". */
export const FRYING: Record<string, Frying> = {
  "buffalo-kanat": f("skin", "chicken-wing"),
  "kizarmis-tavuk": { parts: [[["chicken-thigh"], "skin"], [["flour", "cornflour"], "batter"]] },
  "sogan-halkasi": f("batter", "onion", "flour", "egg", "milk", "breadcrumbs"),
  "fish-and-chips": { parts: [[["cod", "flour", "beer"], "batter"], [["potato"], "potato"]] },
  "steak-frites": f("potato", "potato"),
  "gulab-jamun": f("dough", "ricotta", "flour", "semolina"),
  "malai-kofta": f("coated", "paneer", "potato", "cornflour"),
  samosa: { parts: [[["flour", "potato", "frozen-peas"], "coated"]], kept: 41 },
  pakora: f("batter", "chickpea-flour", "water", "potato", "cauliflower", "onion", "spinach"),
  "sogan-bhaji": f("batter", "onion", "chickpea-flour", "rice-flour", "water"),
  "ayam-goreng": { parts: [[["chicken-drumstick"], "skin"], [["flour", "cornflour"], "batter"]] },
  "tahu-goreng": f("coated", "tofu", "cornflour"),
  "ayam-penyet": f("skin", "chicken-thigh"),
  "perkedel-ve-tavuk": { parts: [[["potato", "egg"], "coated"], [["chicken-thigh"], "skin"]] },
  cannoli: f("dough", "flour", "sugar", "butter", "egg", "marsala"),
  "parmigiana-di-melanzane": f("aubergine", "aubergine"),
  arancini: { parts: [[850, "coated"]] },
  suppl: { parts: [[1100, "coated"]] },
  "fritto-misto-sebze": f("batter", "flour", "mineral-water", "courgette", "aubergine", "cauliflower", "mushroom"),
  "polenta-kizartmasi": f("coated", "cornmeal", "water"),
  "doldurulmus-kabak-cicegi": f("batter", "zucchini-flower", "ricotta", "flour", "egg", "mineral-water"),
  churros: { parts: [[430, "dough"]] },
  "ispanyol-omleti": f("potato", "potato", "onion"),
  "huevos-rotos": f("potato", "potato", "egg"),
  "patatas-bravas": f("potato", "potato"),
  "croquetas-de-pollo": f("coated", "chicken-breast", "milk", "flour", "egg", "breadcrumbs"),
  "croquetas-de-bacalao": f("coated", "cod", "potato", "milk", "flour", "egg", "breadcrumbs"),
  "berenjenas-con-miel": f("aubergine", "long-aubergine", "flour"),
  "calamares-a-la-romana": f("coated", "squid", "flour"),
  "tulumba-tatlisi": { parts: [[530, "dough"]] },
  lokma: { parts: [[550, "dough"]] },
  "kemalpasa-tatlisi": f("dough", "lor-cheese", "flour", "egg"),
  karniyarik: f("wholeAubergine", "long-aubergine"),
  "patates-oturtma": f("potato", "potato"),
  "kadinbudu-kofte": f("coated", "minced-beef", "baldo-rice", "egg", "flour"),
  "patlican-musakka": f("aubergine", "aubergine"),
  "hamsi-tava": f("coated", "anchovy", "cornmeal"),
  "tekirdag-koftesi": f("meatball", "minced-beef", "stale-bread", "egg", "onion"),
  "hasanpasa-koftesi": f("meatball", "minced-beef", "breadcrumbs", "egg", "onion"),
  "yumurtali-kofte": f("coated", "minced-beef", "breadcrumbs", "flour", "egg"),
  "kuru-kofte": f("meatball", "minced-beef", "stale-bread", "egg", "onion"),
  "tavuk-kofte": f("meatball", "minced-chicken", "breadcrumbs", "egg", "onion"),
  "balik-kofte": f("coated", "anchovy", "cornmeal", "egg"),
  "hamsi-kusu": f("coated", "anchovy", "white-cheese", "flour"),
  "alabalik-tava": f("coated", "trout", "cornmeal"),
  "istavrit-tava": f("coated", "horse-mackerel", "cornmeal"),
  "mezgit-tava": f("coated", "whiting", "flour", "egg"),
  "kabak-oturtma": f("vegetable", "courgette"),
  "patates-musakka": f("potato", "potato"),
  "kabak-musakka": f("vegetable", "courgette"),
  "begendili-kofte": f("meatball", "minced-beef", "breadcrumbs", "egg", "onion"),
  "cokertme-kebabi": f("potato", "potato"),
  "tavuk-sinitzel": f("coated", "chicken-breast", "egg", "flour", "breadcrumbs"),
  saksuka: { parts: [[["aubergine"], "aubergine"], [["courgette", "red-pepper"], "vegetable"], [["potato"], "potato"]] },
  "kabak-tarator": f("vegetable", "courgette"),
  "yogurtlu-patlican": f("aubergine", "aubergine"),
  "patates-kizartmasi": f("potato", "potato"),
  "sigara-boregi": f("pastry", "yufka", "white-cheese"),
  pisi: { parts: [[["flour", "milk"], "dough"]] },
  "kabak-mucveri": f("batter", "courgette", "egg", "flour", "white-cheese", "onion"),
  "patates-koftesi": f("coated", "potato", "kasar-cheese", "egg", "flour", "breadcrumbs"),
  "pacanga-boregi": f("pastry", "yufka", "pastirma", "kasar-cheese"),
  "patlicanli-borek": f("aubergine", "aubergine"),
  "cig-borek": { parts: [[["flour", "water", "minced-beef"], "coated"]], kept: 28 },
  "puf-boregi": f("coated", "puff-pastry", "white-cheese"),
  "midye-tava": { parts: [[600, "batter"]] },
  "kalamar-tava": f("coated", "squid", "flour", "semolina"),
  "icli-kofte": f("coated", "fine-bulgur", "water", "minced-beef"),
  "patlican-kizartmasi": { parts: [[["long-aubergine"], "aubergine"], [["long-green-pepper"], "vegetable"]] },
  "kabak-kizartmasi": f("batter", "courgette", "flour", "egg"),
  "biber-kizartmasi": f("vegetable", "long-green-pepper"),
  "karnabahar-kizartmasi": f("batter", "cauliflower", "flour", "egg"),
};

/** Recipes with 100 ml of oil or more where all of it is eaten: cakes, fillings, dressings and olive-oil dishes. A test keeps this list complete. */
export const ALL_OIL_EATEN = [
  "havuclu-kek", "soupe-au-pistou", "pesto-soslu-trofie", "salmorejo", "ajo-blanco", "revani", "islak-kek", "portakalli-kek", "havuclu-tarcinli-kek", "gul-tatlisi",
  "irmikli-portakal-tatlisi", "imam-bayildi", "zeytinyagli-karnabahar", "balik-pilaki", "ozbek-pilavi", "kuru-fasulye-pilaki", "nohut-pilaki", "bakla-yemegi", "pirasa-yemegi",
  "patates-yemegi", "karnabahar-musakka", "patatesli-rulo-borek", "ispanakli-borek",
  "gambas-al-ajillo", // its share is in USE
];

/** An ingredient that is used differently from what its weight says. `share`: part of the listed amount that is eaten; `grams`: what it weighs in this recipe; `parts`: FDC rows and grams that replace it. */
export type Use = { share: number; why: string } | { grams: number; why: string; approx?: true } | { parts: [number, number][]; why: string; approx?: true };

const COATING = "about 40% of the coating stays on the plate (estimate)";
const SYRUP = "part of the syrup stays in the pan (estimate)";
const MARINADE = "marinade that is drained off (estimate)";

const LID = "a lid for one dish; the rest of the packet is not used (estimate)";
/** Eight sheets or more in one dish are the thin kind, about 90 g each (estimate); a thick yufka weighs about 150 g. */
const thin = (sheets: number): Record<string, Use> => ({ yufka: { grams: sheets * 90, why: "thin yufka, about 90 g each (estimate)", approx: true } });

export const USE: Record<string, Record<string, Use>> = {
  "laz-boregi": thin(10),
  "arnavut-boregi": thin(10),
  "perde-pilavi": thin(8),
  "tavuklu-borek": thin(8),
  "kol-boregi": thin(10),
  "kiymali-borek": thin(8),
  "peynirli-borek": thin(8),
  "pirasali-borek": thin(8),
  "kabakli-borek": thin(8),
  "patlicanli-borek": thin(8),
  "tepsi-boregi": thin(10),
  "muska-boregi": thin(6),
  "tavuk-pot-pie": { "puff-pastry": { grams: 250, why: LID } },
  "dana-ve-mantarli-turta": { "puff-pastry": { grams: 250, why: LID } },
  "tarte-tatin": { "puff-pastry": { grams: 250, why: LID } },
  "sogan-halkasi": { breadcrumbs: { share: 0.6, why: COATING } },
  arancini: { breadcrumbs: { share: 0.6, why: COATING }, flour: { share: 0.6, why: COATING } },
  suppl: { breadcrumbs: { share: 0.6, why: COATING }, flour: { share: 0.6, why: COATING } },
  "croquetas-de-pollo": { breadcrumbs: { share: 0.6, why: COATING } },
  "croquetas-de-bacalao": { breadcrumbs: { share: 0.6, why: COATING } },
  "tavuk-sinitzel": { breadcrumbs: { share: 0.6, why: COATING } },
  "polenta-kizartmasi": { breadcrumbs: { share: 0.6, why: COATING }, flour: { share: 0.6, why: COATING } },
  "calamares-a-la-romana": { flour: { share: 0.6, why: COATING } },
  "kizarmis-tavuk": { flour: { share: 0.6, why: COATING }, buttermilk: { share: 0.3, why: MARINADE } },
  "ayam-goreng": { flour: { share: 0.6, why: COATING }, cornflour: { share: 0.6, why: COATING }, yoghurt: { share: 0.5, why: MARINADE } },
  "alabalik-tava": { cornmeal: { share: 0.6, why: COATING } },
  "istavrit-tava": { cornmeal: { share: 0.6, why: COATING } },
  "hamsi-tava": { cornmeal: { share: 0.6, why: COATING } },
  "mezgit-tava": { flour: { share: 0.6, why: COATING } },
  "gulab-jamun": { sugar: { share: 0.6, why: SYRUP } },
  lokma: { sugar: { share: 0.6, why: SYRUP } },
  "tulumba-tatlisi": { sugar: { share: 0.7, why: SYRUP } },
  "arnavut-cigeri": { milk: { share: 0, why: "the liver soaks in it and the milk is poured away" } },
  "dana-ciger-tava": { milk: { share: 0, why: "the liver soaks in it and the milk is poured away" } },
  "kuzu-ciger-tava": { milk: { share: 0, why: "the liver soaks in it and the milk is poured away" } },
  "boquerones-en-vinagre": { vinegar: { share: 0.1, why: "the fish is taken out of the vinegar" } },
  "tarte-au-citron": { "dried-white-bean": { share: 0, why: "weight for blind baking, not eaten" } },
  "gambas-al-ajillo": { "olive-oil": { share: 0.6, why: "part of the oil stays in the pan (estimate)" } },
  "eggs-benedict": { egg: { parts: [[748967, 200], [172184, 34]], why: "4 whole eggs and 2 yolks" } },
  "torta-della-nonna": { egg: { parts: [[748967, 50], [172184, 51]], why: "1 whole egg and 3 yolks" } },
  galette: { flour: { parts: [[170687, 250]], why: "buckwheat flour" } },
  "dolgulu-hindi": { "turkey-breast": { parts: [[171081, 2840]], why: "a whole turkey of about 4 kg, 29% bone" } },
  "sop-buntut": { "beef-shank": { parts: [[168664, 500]], why: "oxtail, about half bone; no oxtail row, so beef with the same fat", approx: true } },
  "bobrek-sote": { "lamb-liver": { parts: [[174354, 485]], why: "lamb kidney" } },
  "kemik-suyu-corbasi": { "beef-bone": { parts: [[172883, 2000]], why: "only the stock is eaten: home-made beef stock", approx: true } },
  "mumbar-dolmasi": { tripe: { parts: [[170599, 500]], why: "lamb intestine; no row, so tripe", approx: true } },
  "kuru-dolma": { "dried-aubergine": { parts: [[169228, 900]], why: "weighed after soaking; the raw aubergine it was made from", approx: true } },
  "kuru-bamya-corbasi": { "dried-okra": { parts: [[169260, 400]], why: "weighed after soaking; the raw okra it was made from", approx: true } },
  "steak-au-poivre": { "beef-steak": { parts: [[174762, 600]], why: "2 steaks of about 300 g" } },
  "soto-ayam": { "whole-chicken": { parts: [[171447, 816]], why: "about 1.2 kg, 32% bone" } },
  "kesme-makarnali-tavuk-corbasi": { "whole-chicken": { parts: [[171447, 680]], why: "about 1 kg, 32% bone" } },
  "ikan-bakar": { "sea-bream": { parts: [[175141, 500]], why: "4 fish of 250 g, half of it eaten", approx: true } },
  "zeytinyagli-brokoli": { broccoli: { parts: [[321900, 560]], why: "about 700 g with the stalk" } },
  "kiymali-lahana": { "white-cabbage": { parts: [[169975, 800]], why: "about 1 kg" } },
  "bulgurlu-lahana-sarmasi": { "white-cabbage": { parts: [[169975, 800]], why: "a small one, about 1 kg" } },
  "etli-lahana-yemegi": { "white-cabbage": { parts: [[169975, 800]], why: "a small one, about 1 kg" } },
  "midye-tava": { mussel: { parts: [[174216, 500]], why: "already out of the shell" } },
  jambalaya: { shrimp: { parts: [[174210, 250]], why: "already peeled" } },
  "fish-pie": { shrimp: { parts: [[174210, 150]], why: "already peeled" } },
};

/** Rows only this file uses, for the extract script. */
export const ASSUMED_ROWS = [172184, ...Object.values(USE).flatMap((u) => Object.values(u)).flatMap((u) => ("parts" in u ? u.parts.map((p) => p[0]) : []))];
