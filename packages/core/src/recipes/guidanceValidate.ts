import { INGREDIENT_CATALOG } from "../data/seed/ingredients";
import { findDurations } from "../domain/durations";
import { guidanceHash, guidanceSchema, renderGuidance, WHOLE_AMOUNT, type Guidance, type GuidanceText } from "../domain/guidance";
import { mentionsAmount, placeholders, templateRest, type RecipeScaling } from "../domain/scaling";
import { ingredientLabel } from "../domain/recipeText";
import { setLocale, getLocale, type Locale } from "../i18n";
import { catalogToRecipe } from "./load";
import { CHECK_SERVINGS } from "./scalingValidate";
import type { CatalogRecipe } from "./schema";

/**
 * Everything guidance must satisfy before it reaches a cook: for the catalog's files (scripts/guidance-batch.ts,
 * a unit test) and for guidance written by hand in the admin panel. It can't judge whether a sentence is good;
 * it stops what must never happen: other amounts, times, temperatures or ingredients than the recipe's.
 */

export const LIMITS = { equipment: [1, 10, 110], prep: [0, 14, 260], how: [1, 4, 240], cue: 200, rescue: 260 } as const;
const LANGS = ["tr", "en"] as const;

/** Kitchen jargon the glossary doesn't explain: to be said in plain words. */
const JARGON: Record<Locale, RegExp> = {
  tr: /(?<!\p{L})(?:nappe|şifonad|brunoise|brünuaz|mirepoix|mirpua|konfi|deglase|glase|flambe|emülsi|blanşe|konkase|bukle garni|bouquet garni|papiyot|temperle|sousvide|sous vide|roux|bloom|passata|ketıl|ketil)\p{L}*/iu,
  en: /(?<!\p{L})(?:nappe|chiffonade|brunoise|mirepoix|confit|flamb[eé]|emulsi|concass[eé]|bouquet garni|papillote|spatchcock|macerate|sous vide|bloom|lardons?|cartouche|bard|baste|truss|dredge)\p{L}*/iu,
};

/** "Sen" only: the polite plural of the verbs kitchens use. The last three are also other words, so only at the end of a clause. */
const FORMAL = /(?<!\p{L})(?:(?!öğle|sabah|akşam|gece)\p{L}{2,}(?:leyin|layın|tırın|tirin|turun|türün|dırın|dirin|durun|dürün|natın)|(?:el|parmağ|tava|tencere|fırın|ocağ|tepsi|zevk|damak zevk|kendi)[ıiuü]n[ıiuü]z\p{L}*|ekleyin|pişirin|karıştırın|eritin|doğrayın|bekletin|bırakın|kapatın|açın|dökün|sürün|serpin|yoğurun|çırpın|süzün|yıkayın|soyun|haşlayın|kavurun|kızartın|çevirin|yerleştirin|dizin|ısıtın|çıkarın|servis edin|yapın|kullanın|ayarlayın|dilimleyin|rendeleyin|dinlendirin|(?:koyun|alın|kesin)(?=\s*(?:[.,;:]|$)))(?!\p{L})/iu;

/** An onion that nobody peels: beginners do exactly what the text says. */
const PEEL: [RegExp, RegExp][] = [
  [/^(?:kuru |kırmızı |beyaz |arpacık )?soğan(?!\p{L})(?! tozu| halka)/iu, /soğan/iu],
  [/^sarımsak(?!\p{L})(?! tozu| granül)/iu, /sarımsa/iu],
];

const PEELED = /(?<!\p{L})(?:soy|soyup|soyul\p{L}*|soyma\p{L}*|soyar\p{L}*|soyduğ\p{L}*|soyun|kabuğu\p{L}*|kabuklar\p{L}*|kabuklu)(?!\p{L})/iu;

/** Endings a first draft gets wrong: "suda bekle" (the cook waits in the water) and "Roka yıka" (no object ending). */
const ENDINGS: [RegExp, string][] = [
  [/(?:suda|sütte|tezg[âa]hta|buzdolabında|sıcaklığında|kasede|tepside|hazır)\s+bekle(?!\p{L})/iu, 'food is left: "beklet"'],
  [/(?:^|[.;:]\s+)(?!(?:İyice|Güzelce|Sonra|Önce|İnce|Elinle|Hemen|Tekrar|Hafifçe|Suda|Birlikte|Kabaca|Nazikçe)\s)\p{Lu}\p{L}*[^ıiuü\s]\s+(?:yıka|soy|rendele|kıy)(?!\p{L})/u, 'the object needs its ending ("Rokayı yıka")'],
];

