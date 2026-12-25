import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ImportRights } from "@anv/core/domain/import/videoImport";
import { canOffer, currentOffers, useVideoClient } from "@/import/videoClient";
import { adProvider, purchaseProvider } from "@/monetization/providers";
import { Button, Card, Row, Text } from "@/ui";

/**
 * Ayarlar › Videodan tarif: what is left, restoring and cancelling. Only while it is on, or for someone who
 * subscribed on this phone: the way to cancel must not go away with a switch.
 */
export function VideoSettings() {
  const { t } = useTranslation();
  const client = useVideoClient();
  const [state, setState] = useState<{ ads: boolean; subscription: boolean; rights: ImportRights | null; adPrivacy: (() => Promise<void>) | null } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!canOffer()) return;
    let here = true;
    void (async () => {
      const offers = await currentOffers(client);
      const known = client.wasSubscribed() && !!purchaseProvider;
      if (!offers.on && !known) return;
      const rights = offers.on ? await client.status() : null;
      const adPrivacy = offers.ads ? ((await adProvider?.privacyOptions().catch(() => null)) ?? null) : null;
      if (here) setState({ ads: offers.ads, subscription: offers.subscription || known || !!rights?.subscribed, rights, adPrivacy });
    })();
    return () => {
      here = false;
    };
  }, [client]);

  if (!state) return null;
  const { rights } = state;
  const restore = async () => {
    // Without an answer from the server there is no account to restore to.
    const mine = rights ?? (await client.status());
    if (!purchaseProvider || !mine) return setNote(t("video.restoreFailed"));
    setBusy(true);
    setNote(t("video.restoring"));
    const out = await purchaseProvider.restore(mine.account).catch(() => "failed" as const);
    const now = out === "restored" ? await client.waitFor((r) => r.subscribed) : null;
    setBusy(false);
    if (now) setState({ ...state, rights: now });
    setNote(t(out === "none" ? "video.restoreNone" : out === "failed" ? "video.restoreFailed" : now ? "video.restored" : "video.buyLate"));
  };
  return (
    <Card>
      <Text variant="h3">{t("video.settings")}</Text>
      {rights?.subscribed && <Text variant="bodySmall">{t("video.settingsSubscribed", { left: rights.videosLeft, n: rights.videoLimit })}</Text>}
      {rights && rights.credits > 0 && <Text variant="bodySmall">{t("video.settingsCredits", { n: rights.credits })}</Text>}
      {rights && !rights.subscribed && !rights.credits && <Text variant="bodySmall">{t("video.settingsNone")}</Text>}
      {note && (
        <Text variant="bodySmall" weight="semibold" accessibilityLiveRegion="polite">
          {note}
        </Text>
      )}
      <Row>
        {state.subscription && purchaseProvider && (
          <>
            <Button title={t("video.manage")} size="sm" variant="soft" onPress={() => void purchaseProvider?.manage().catch(() => setNote(t("video.manageFailed")))} />
            <Button title={t("video.restore")} size="sm" variant="soft" busy={busy} onPress={() => void restore()} />
          </>
        )}
        {state.adPrivacy && <Button title={t("video.adPrivacy")} size="sm" variant="soft" onPress={() => void state.adPrivacy?.().catch(() => {})} />}
      </Row>
    </Card>
  );
}
