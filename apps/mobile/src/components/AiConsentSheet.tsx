import { useTranslation } from "react-i18next";
import { AI_PROVIDER_NAMES } from "@anv/core/lib/devicePrefs";
import { Button, Sheet, Text } from "@/ui";

/** Asked before recipe text first goes to an AI service: who gets it, what, and a way on without it. */
export function AiConsentSheet({ visible, onAnswer, onClose, declineLabel }: { visible: boolean; onAnswer: (allowed: boolean) => void; onClose: () => void; declineLabel?: string }) {
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} onClose={onClose} title={t("ai.askTitle")} closeLabel={t("common.close")}>
      <Text>{t("ai.askText", { names: AI_PROVIDER_NAMES })}</Text>
      <Button title={t("ai.allow")} size="lg" onPress={() => onAnswer(true)} testID="ai-allow" />
      <Button title={declineLabel ?? t("ai.without")} variant="secondary" onPress={() => onAnswer(false)} testID="ai-without" />
    </Sheet>
  );
}