const words = (s: string, l: Locale) => lower(s, l).match(/\p{L}{3,}/gu) ?? [];
/** True when `how` says nothing the headline doesn't. Very short steps have nothing to add. */
function onlyRepeats(step: string, how: string[], l: Locale): boolean {
  const own = new Set(words(step, l).map((w) => w.slice(0, 5)));
  const said = words(how.map(rest).join(" "), l);
  return own.size > 5 && said.length > 0 && said.filter((w) => !own.has(w.slice(0, 5))).length < 3;
}

const lower = (s: string, l: Locale) => s.toLocaleLowerCase(l);
const all = (g: GuidanceText) => [...g.equipment, ...g.prep, ...g.steps.flatMap((s) => [...s.how, ...(s.cue ? [s.cue] : []), ...(s.rescue ? [s.rescue] : [])])];
const marks = (s: string) => [...[...s.matchAll(WHOLE_AMOUNT)].map((m) => m[1]), ...placeholders(s).map((p) => `${p.ingredient}|${p.amount}`)].sort().join(",");
const rest = (s: string) => templateRest(s.replace(WHOLE_AMOUNT, " … "));

// ── ingredients that aren't in the recipe ──

/** Words that name a tool, a colour or something every kitchen has, not a shopping item. */
const NOT_FOOD: Record<Locale, RegExp> = {
  tr: /yağlı k[aâ]ğıt\p{L}*|(?:tuz|un|çorba|yemek|tatlı|çay|su|salata|kahve|ekmek|peynir|pasta|pizza|kek|yumurta|sebze|et|makarna|limon|pilav|sos|şeker|süt|krep|börek|köfte)\s+(?:kaşığı|kaşıkları|bardağı|bıçağı|süzgeci|kasesi|tabağı|tenceresi|tavası|kalıbı|tahtası|teli|fırçası|sıkacağı|rendesi|soyacağı|merdanesi|taşı|kepçesi|çırpıcısı|kızartma makinesi|termometresi|makası)\p{L}*|(?:kahve|limon|bal|fındık|ceviz|nohut|mercimek|pirinç|badem|bezelye|zeytin|yumurta|portakal|elma|kiraz|şeftali|krem|süt|mısır)\p{L}*\s+(?:rengi|renginde|büyüklüğ|boyu|iriliğ|kadar|taneleri? (?:kadar|gibi)|gibi)\p{L}*|(?:bal|krema|yoğurt|boza|sos|kek|macun)\p{L}*\s+(?:kıvam|gibi|kadar)\p{L}*|yağ(?:ı|da|ını|la|lı|sız|ın)?|su(?:yu|yun|ya|da|dan|yla|lu|yunu)?|tuz(?:u|lu|unu|la)?/giu,
  en: /baking (?:paper|sheet|tray|tin|dish|parchment)s?|(?:salad|bread|butter|egg|cheese|cake|coffee|tea|lemon|garlic|potato|pasta|pizza|soup|rice|vegetable|fish|meat|sauce|pastry|honey|milk|pie)\s+(?:bowl|knife|pan|pot|tin|board|spoon|squeezer|press|peeler|masher|cooker|brush|slice|thermometer|mug|cup|plate|dish|stone|cutter|slicer|dipper|whisk|juicer)s?|(?:honey|coffee|walnut|hazelnut|chickpea|lentil|pea|almond|olive|egg|cherry|plum|orange|rice|bean|apple|peach|corn|cream|butter|milk)s?[- ](?:colou?r|colou?red|sized?|like|shaped)|(?:size|colou?r|thickness|consistency|texture|shape) of (?:an? |the |light |dark |thick |single |double |pouring |runny )*\p{L}+|like (?:an? |thick |runny |wet |light |dark |single |double |pouring )*\p{L}+|water|oil(?:ed)?|salt(?:ed)?|fat|greas\p{L}*/giu,
};

