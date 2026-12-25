import { useMemo, useState, useSyncExternalStore } from "react";
import { Linking, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { Recipe } from "@anv/core/data/models";
import { touchTarget } from "@anv/core/design/tokens";
import { NUTRITION_SOURCE, nutrientRows, nutritionOf, shownNutrition } from "@anv/core/domain/nutrition";
import { listJoin } from "@anv/core/i18n";
import { readShowNutrition, writeShowNutrition } from "@anv/core/lib/devicePrefs";
import { useMobileData } from "@/boot";
import { useTheme } from "@/theme";
import { Button, Divider, Icon, Row, Text } from "@/ui";
import { snapNextLayout } from "@/ui/motion";

/** Until the device store is booted (and in tests), the choice lives in memory for the session. */
const memory = new Map<string, string>();
const memoryStore = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) };
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

/** "Besin değerlerini göster" (device-level, default on). */
export function useShowNutrition(): [boolean, (on: boolean) => void] {
  const store = useMobileData()?.store ?? memoryStore;
  const on = useSyncExternalStore(subscribe, () => readShowNutrition(store));
  const set = (v: boolean) => {
    writeShowNutrition(store, v);
    listeners.forEach((l) => l());
  };
  return [on, set];
}

/** "1 porsiyon: yaklaşık 420 kcal" under the ingredients; opens for the rest. `recipe` is the untranslated one, `shown` has the names on screen. */
export function NutritionLine({ recipe, shown }: { recipe: Recipe; shown: Recipe }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [on] = useShowNutrition();
  const [open, setOpen] = useState(false);
  const n = useMemo(() => (on && !recipe.stub ? nutritionOf(recipe) : null), [on, recipe]);
  if (!n) return null;
  const names = (list: string[]) => listJoin(list.map((x) => shown.ingredients.find((i) => i.name === x)?.label ?? x));
  if (!n.ok) return <Text variant="meta">{n.reason === "unknown" ? t("nutrition.unknown", { names: names(n.ingredients) }) : t("nutrition.missing")}</Text>;
  return (
    <View>
      <Divider />
      <Pressable
        onPress={() => {
          snapNextLayout();
          setOpen(!open);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: touchTarget }}
      >
        <Text variant="meta">{t("nutrition.line", { kcal: shownNutrition(n.perServing).kcal })}</Text>
        <View style={{ transform: [{ rotate: open ? "-90deg" : "90deg" }] }}>
          <Icon name="chevronRight" size={16} color={colors.ink2} />
        </View>
      </Pressable>
      {open && (
        <View style={{ gap: 8 }}>
          {nutrientRows(n.perServing).map((r) => (
            <View key={r.key} accessible style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingLeft: r.part ? 16 : 0 }}>
              <Text variant="bodySmall" color={r.part ? colors.ink2 : undefined} style={{ flexShrink: 1 }}>
                {t(`nutrition.${r.key}`)}
              </Text>
              <Text variant="bodySmall" color={r.part ? colors.ink2 : undefined}>
                {t("nutrition.grams", { n: r.grams })}
              </Text>
            </View>
          ))}
          <Text variant="small">{t("nutrition.about")}</Text>
          {n.notCounted.length > 0 && <Text variant="small">{t("nutrition.notCounted", { names: names(n.notCounted) })}</Text>}
          {n.oilLeft && <Text variant="small">{t("nutrition.oilLeft")}</Text>}
          {n.approx.length > 0 && <Text variant="small">{t("nutrition.approx", { names: names(n.approx) })}</Text>}
          <Row>
            <Button title={t("nutrition.source", { name: NUTRITION_SOURCE.name })} variant="ghost" size="sm" onPress={() => void Linking.openURL(NUTRITION_SOURCE.url)} />
          </Row>
        </View>
      )}
    </View>
  );
}
