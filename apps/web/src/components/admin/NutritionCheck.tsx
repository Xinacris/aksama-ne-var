import { catalogToRecipe } from "@anv/core/recipes/load";
import { pantryEntry } from "@anv/core/data/seed/ingredients";
import type { CatalogRecipe } from "@anv/core/recipes/schema";
import { t } from "@anv/core/i18n";
import { useNutritionCore } from "../Nutrition";
import s from "./admin.module.css";
import { a } from "./strings";

/** What people will see under the ingredients, and which ingredients stand in the way. */
export function NutritionCheck({ recipe }: { recipe: CatalogRecipe }) {
  const m = useNutritionCore();
  const lost = recipe.ingredients.filter((i) => !pantryEntry(i.pantryKey) || (i.substitute && !pantryEntry(i.substitute.pantryKey)));
  const names = (list: string[]) => list.join(", ");
  let lines: string[] = [];
  if (lost.length) lines = [a("nutritionKeys", { x: names(lost.map((i) => i.name.tr || i.pantryKey || "—")) })];
  else if (m) {
    const n = m.nutritionOf(catalogToRecipe(recipe));
    if (n.ok) {
      lines = [
        [t("nutrition.line", { kcal: m.shownNutrition(n.perServing).kcal }), ...m.nutrientRows(n.perServing).map((r) => `${t(`nutrition.${r.key}`)} ${t("nutrition.grams", { n: r.grams })}`)].join(" · "),
        ...(n.notCounted.length ? [t("nutrition.notCounted", { names: names(n.notCounted) })] : []),
        ...(n.oilLeft ? [t("nutrition.oilLeft")] : []),
        ...(n.approx.length ? [t("nutrition.approx", { names: names(n.approx) })] : []),
      ];
    } else if (!n.ingredients.length) lines = [a("nutritionServings")];
    else lines = [a(n.reason === "unknown" ? "nutritionKeys" : "nutritionAmounts", { x: names(n.ingredients) })];
  }
  return (
    <section className={s.card} aria-labelledby="e-nutrition">
      <h2 id="e-nutrition" className={s.h2}>
        {a("nutrition")}
      </h2>
      {lines.map((l) => (
        <p key={l} className={s.note}>
          {l}
        </p>
      ))}
    </section>
  );
}
