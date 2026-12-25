"use client";

import { listJoin, t } from "@anv/core/i18n";
import type { Recipe } from "@anv/core/data/models";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { preferences } from "@/data/preferences";
import settings from "@/app/(app)/ayarlar/page.module.css";
import { IconChevronRight } from "./icons";
import { DishChip } from "./ui/Chip";
import s from "./Nutrition.module.css";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const useShowNutrition = () => useSyncExternalStore(subscribe, () => preferences.getShowNutrition(), () => true);

type Core = typeof import("@anv/core/domain/nutrition");
let core: Core | null = null;

/** The calculation with its food table: its own file, fetched the first time a recipe is opened. */
export function useNutritionCore(on = true): Core | null {
  const [loaded, setLoaded] = useState(core);
  useEffect(() => {
    if (!on || loaded) return;
    let alive = true;
    import("@anv/core/domain/nutrition").then(
      (m) => {
        core = m;
        if (alive) setLoaded(m);
      },
      () => {}, // offline before it was ever fetched: the line stays away
    );
    return () => {
      alive = false;
    };
  }, [on, loaded]);
  return on ? loaded : null;
}

/** "1 porsiyon: yaklaşık 420 kcal" under the ingredients; opens for the rest. `recipe` is the untranslated one, `shown` has the names on screen. */
export function NutritionLine({ recipe, shown }: { recipe: Recipe; shown: Recipe }) {
  const on = useShowNutrition();
  const m = useNutritionCore(on);
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!on || recipe.stub || !m) return null;
  const n = m.nutritionOf(recipe);
  const names = (list: string[]) => listJoin(list.map((x) => shown.ingredients.find((i) => i.name === x)?.label ?? x));
  if (!n.ok) return <p className={s.quiet}>{n.reason === "unknown" ? t("nutrition.unknown", { names: names(n.ingredients) }) : t("nutrition.missing")}</p>;
  return (
    <div className={s.nutrition}>
      <button type="button" className={s.line} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {t("nutrition.line", { kcal: m.shownNutrition(n.perServing).kcal })}
        <IconChevronRight size={18} className={open ? s.up : s.down} />
      </button>
      <div id={id} className={open ? `${s.fold} ${s.open}` : s.fold}>
        <div className={s.inner}>
          <dl className={s.rows}>
            {m.nutrientRows(n.perServing).map((r) => (
              <div key={r.key} className={r.part ? `${s.row} ${s.part}` : s.row}>
                <dt>{t(`nutrition.${r.key}`)}</dt>
                <dd>{t("nutrition.grams", { n: r.grams })}</dd>
              </div>
            ))}
          </dl>
          <p className={s.note}>{t("nutrition.about")}</p>
          {n.notCounted.length > 0 && <p className={s.note}>{t("nutrition.notCounted", { names: names(n.notCounted) })}</p>}
          {n.oilLeft && <p className={s.note}>{t("nutrition.oilLeft")}</p>}
          {n.approx.length > 0 && <p className={s.note}>{t("nutrition.approx", { names: names(n.approx) })}</p>}
          <a className={s.source} href={m.NUTRITION_SOURCE.url} target="_blank" rel="noopener noreferrer">
            {t("nutrition.source", { name: m.NUTRITION_SOURCE.name })}
          </a>
        </div>
      </div>
    </div>
  );
}

/** Ayarlar: "Besin değerlerini göster" (device-level, default on). */
export function NutritionSetting() {
  const on = useShowNutrition();
  const set = (v: boolean) => {
    preferences.setShowNutrition(v);
    listeners.forEach((l) => l());
  };
  return (
    <section className={settings.card} aria-labelledby="a-besin">
      <h2 id="a-besin" className={settings.cardTitle}>
        {t("nutrition.title")}
      </h2>
      <div className={settings.chips} role="group" aria-label={t("nutrition.setting")}>
        <span className={settings.note} style={{ alignSelf: "center", marginRight: 4 }}>
          {t("nutrition.setting")}
        </span>
        <DishChip selected={on} onClick={() => set(true)}>
          {t("ayarlar.on")}
        </DishChip>
        <DishChip selected={!on} onClick={() => set(false)}>
          {t("ayarlar.off")}
        </DishChip>
      </div>
      <p className={settings.note}>{t("nutrition.settingNote")}</p>
    </section>
  );
}
