"use client";

import { t } from "@anv/core/i18n";
import { MAX_EATERS } from "@anv/core/domain/portions";
import { recipesMap, useApp } from "@/store/app";
import { peopleOn, recipePortions } from "@anv/core/domain/cookingView";
import { leftoverSource } from "@anv/core/domain/leftovers";
import { menuFor } from "@anv/core/domain/plan";
import { DishChip } from "./ui/Chip";
import { ServingsStepper } from "./ui/ServingsStepper";
import s from "./EveningPortions.module.css";

/** How many eat on this evening, and "Yarına da kalsın" where the main dish keeps. Shown for open evenings. */
export function EveningPortions({ date }: { date: string }) {
  const st = useApp();
  const setEaters = useApp((x) => x.setEaters);
  const main = leftoverSource(menuFor(st.planItems, date));
  const recipe = main ? recipesMap(st.recipes).get(main.recipeId) : undefined;
  const keep = recipe ? recipePortions(st, recipe, date, null).keep : null;
  return (
    <div className={s.box}>
      <div className={s.row}>
        <span className={s.label}>{t("portions.askMenu")}</span>
        <ServingsStepper label={t("portions.askMenu")} value={peopleOn(st, date)} max={MAX_EATERS} onChange={(n) => void setEaters(date, n)} />
      </div>
      {keep && <KeepForTomorrow keep={keep} />}
    </div>
  );
}

export function KeepForTomorrow({ keep }: { keep: { itemId: string; on: boolean; portions: number } }) {
  const keepForTomorrow = useApp((x) => x.keepForTomorrow);
  return (
    <div className={s.keep}>
      <DishChip selected={keep.on} onClick={() => void keepForTomorrow(keep.itemId, !keep.on)}>
        {t("portions.keep", { count: keep.portions * 2 })}
      </DishChip>
      <span className={s.note}>{t("portions.keepSub")}</span>
    </div>
  );
}
