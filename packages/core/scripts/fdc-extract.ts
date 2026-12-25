/**
 * Makes `data/nutrition/foods.json` from USDA FoodData Central (CC0): the rows `data/nutrition/map.ts` uses, nothing else.
 *   npx tsx scripts/fdc-extract.ts <SR Legacy csv dir> <Foundation Foods csv dir>
 * Downloads and versions: docs/NUTRITION.md. The full datasets are not kept in the repository.
 */
import { createReadStream, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { ASSUMED_ROWS } from "../data/nutrition/assumptions";
import { FOOD_MAP } from "../data/nutrition/map";

const [sr, foundation] = process.argv.slice(2);
if (!sr || !foundation) throw new Error("usage: fdc-extract.ts <sr-dir> <foundation-dir>");

const wanted = new Set(Object.values(FOOD_MAP).flatMap((m) => [...(Array.isArray(m.fdc) ? m.fdc.map((p) => p[0]) : [m.fdc]), m.skinless ?? null]).filter((x): x is number => x != null));
for (const id of ASSUMED_ROWS) wanted.add(id);

async function* rows(file: string): AsyncGenerator<Record<string, string>> {
  let head: string[] | null = null;
  for await (const line of createInterface({ input: createReadStream(file) })) {
    const cells = [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1] ?? m[2] ?? "").replaceAll('""', '"'));
    if (!head) head = cells;
    else yield Object.fromEntries(head.map((h, i) => [h, cells[i] ?? ""]));
  }
}

// kcal: 1008, or the Atwater ones Foundation uses; sugar: total (2000) or by NLEA (1063); alcohol for the energy check.
const FIELDS: string[][] = [["1008", "2048", "2047"], ["1003"], ["1005"], ["1004"], ["1258"], ["2000", "1063"], ["1079"], ["1018"]];
const CUP_ML = 236.588;
const VOLUME: [RegExp, number][] = [[/^(tbsp|tablespoon)\b(?!.*(whipped|leaves|whole))/, CUP_ML / 16], [/^cup\b(?!.*(slice|shred|whole|halves|whipped|crumb))/, CUP_ML], [/^fl oz/, CUP_ML / 8], [/^(tsp|teaspoon)\b(?!.*(leaves|whole))/, CUP_ML / 48], [/^(tbsp|tsp|cup)/, 0]];

const nutrients = new Map<number, Map<string, number>>();
const names = new Map<number, string>();
const density = new Map<number, [number, number]>();
for (const dir of [sr, foundation]) {
  const units = new Map<string, string>();
  for await (const r of rows(join(dir, "measure_unit.csv"))) units.set(r.id, r.name);
  for await (const r of rows(join(dir, "food.csv"))) if (wanted.has(+r.fdc_id)) names.set(+r.fdc_id, r.description);
  for await (const r of rows(join(dir, "food_nutrient.csv"))) {
    if (!wanted.has(+r.fdc_id)) continue;
    if (!nutrients.has(+r.fdc_id)) nutrients.set(+r.fdc_id, new Map());
    nutrients.get(+r.fdc_id)!.set(r.nutrient_id, +r.amount);
  }
  for await (const r of rows(join(dir, "food_portion.csv"))) {
    if (!wanted.has(+r.fdc_id) || !+r.amount) continue;
    const unit = units.get(r.measure_unit_id);
    const text = `${unit && unit !== "undetermined" ? `${unit} ` : ""}${r.portion_description} ${r.modifier}`.trim().toLowerCase();
    const rank = VOLUME.findIndex(([re]) => re.test(text));
    const ml = VOLUME[rank]?.[1];
    if (ml && rank < (density.get(+r.fdc_id)?.[0] ?? 99)) density.set(+r.fdc_id, [rank, +(+r.gram_weight / +r.amount / ml).toFixed(3)]);
  }
}

/** [description, per 100 g: kcal, protein, carbohydrate, fat, saturated, sugar, fibre, alcohol; grams per ml] — null = FDC gives no value. */
const out: Record<string, unknown[]> = {};
for (const id of [...wanted].sort((a, b) => a - b)) {
  const n = nutrients.get(id);
  if (!n || !names.has(id)) throw new Error(`FDC ${id} is in neither dataset`);
  const v = FIELDS.map((ids) => ids.map((i) => n.get(i)).find((x) => x != null) ?? null);
  if (v.slice(0, 4).some((x) => x == null)) throw new Error(`FDC ${id} ${names.get(id)}: a main value is missing`);
  out[id] = [names.get(id)!, ...v.slice(0, 7), v[7] ?? 0, density.get(id)?.[1] ?? null];
}
writeFileSync(new URL("../data/nutrition/foods.json", import.meta.url), `{\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}\n`);
console.log(`${Object.keys(out).length} foods`);
