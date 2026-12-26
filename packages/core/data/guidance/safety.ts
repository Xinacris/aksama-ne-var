/**
 * Food-safety notes, attached by ingredient and never written by an AI. Temperatures are the safe minimums
 * of the US Department of Agriculture (FSIS, "Safe Minimum Internal Temperature Chart"); storage times are its
 * advice on leftovers; kidney beans follow the FDA (soak at least 5 hours, boil at least 10 minutes in fresh water).
 * `limit` is left out when the recipe itself is at least as strict (domain/safety.ts).
 */
export type SafetyId = "poultry" | "mince" | "offal" | "cut" | "fish" | "shellfish" | "egg" | "beans" | "rice" | "leftovers";

export interface SafetyNote {
  id: SafetyId;
  tr: { text: string; limit?: string };
  en: { text: string; limit?: string };
  /** Safe centre temperature in °C. */
  celsius?: number;
}

export const SAFETY_SOURCE = { name: "USDA FSIS", url: "https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/safe-temperature-chart" } as const;

export const SAFETY_NOTES: SafetyNote[] = [
  {
    id: "poultry",
    celsius: 74,
    tr: { text: "Çiğ tavuğu ve hindiyi yıkama; su sıçrar, mikrop yayılır. Değdiği bıçağı, tahtayı ve ellerini sabunla yıka.", limit: "En kalın yerinin içi 74°C olmalı; termometren yoksa kes bak: pembe kalmamalı, suyu berrak akmalı." },
    en: { text: "Don't wash raw poultry: splashes spread germs. Wash the knife, the board and your hands with soap afterwards.", limit: "The thickest part should reach 74°C inside. Without a thermometer, cut into it: no pink, and the juices run clear." },
  },
  {
    id: "mince",
    celsius: 71,
    tr: { text: "Çiğ kıymaya dokunduktan sonra ellerini ve değdiği her şeyi sabunla yıka. Tadına çiğken bakma.", limit: "Kıymanın içi 71°C olmalı; termometren yoksa birini böl: içinde pembelik kalmamalı." },
    en: { text: "After touching raw mince, wash your hands and everything it touched with soap. Don't taste it raw.", limit: "Mince should reach 71°C inside. Without a thermometer, break one open: no pink left." },
  },
  {
    id: "offal",
    celsius: 71,
    tr: { text: "Çiğ ciğere ve sakatata dokunduktan sonra ellerini, bıçağı ve tahtayı sabunla yıka.", limit: "İçi 71°C olmalı; termometren yoksa kes bak: ortası pembe kalmamalı." },
    en: { text: "After touching raw liver or offal, wash your hands, the knife and the board with soap.", limit: "It should reach 71°C inside. Without a thermometer, cut into it: no pink in the middle." },
  },
  {
    id: "cut",
    celsius: 63,
    tr: { text: "Çiğ etin değdiği tahtada salata doğrama; önce sabunla yıka.", limit: "Parça etin en kalın yeri en az 63°C olmalı, sonra 3 dakika dinlenmeli." },
    en: { text: "Don't chop salad on a board that raw meat touched; wash it with soap first.", limit: "The thickest part of a whole piece should reach at least 63°C and then rest for 3 minutes." },
  },
  {
    id: "fish",
    celsius: 63,
    tr: { text: "Balığı pişirene kadar buzdolabında tut.", limit: "İçi 63°C olmalı; termometren yoksa çatalla bak: eti mat olmalı ve kolayca pul pul ayrılmalı." },
    en: { text: "Keep fish in the fridge until you cook it.", limit: "It should reach 63°C inside. Without a thermometer, use a fork: the flesh is opaque and flakes easily." },
  },
  {
    id: "shellfish",
    tr: { text: "Kabuklu deniz ürünlerini pişirene kadar buzdolabında tut. Karides pembe ve mat olmalı. Midyenin kabuğu pişmeden önce kapalı, piştikten sonra açık olmalı; öyle olmayanı at." },
    en: { text: "Keep shellfish in the fridge until you cook it. Prawns should be pink and opaque. Mussel and clam shells should be closed before cooking and open afterwards; throw away the ones that aren't." },
  },
  {
    id: "egg",
    tr: { text: "Yumurta, akı da sarısı da katılaşınca güvenlidir. Hamileler, küçük çocuklar, yaşlılar ve bağışıklığı zayıf olanlar az pişmiş ya da çiğ yumurta yememeli." },
    en: { text: "Eggs are safe once both the white and the yolk are firm. Pregnant women, small children, older people and anyone with a weak immune system should not eat them raw or runny." },
  },
  {
    id: "beans",
    tr: { text: "Kuru fasulye ve barbunyayı en az 5 saat ıslat, suyunu dök, yeni suda en az 10 dakika fokur fokur kaynat; sonra kısık ateşte pişir. Çiğ ya da az pişmiş fasulye mideni bozar." },
    en: { text: "Soak dried beans for at least 5 hours, throw that water away and boil them hard in fresh water for at least 10 minutes before you turn the heat down. Undercooked beans make you ill." },
  },
  {
    id: "rice",
    tr: { text: "Kalan pilavı tencerede bekletme: yayvan bir kaba koyup 2 saat içinde buzdolabına kaldır. Bir kez ve iyice ısıt." },
    en: { text: "Don't leave cooked rice in the pan: spread it in a shallow container and put it in the fridge within 2 hours. Reheat it once, until steaming hot." },
  },
  {
    id: "leftovers",
    tr: { text: "Artanı 2 saat içinde buzdolabına koy. Isıtırken her yerinden buhar çıksın (74°C).", limit: "3-4 gün içinde ye." },
    en: { text: "Put leftovers in the fridge within 2 hours. Reheat until steaming all through (74°C).", limit: "Eat them within 3-4 days." },
  },
];

/** Pantry keys → the notes they bring. */
export const SAFETY_RULES: [SafetyId, RegExp][] = [
  ["poultry", /^(chicken-(breast|thigh|drumstick|wing|leg|liver|gizzard)|whole-chicken|turkey-|duck-|quail$|minced-(chicken|turkey))/],
  ["mince", /^minced-(beef|lamb)$/],
  ["offal", /^((beef|lamb)-liver|beef-tongue|tripe|lamb-(head|trotters))$/],
  ["cut", /^(diced-(beef|lamb)|veal-|beef-(steak|entrecote|brisket|shank|stew-meat|cheek)|lamb-(shank|chop|shoulder|leg|ribs|neck))/],
  ["fish", /^(anchovy|sea-bass|sea-bream|salmon|trout|mackerel|bonito|bluefish|whiting|red-mullet|horse-mackerel|sardine|turbot|cod|white-fish-fillet)$/],
  ["shellfish", /^(shrimp|mussel|clam|squid|octopus)$/],
  ["egg", /^(quail-)?egg$/],
  ["beans", /^dried-(white|kidney|borlotti)-bean$/],
  ["rice", /-rice$/],
];
