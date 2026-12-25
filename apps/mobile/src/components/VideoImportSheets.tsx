import { Linking, View } from "react-native";
import { useTranslation } from "react-i18next";
import { AI_PROVIDER_NAMES } from "@anv/core/lib/devicePrefs";
import type { VideoImport } from "@/import/useVideoImport";
import { PRIVACY_URL, SUPPORT_URL, TERMS_URL } from "@/links";
import { useTheme } from "@/theme";
import { Button, Card, Row, Sheet, Text } from "@/ui";

/** The questions of "recipe from a video": may AI read it, ad or subscription, and what the subscription is. */
export function VideoImportSheets({ video }: { video: VideoImport }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { step } = video;
  const close = t("common.close");
  const message = (text: string | null) =>
    text && (
      <View accessibilityLiveRegion="polite" style={{ backgroundColor: colors.tomatoSoft, borderRadius: 14, padding: 12 }}>
        <Text weight="semibold">{text}</Text>
      </View>
    );

  if (step.at === "consent") {
    return (
      <Sheet visible onClose={video.close} title={t("video.consentTitle")} closeLabel={close}>
        <Text>{t("video.consentText", { names: AI_PROVIDER_NAMES })}</Text>
        <Button title={t("ai.allow")} size="lg" onPress={() => void video.answerConsent(true)} testID="video-ai-allow" />
        <Button title={t("ai.without")} variant="secondary" onPress={() => void video.answerConsent(false)} />
      </Sheet>
    );
  }
  if (step.at === "choice") {
    return (
      <Sheet visible onClose={video.close} title={t("video.choiceTitle")} closeLabel={close}>
        {message(step.message)}
        <Text>{t("video.choiceText")}</Text>
        {step.ads && (
          <Card>
            <Button title={t("video.adButton")} size="lg" onPress={() => void video.watchAd()} testID="video-ad" />
            <Text variant="bodySmall">{t("video.adNote")}</Text>
          </Card>
        )}
        {step.subscription && !step.rights.subscribed && (
          <Card>
            <Button title={t("video.subButton")} size="lg" variant={step.ads ? "secondary" : "primary"} onPress={() => void video.showPlan()} testID="video-subscribe" />
            <Text variant="bodySmall">{t("video.subNote")}</Text>
          </Card>
        )}
        <Button title={t("video.pasteInstead")} variant="ghost" onPress={video.paste} />
        {step.ads && <Button title={t("video.reportAd")} variant="ghost" size="sm" onPress={() => void Linking.openURL(SUPPORT_URL)} />}
      </Sheet>
    );
  }
  if (step.at === "plan") {
    const { offer } = step;
    return (
      <Sheet visible onClose={video.close} title={t("video.planTitle")} closeLabel={close}>
        {message(step.message)}
        {offer === "loading" && <Text accessibilityLiveRegion="polite">{t("video.planLoading")}</Text>}
        {offer === null && <Text accessibilityLiveRegion="polite">{t("video.planNone")}</Text>}
        {offer && offer !== "loading" && (
          <>
            <Text variant="h2">{t("video.planPrice", { price: offer.price })}</Text>
            <Text>{t("video.planWhat", { n: step.rights.videoLimit })}</Text>
            {step.ads && <Text>{t("video.planOver")}</Text>}
            <Text>{t("video.planRenew")}</Text>
            <Button title={t("video.buy", { price: offer.price })} size="lg" onPress={() => void video.buy()} testID="video-buy" />
          </>
        )}
        <Row>
          <Button title={t("video.restore")} variant="soft" size="sm" onPress={() => void video.restore()} />
          <Button title={t("video.terms")} variant="ghost" size="sm" onPress={() => void Linking.openURL(TERMS_URL)} />
          <Button title={t("ayarlar.privacy")} variant="ghost" size="sm" onPress={() => void Linking.openURL(PRIVACY_URL)} />
        </Row>
        <Button title={t("video.back")} variant="ghost" onPress={video.back} />
      </Sheet>
    );
  }
  return null;
}

/** Below the link: what is running, or how to go on after something got in the way. */
export function VideoImportStatus({ video }: { video: VideoImport }) {
  const { t } = useTranslation();
  const { step, open } = video;
  if (step.at === "busy") {
    return (
      <Text accessibilityLiveRegion="polite" weight="semibold">
        {step.text}
      </Text>
    );
  }
  const url = step.at === "again" ? step.url : step.at === "idle" ? open : null;
  if (!url) return null;
  return (
    <Card tone="soft" style={{ borderWidth: 0 }}>
      <Text accessibilityLiveRegion="polite" weight="semibold">
        {step.at === "again" ? step.message : t("video.openTitle")}
      </Text>
      <Text variant="small" numberOfLines={1}>
        {url}
      </Text>
      <Row>
        <Button title={t("video.resume")} size="sm" onPress={() => void video.resume(url)} testID="video-resume" />
        <Button title={t("video.forget")} size="sm" variant="ghost" onPress={video.forget} />
      </Row>
    </Card>
  );
}
