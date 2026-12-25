/**
 * Reads every catalog recipe's nutrition and prints what a person should look at. Run after changing the food map,
 * the assumptions or a recipe's ingredients:  npx tsx scripts/nutrition-report.ts [slug …]
 */
import { catalogRecipes } from "../src/recipes/catalog";
import { nutritionOf } from "../src/domain/nutrition";

const only = process.argv.slice(2);
const rows = catalogRecipes.map((r) => ({ r, n: nutritionOf(r) }));
const line = ({ r, n }: (typeof rows)[number]) => (n.ok ? `${String(Math.round(n.perServing.kcal)).padStart(5)} kcal  P${Math.round(n.perServing.protein)} C${Math.round(n.perServing.carbs)} F${Math.round(n.perServing.fat)}  ${r.id} (${r.servings})` : `    —       ${r.id}: ${n.reason} ${n.ingredients.join(", ")}`);

if (only.length) {
  for (const x of rows.filter(({ r }) => only.includes(r.id))) console.log(line(x), x.n.ok ? JSON.stringify(x.n) : "");
} else {
  const ok = rows.flatMap((x) => (x.n.ok ? [{ ...x, kcal: x.n.perServing.kcal, p: x.n.perServing }] : []));
  console.log(`${ok.length} with values, ${rows.length - ok.length} without`);
  rows.filter((x) => !x.n.ok).forEach((x) => console.log(line(x)));
  console.log("\nUnder 50 or over 1,000 kcal");
  ok.filter((x) => x.kcal < 50 || x.kcal > 1000).sort((a, b) => a.kcal - b.kcal).forEach((x) => console.log(line(x)));
  console.log("\nEnergy more than 15% away from protein, carbohydrate, fat and alcohol");
  ok.map((x) => ({ x, e: 4 * x.p.protein + 4 * x.p.carbs + 9 * x.p.fat + 7 * x.p.alcohol })).filter(({ x, e }) => Math.abs(e / x.kcal - 1) > 0.15).forEach(({ x, e }) => console.log(line(x), `${Math.round((e / x.kcal - 1) * 100)}%`));
  for (const category of [...new Set(ok.map((x) => x.r.category))]) {
    const sorted = ok.filter((x) => x.r.category === category).sort((a, b) => a.kcal - b.kcal);
    console.log(`\n${category}: lowest and highest 10 of ${sorted.length}`);
    [...sorted.slice(0, 10), ...sorted.slice(-10)].forEach((x) => console.log(line(x)));
  }
}
