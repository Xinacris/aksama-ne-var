"use client";

import { t } from "@anv/core/i18n";
import { IconMinus, IconPlus } from "../icons";
import s from "./ServingsStepper.module.css";

/** "− 4 kişi +": the one control for how many people, wherever it is asked. */
export function ServingsStepper({
  value,
  min = 1,
  max,
  onChange,
  label,
  size = "md",
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (n: number) => void;
  /** What is being asked, for screen readers. */
  label: string;
  size?: "md" | "lg";
}) {
  return (
    <div className={[s.stepper, size === "lg" && s.lg].filter(Boolean).join(" ")} role="group" aria-label={label}>
      <button type="button" className={s.btn} aria-label={t("portions.fewer")} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <IconMinus size={size === "lg" ? 20 : 16} />
      </button>
      <span className={s.value} aria-live="polite">
        <span key={value} className={s.pop}>
          {t("portions.people", { count: value })}
        </span>
      </span>
      <button type="button" className={s.btn} aria-label={t("portions.more")} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <IconPlus size={size === "lg" ? 20 : 16} />
      </button>
    </div>
  );
}
