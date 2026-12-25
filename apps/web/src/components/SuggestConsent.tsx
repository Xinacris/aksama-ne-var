"use client";

import { t } from "@anv/core/i18n";
import { subscribeSuggestions, suggestions } from "@anv/core/services/suggestions";
import { useSyncExternalStore } from "react";
import { Button } from "./ui/Button";
import { DishChip } from "./ui/Chip";
import { Dialog } from "./ui/Dialog";
import s from "@/app/(app)/ayarlar/page.module.css";

/** Asked once, after someone's first own recipe is saved. Closing it means no; settings can change it. */
export function SuggestConsentDialog() {
  const asking = useSyncExternalStore(subscribeSuggestions, () => suggestions()?.isAsking() ?? false, () => false);
  const answer = (yes: boolean) => void suggestions()?.setConsent(yes);
  return (
    <Dialog open={asking} onClose={() => answer(false)} title={t("suggest.askTitle")}>
      <p style={{ margin: 0, lineHeight: 1.5 }}>{t("suggest.askText")}</p>
      <Button size="lg" block onClick={() => answer(true)}>
        {t("suggest.allow")}
      </Button>
      <Button size="lg" block variant="secondary" onClick={() => answer(false)}>
        {t("suggest.decline")}
      </Button>
    </Dialog>
  );
}

export function SuggestConsentSetting() {
  const value = useSyncExternalStore(subscribeSuggestions, () => suggestions()?.getConsent() ?? null, () => null);
  return (
    <>
      <span className={s.label} id="oneri-soru">
        {t("suggest.setting")}
      </span>
      <div className={s.chips} role="group" aria-labelledby="oneri-soru">
        <DishChip selected={value === "yes"} onClick={() => void suggestions()?.setConsent(true)}>
          {t("ayarlar.on")}
        </DishChip>
        <DishChip selected={value !== "yes"} onClick={() => void suggestions()?.setConsent(false)}>
          {t("ayarlar.off")}
        </DishChip>
      </div>
      <p className={s.note}>{t("suggest.settingNote")}</p>
    </>
  );
}
