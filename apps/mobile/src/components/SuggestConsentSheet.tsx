import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { subscribeSuggestions, suggestions } from "@anv/core/services/suggestions";
import { Button, Sheet, Text } from "@/ui";

export function useSuggestConsent(): [boolean, (allowed: boolean) => void] {
  const on = useSyncExternalStore(subscribeSuggestions, () => suggestions()?.getConsent() === "yes");
  return [on, (allowed) => void suggestions()?.setConsent(allowed)];
}

/** Asked once, after someone's first own recipe is saved. Closing it means no; settings can change it. */
export function SuggestConsentHost() {
  const { t } = useTranslation();
  const asking = useSyncExternalStore(subscribeSuggestions, () => suggestions()?.isAsking() ?? false);
  const answer = (yes: boolean) => void suggestions()?.setConsent(yes);
  return (
    <Sheet visible={asking} onClose={() => answer(false)} title={t("suggest.askTitle")} closeLabel={t("common.close")}>
      <Text>{t("suggest.askText")}</Text>
      <Button title={t("suggest.allow")} size="lg" onPress={() => answer(true)} testID="suggest-allow" />
      <Button title={t("suggest.decline")} variant="secondary" onPress={() => answer(false)} testID="suggest-decline" />
    </Sheet>
  );
}
