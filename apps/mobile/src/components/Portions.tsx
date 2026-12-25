import { useEffect, useRef, useState } from "react";
import { Animated, View } from "react-native";
import { useTranslation } from "react-i18next";
import { peopleOn, recipePortions } from "@anv/core/domain/cookingView";
import { leftoverSource } from "@anv/core/domain/leftovers";
import { menuFor } from "@anv/core/domain/plan";
import { MAX_EATERS } from "@anv/core/domain/portions";
import { batchText, type StepView } from "@anv/core/domain/scaling";
import { recipesMap, useApp } from "@/store";
import { useTheme } from "@/theme";
import { reducedMotion } from "@/ui/motion";
import { Chip, IconButton, Row, Text } from "@/ui";

/** "− 4 kişi +": the one control for how many people, wherever it is asked. */
export function ServingsStepper({ value, min = 1, max, onChange, label, large = false }: { value: number; min?: number; max: number; onChange: (n: number) => void; label: string; large?: boolean }) {
  const { t } = useTranslation();
  // A short fade when the number changes; nothing moves with "Reduce motion".
  const [fade] = useState(() => new Animated.Value(1));
  const shown = useRef(value);
  useEffect(() => {
    if (shown.current === value) return;
    shown.current = value;
    if (reducedMotion()) return;
    fade.setValue(0.35);
    Animated.timing(fade, { toValue: 1, duration: 160, useNativeDriver: true }).start();
  }, [value, fade]);
  const people = t("portions.people", { count: value });
  return (
    <View accessibilityLabel={label} style={{ flexDirection: "row", alignItems: "center", gap: large ? 14 : 6 }}>
      <IconButton icon="minus" label={t("portions.fewer")} filled disabled={value <= min} onPress={() => onChange(value - 1)} />
      <Animated.View style={{ opacity: fade, minWidth: large ? 96 : 58, alignItems: "center" }}>
        <Text variant={large ? "h2" : "bodySmall"} weight={large ? undefined : "bold"} accessibilityLiveRegion="polite">
          {people}
        </Text>
      </Animated.View>
      <IconButton icon="plus" label={t("portions.more")} filled disabled={value >= max} onPress={() => onChange(value + 1)} />
    </View>
  );
}

/** How many eat on this evening, and "Yarına da kalsın" where the main dish keeps. Shown for open evenings. */
export function EveningPortions({ date }: { date: string }) {
  const { t } = useTranslation();
  const st = useApp();
  const main = leftoverSource(menuFor(st.planItems, date));
  const recipe = main ? recipesMap(st.recipes).get(main.recipeId) : undefined;
  const keep = recipe ? recipePortions(st, recipe, date, null).keep : null;
  return (
    <View style={{ gap: 10 }}>
      <Row style={{ justifyContent: "space-between" }}>
        <Text weight="semibold">{t("portions.askMenu")}</Text>
        <ServingsStepper label={t("portions.askMenu")} value={peopleOn(st, date)} max={MAX_EATERS} onChange={(n) => void st.setEaters(date, n)} />
      </Row>
      {keep && <KeepForTomorrow keep={keep} />}
    </View>
  );
}

export function KeepForTomorrow({ keep }: { keep: { itemId: string; on: boolean; portions: number } }) {
  const { t } = useTranslation();
  const keepForTomorrow = useApp((x) => x.keepForTomorrow);
  return (
    <View style={{ gap: 6, alignItems: "flex-start" }}>
      <Chip label={t("portions.keep", { count: keep.portions * 2 })} selected={keep.on} onPress={() => void keepForTomorrow(keep.itemId, !keep.on)} />
      <Text variant="small">{t("portions.keepSub")}</Text>
    </View>
  );
}

/** What scaling adds under a step: batches, how to tell it's done, whose amounts the text shows. */
export function StepNotes({ view, base }: { view: StepView | null | undefined; base: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (!view) return null;
  const notes = [
    view.batches ? batchText(view.batches) : null,
    view.cue ? t("scale.cue", { cue: view.cue }) : null,
    view.baseAmounts ? t("scale.baseAmounts", { n: base }) : null,
  ].filter((x): x is string => !!x);
  return (
    <>
      {notes.map((n) => (
        <Text key={n} variant="meta" color={colors.ink2}>
          {n}
        </Text>
      ))}
    </>
  );
}