interface Name {
  key: string;
  re: RegExp;
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Turkish endings change the last letter (ekmek → ekmeği); short names must stand alone or take a common ending. */
function nameRe(name: string, l: Locale): RegExp {
  const words = lower(name.replace(/\(.*?\)/g, "").trim(), l).split(/\s+/);
  const last = words.pop()!;
  const head = words.map((w) => `${esc(w)}\\s+`).join("");
  // A Turkish ending may soften the last consonant: kabak → kabağı, ekmek → ekmeği.
  const soft: Record<string, string> = { k: "[kğg]", ç: "[çc]", p: "[pb]", t: "[td]" };
  const stem = `${esc(last.slice(0, -1))}${soft[last.at(-1)!] ?? esc(last.at(-1)!)}`;
  const short = "(?:(?:[ıiuü]|y[ıiuü]|s[ıiuü]|n[ıiuü]n?|l[ae]r\\p{L}*|[ae]|y[ae]|d[ae]n?|t[ae]n?|y?l[ae]|[ıiuü]n)(?:n[ıiuüaed]\\p{L}{0,2})?)?";
  const tail = l === "en" ? `${esc(last.replace(/s$/, ""))}(?:s|es)?(?!\\p{L})` : `${stem}${last.length >= 5 ? "\\p{L}{0,7}" : short}(?!\\p{L})`;
  return new RegExp(`(?<!\\p{L})${head}${tail}`, "u");
}
const NAMES: Record<Locale, Name[]> = { tr: [], en: [] };
/** Generic or ambiguous words that are also catalog names. */
const SKIP = new Set(["water", "salt", "ice", "vegetable-oil", "olive-oil", "sunflower-oil", "sprinkles"]);
function namesOf(l: Locale): Name[] {
  if (!NAMES[l].length)
    NAMES[l] = INGREDIENT_CATALOG.filter((c) => !SKIP.has(c.key)).flatMap((c) => {
      const n = ingredientLabel(c.name, l);
      return n && n.length > 1 ? [{ key: c.key, re: nameRe(n, l) }] : [];
    });
  return NAMES[l];
}

/** Everyday words for whole families, which no catalog name is on its own ("tavuk", "cheese"). */
const FAMILIES: Record<Locale, string[]> = {
  tr: "tavuk hindi balık kıyma peynir krema ceviz fındık fıstık badem biber fasulye pirinç makarna salça sirke maydanoz".split(" "),
  en: "chicken turkey fish beef lamb mince cheese cream walnut hazelnut pistachio almond nut pepper bean rice pasta vinegar bacon ham pork wine".split(" "),
};
const PASTA = /penne|spag|lingui|fettu|taglia|rigat|farfal|fusil|orecch|bucat|trofie|lasag|gnocc|tortell|ravio|pappard|maca|eriste|erişte|noodle|orzo|şehriye/iu;
const FAMILY: Record<Locale, RegExp[]> = { tr: FAMILIES.tr.map((n) => nameRe(n, "tr")), en: FAMILIES.en.map((n) => nameRe(n, "en")) };

/** Everything the recipe itself says in this language: a word that stands there may stand in the guidance. */
function ownWords(c: CatalogRecipe, l: Locale): string {
  return lower(
    [c.title[l], c.description?.[l], ...c.ingredients.flatMap((i) => [i.name[l], i.note?.[l], i.substitute?.name[l], i.substitute?.note[l]]), ...c.steps.map((s) => s.text[l]), ...(c.prepAhead ?? []).map((p) => p.text[l])].filter(Boolean).join(" · "),
    l,
  );
}

/** Catalog ingredients named in `text` that neither the recipe's list nor its own words have. */
export function foreignIngredients(text: string, c: CatalogRecipe, l: Locale): string[] {
  const own = ownWords(c, l);
  const keys = new Set(c.ingredients.flatMap((i) => [i.pantryKey, i.substitute?.pantryKey ?? ""]));
  let low = lower(rest(text), l).replace(NOT_FOOD[l], " · ");
  const out: string[] = [];
  // The recipe's own names go first, so "kuru soğan" isn't also found as another onion.
  for (const n of namesOf(l)) if (keys.has(n.key)) low = low.replace(new RegExp(n.re.source, "gu"), " · ");
  for (const n of namesOf(l)) {
    const m = keys.has(n.key) ? null : n.re.exec(low);
    if (!m) continue;
    // Known from the recipe's own text, in any form ("biberi" ↔ "biberler").
    const stem = m[0].length >= 5 ? m[0].slice(0, Math.max(4, m[0].length - 3)) : m[0];
    if (!own.includes(stem)) out.push(m[0]);
  }
  FAMILY[l].forEach((re, i) => {
    const m = re.exec(low);
    const known = own.includes(FAMILIES[l][i].replace(/k$/, "")) || (/^(?:makarna|pasta)$/.test(FAMILIES[l][i]) && PASTA.test(own));
    if (m && !known && !out.some((x) => x.includes(FAMILIES[l][i]))) out.push(m[0]);
  });
  return [...new Set(out)];
}

// ── numbers ──

const WORD_TIME = /(?:yarım|bir|iki|üç|dört|beş|on|yirmi|half an?|an?|one|two|three|four|five|ten|twenty|a few|birkaç)\s+(?:saat|dakika|saniye|hours?|minutes?|seconds?)/giu;
const VAGUE = /^(?:a few|birkaç|a |an )/iu;
const DEGREE = /(\d+)\s*(?:°\s*[CF]?|derece|degrees?)/giu;
const NUMBER = /\d+(?:[.,]\d+)?(?:\s*[-–/]\s*\d+(?:[.,]\d+)?)?/g;
const SIZE = /^\s*(?:x\s*\d|cm|mm|santim|parmak|litrelik|litre|l(?![\p{L}])|-?lit(?:re|er)|inch|kişilik)/iu;
/** "4 litrelik", "about 4 litres": how big a pan is. */
const EQUIPMENT_SIZE = /\d+(?:[.,]\d+)?(?:\s*-\s*\d+)?\s*-?(?:litrelik|litres?|liters?|litre|kişilik)(?!\p{L})/giu;
/** A splash of water to save a pan: no ingredient, no fixed amount. */
const SPLASH = /(?:bir|birkaç|iki|1|2|1-2)\s+(?:yemek\s+)?(?:kaşık|kaşığı|yudum|parmak)\s+(?:sıcak |soğuk |ılık )?su(?!\p{L})|(?:a|one|two|a few|1|2)\s+(?:table|tea)?(?:spoonfuls?|spoons?|splash(?:es)?)(?:\s+of)?\s+(?:hot |cold |warm )?water/giu;
const nums = (s: string) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", "."));

function numberProblems(text: string, c: CatalogRecipe, l: Locale, where: string, step: number | null, scaling: RecipeScaling | null): string[] {
  const out: string[] = [];
  const recipeText = [...c.steps.map((s) => s.text[l]), ...(c.prepAhead ?? []).map((p) => p.text[l]), ...c.ingredients.map((i) => i.note?.[l] ?? "")].join(" · ");
  let left = rest(text);
  const temps = new Set([...recipeText.matchAll(DEGREE)].map((m) => m[1]));
  for (const m of left.matchAll(DEGREE)) if (!temps.has(m[1])) out.push(`${where}: ${m[0]} isn't in the recipe`);
  left = left.replace(DEGREE, " ");

  // Times: only ones this step already has, and only where they don't change with the amount.
  const own = step === null ? findDurations(recipeText) : findDurations(c.steps[step].text[l]);
  const fixed = step === null || (scaling?.steps?.[String(step)]?.time ?? "fixed") === "fixed";
  for (const d of findDurations(left)) {
    if (VAGUE.test(d.text)) continue;
    if (!own.some((o) => o.seconds === d.seconds)) out.push(`${where}: "${d.text}" isn't a time of ${step === null ? "the recipe" : "this step"}`);
    else if (!fixed) out.push(`${where}: "${d.text}" changes with the amount here; say "timer" instead`);
  }
  for (const d of findDurations(left)) left = left.replace(d.text, " ");
  left = left.replace(WORD_TIME, " ").replace(EQUIPMENT_SIZE, " ").replace(SPLASH, " ");

  if (mentionsAmount(left, c.ingredients.map((i) => ({ name: i.name[l] })))) out.push(`${where}: an amount written out ("${left.trim().slice(0, 60)}…"); use {{n}}`);
  const known = new Set(nums(recipeText));
  for (const m of left.matchAll(NUMBER)) {
    if (SIZE.test(left.slice(m.index + m[0].length))) continue;
    // Small counts ("2 kez", "3 parça", "2-3 dilim") are fine; anything else has to be the recipe's own number.
    if (nums(m[0]).every((n) => Number(n) <= 12 || known.has(n))) continue;
    out.push(`${where}: the number ${m[0]} isn't in the recipe`);
  }
  return out;
}

/** Everything wrong with one recipe's guidance; empty = it may be shown. */
export function guidanceProblems(c: CatalogRecipe, raw: unknown, scaling: RecipeScaling | null): string[] {
  const parsed = guidanceSchema.safeParse(raw);
  if (!parsed.success) return parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
  const g: Guidance = parsed.data;
  const r = catalogToRecipe(c);
  const out: string[] = [];
  if (g.hash !== guidanceHash(r)) out.push("hash: written for another version of the recipe");
  for (const l of LANGS) if (g[l].steps.length !== c.steps.length) out.push(`${l}.steps: ${g[l].steps.length} entries, the recipe has ${c.steps.length} steps`);
  for (const k of ["equipment", "prep"] as const) if (g.tr[k].length !== g.en[k].length) out.push(`${k}: ${g.tr[k].length} items in TR, ${g.en[k].length} in EN`);
  if (out.length) return out;

  const pair = (where: string, a: string | undefined, b: string | undefined) => {
    if (!a !== !b) out.push(`${where}: only in one language`);
    else if (a && b && marks(a) !== marks(b)) out.push(`${where}: different placeholders (TR ${marks(a) || "none"} / EN ${marks(b) || "none"})`);
  };
  for (const k of ["equipment", "prep"] as const) g.tr[k].forEach((x, i) => pair(`${k}.${i}`, x, g.en[k][i]));
  g.tr.steps.forEach((s, i) => {
    const e = g.en.steps[i];
    if (s.how.length !== e.how.length) out.push(`steps.${i}.how: ${s.how.length} items in TR, ${e.how.length} in EN`);
    s.how.forEach((x, n) => pair(`steps.${i}.how.${n}`, x, e.how[n]));
    pair(`steps.${i}.cue`, s.cue, e.cue);
    pair(`steps.${i}.rescue`, s.rescue, e.rescue);
    const label = scaling?.steps?.[String(i)];
    if (s.cue && label?.cue) out.push(`steps.${i}.cue: the step already says how to tell ("${label.cue.tr}"); leave cue out`);
    if (!s.cue && !label?.cue && findDurations(c.steps[i].text.tr).length > 0) out.push(`steps.${i}.cue: a timed step needs one`);
  });

  for (const l of LANGS) {
    const check = (where: string, text: string, max: number, step: number | null) => {
      const at = `${l}.${where}`;
      if (text.length > max) out.push(`${at}: ${text.length} characters, at most ${max}`);
      for (const p of placeholders(text)) {
        const labels = step === null ? Object.values(scaling?.steps ?? {}) : [scaling?.steps?.[String(step)] ?? {}];
        if (!labels.some((s) => s.text && placeholders(s.text[l]).some((q) => q.ingredient === p.ingredient && q.amount === p.amount && q.unit === p.unit && q.literal === p.literal))) out.push(`${at}: {{${p.ingredient}|…}} isn't one of the recipe's own placeholders`);
      }
      if (/(?<!\p{L})(?:başlıkta|the heading|the headline)/iu.test(text)) out.push(`${at}: the reader doesn't know what "the headline" is; say it`);
      for (const m of text.matchAll(WHOLE_AMOUNT)) {
        // "{{2}} tereyağını" where I2 is the onion: the amount of one ingredient in front of another.
        const next = words(text.slice(m.index + m[0].length).split("{{")[0], l).filter((w) => w !== "the").slice(0, 2);
        const names = (n: number) => (lower(c.ingredients[n]?.name[l] ?? "", l).match(/\p{L}{2,}/gu) ?? []).map((w) => (w.length > 4 ? w.slice(0, Math.min(5, w.length - 1)) : w));
        const hit = (n: number) => names(n).some((w) => next.some((x) => x.startsWith(w)));
        const own = Number(m[1]);
        const other = c.ingredients.findIndex((_, n) => n !== own && hit(n));
        if (other >= 0 && !hit(own) && !names(own).some((w) => lower(text, l).includes(w))) out.push(`${at}: ${m[0]} is the amount of "${c.ingredients[own]?.name[l]}", but the text says "${next.join(" ")}" ({{${other}}}?)`);
      }
      for (const m of text.matchAll(WHOLE_AMOUNT)) if ((c.ingredients[Number(m[1])]?.amount ?? null) === null) out.push(`${at}: ${m[0]}: no such ingredient, or it has no amount`);
      if (/\{\{|\}\}/.test(rest(text))) out.push(`${at}: broken placeholder`);
      out.push(...numberProblems(text, c, l, at, step, scaling));
      const formal = l === "tr" ? FORMAL.exec(text) : null;
      if (formal) out.push(`${at}: "${formal[0]}": say it to "sen"`);
      if (l === "tr") for (const [re, why] of ENDINGS) {
        const bad = re.exec(text);
        if (bad) out.push(`${at}: "${bad[0].trim()}": ${why}`);
      }
      const jargon = JARGON[l].exec(text);
      if (jargon) out.push(`${at}: "${jargon[0]}" isn't explained anywhere; say it in plain words`);
      for (const f of foreignIngredients(text, c, l)) out.push(`${at}: "${f}" isn't an ingredient of this recipe`);
    };
    const size = (where: string, n: number, [min, max]: readonly [number, number, number]) => {
      if (n < min || n > max) out.push(`${l}.${where}: ${n} items, ${min} to ${max} allowed`);
    };
    size("equipment", g[l].equipment.length, LIMITS.equipment);
    size("prep", g[l].prep.length, LIMITS.prep);
    g[l].equipment.forEach((x, i) => check(`equipment.${i}`, x, LIMITS.equipment[2], null));
    g[l].prep.forEach((x, i) => check(`prep.${i}`, x, LIMITS.prep[2], null));
    if (l === "tr") {
      const said = [...g.tr.prep, ...g.tr.steps.flatMap((s) => s.how), ...c.steps.map((s) => s.text.tr)];
      const peeled = (named: RegExp) => c.prepAhead?.some((p) => named.test(p.text.tr)) || said.some((t) => named.test(t) && PEELED.test(t));
      for (const x of c.ingredients) {
        const known = PEEL.find(([ing]) => ing.test(x.name.tr));
        const last = x.name.tr.trim().split(/\s+/).at(-1)!.replace(/(?<=\p{L}{4})s[ıiuü]$/u, "");
        const named = known?.[1] ?? (/soyul/iu.test(x.note?.tr ?? "") && !/konserve|soyulmuş badem/iu.test(x.name.tr) ? new RegExp(last.slice(0, Math.max(4, last.length - 1)).replace(/[^\p{L}]/gu, "."), "iu") : null);
        if (named && !peeled(named)) out.push(`prep: nobody says to peel "${x.name.tr}" (TR and EN)`);
      }
    }
    g[l].steps.forEach((s, i) => {
      if (onlyRepeats(c.steps[i].text[l], s.how, l)) out.push(`${l}.steps.${i}.how: only repeats the headline; add what it leaves out (pan, heat, how big, how to stir, lid)`);
      s.how.forEach((x, n) => check(`steps.${i}.how.${n}`, x, LIMITS.how[2], i));
      if (s.cue) check(`steps.${i}.cue`, s.cue, LIMITS.cue, i);
      if (s.rescue) check(`steps.${i}.rescue`, s.rescue, LIMITS.rescue, i);
    });
  }
  if (out.length) return out;

  // Every placeholder must read well for every household.
  const before = getLocale();
  const recipe = scaling ? { ...r, scaling } : r;
  try {
    for (const l of LANGS) {
      setLocale(l);
      for (const text of all(g[l]).filter((x) => x.includes("{{")))
        for (const n of CHECK_SERVINGS) {
          const shown = renderGuidance(text, recipe, n);
          if (!shown || /\{\{|\}\}|NaN|undefined|(?<!\d)0 /.test(shown)) out.push(`${l}: "${text.slice(0, 50)}…" can't be read for ${n}`);
        }
    }
  } finally {
    setLocale(before);
  }
  return [...new Set(out)];
}
