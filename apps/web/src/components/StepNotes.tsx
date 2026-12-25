import { t } from "@anv/core/i18n";
import { batchText, type StepView } from "@anv/core/domain/scaling";

/** What scaling adds under a step: batches, how to tell it's done, whose amounts the text shows. */
export function StepNotes({ view, base, className }: { view: StepView | undefined; base: number; className?: string }) {
  if (!view) return null;
  const notes = [
    view.batches ? batchText(view.batches) : null,
    view.cue ? t("scale.cue", { cue: view.cue }) : null,
    view.baseAmounts ? t("scale.baseAmounts", { n: base }) : null,
  ].filter((x): x is string => !!x);
  return (
    <>
      {notes.map((n) => (
        <p key={n} className={className}>
          {n}
        </p>
      ))}
    </>
  );
}
