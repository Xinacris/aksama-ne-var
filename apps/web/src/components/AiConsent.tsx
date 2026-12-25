"use client";

import { t } from "@anv/core/i18n";
import { AI_PROVIDER_NAMES, type AiConsent } from "@anv/core/lib/devicePrefs";
import { useSyncExternalStore } from "react";
import { preferences } from "@/data/preferences";
import { Button } from "./ui/Button";
import { DishChip } from "./ui/Chip";
import { Dialog } from "./ui/Dialog";
import s from "@/app/(app)/ayarlar/page.module.css";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

/** "Tarifi yapay zekâ okusun mu?" for this browser; null = not asked yet. */
export function useAiConsent(): [AiConsent, (allowed: boolean) => void] {
  const value = useSyncExternalStore(subscribe, () => preferences.getAiConsent(), () => null);
  return [
    value,
    (allowed) => {
      preferences.setAiConsent(allowed);
      listeners.forEach((l) => l());
    },
  ];
}

/** Asked before recipe text first goes to an AI service: who gets it, what, and a way on without it. */
export function AiConsentDialog({ open, onAnswer, onClose, declineLabel }: { open: boolean; onAnswer: (allowed: boolean) => void; onClose: () => void; declineLabel?: string }) {
  return (
    <Dialog open={open} onClose={onClose} title={t("ai.askTitle")}>
      <p style={{ margin: 0, lineHeight: 1.5 }}>{t("ai.askText", { names: AI_PROVIDER_NAMES })}</p>
      <Button size="lg" block onClick={() => onAnswer(true)}>
        {t("ai.allow")}
      </Button>
      <Button size="lg" block variant="secondary" onClick={() => onAnswer(false)}>
        {declineLabel ?? t("ai.without")}
      </Button>
    </Dialog>
  );
}

export function AiConsentSetting() {
  const [value, set] = useAiConsent();
  return (
    <>
      <span className={s.label} id="yz-soru">
        {t("ayarlar.aiReading")}
      </span>
      <div className={s.chips} role="group" aria-labelledby="yz-soru">
        <DishChip selected={value === "yes"} onClick={() => set(true)}>
          {t("ayarlar.on")}
        </DishChip>
        <DishChip selected={value !== "yes"} onClick={() => set(false)}>
          {t("ayarlar.off")}
        </DishChip>
      </div>
      <p className={s.note}>{t("ayarlar.aiReadingNote", { names: AI_PROVIDER_NAMES })}</p>
    </>
  );
}
