import { useState } from "react";
import { useTranslation } from "react-i18next";
import { detectPlatform } from "@anv/core/domain/import/detect";
import type { ImportResult } from "@anv/core/domain/import/types";
import { isSocial, type ImportRights, type ImportRoute } from "@anv/core/domain/import/videoImport";
import { getLocale } from "@anv/core/i18n";
import type { AiConsent } from "@anv/core/lib/devicePrefs";
import type { SubscriptionOffer } from "@anv/core/services/monetization";
import type { ClientAnswer } from "@anv/core/services/videoImport";
import { adProvider, purchaseProvider } from "@/monetization/providers";
import { currentOffers, useAiVideoConsent, useVideoClient } from "./videoClient";

interface Offered {
  url: string;
  ads: boolean;
  subscription: boolean;
}
/** Only these three: a step passed in as `Offered` must not bring its own `at` along. */
const offered = ({ url, ads, subscription }: Offered): Offered => ({ url, ads, subscription });
export type VideoStep =
  | { at: "idle" }
  | ({ at: "consent" } & Offered)
  /** Something is running; the text says what. */
  | { at: "busy"; text: string }
  | ({ at: "choice"; rights: ImportRights; message: string | null } & Offered)
  | ({ at: "plan"; rights: ImportRights; offer: SubscriptionOffer | null | "loading"; message: string | null } & Offered)
  /** Paid for or started, not finished: go on from here. */
  | ({ at: "again"; message: string } & Offered);

/**
 * Recipe from a social video: permission → look at the link → choice (only if it can work) → ad or
 * subscription → recipe. The server decides who may; this only walks through it. Every dead end hands
 * over to pasting, which is free.
 */
export function useVideoImport(on: { result: (r: ImportResult, route: ImportRoute | null) => void; paste: (r: ImportResult | null, message: string | null) => void; free: (url: string) => void }) {
  const { t } = useTranslation();
  const client = useVideoClient();
  const [consent, setConsent] = useAiVideoConsent();
  const [step, setStep] = useState<VideoStep>({ at: "idle" });
  const [open, setOpen] = useState(() => client.open());
  const idle = () => setStep({ at: "idle" });
  const busy = (key: string) => setStep({ at: "busy", text: t(key) });
  const again = (o: Offered, key: string) => {
    client.setOpen(o.url);
    setStep({ ...offered(o), at: "again", message: t(key) });
  };

  function settle(o: Offered, a: ClientAnswer, paid: boolean) {
    setOpen(client.open());
    switch (a.state) {
      case "done":
      case "free":
        idle();
        return on.result(a.result, a.state === "done" ? a.route : null);
      case "off":
        idle();
        client.setOpen(null);
        return on.free(o.url);
      case "choice":
        client.setOpen(null);
        setOpen(null);
        if (!o.ads && (!o.subscription || a.rights?.subscribed)) {
          idle();
          return on.paste(a.result, a.message ?? null);
        }
        return setStep({ ...offered(o), at: "choice", rights: a.rights!, message: a.message ?? null });
      case "offline":
        if (paid) return again(o, "video.offlinePaid");
        idle();
        return on.paste(null, t("import.offline"));
      case "busy":
        return again(o, "video.stillReading");
      case "paste":
      case "failed":
        client.setOpen(null);
        setOpen(null);
        idle();
        return on.paste(a.result, a.message);
      default:
        // An answer this version doesn't know: the link stays open.
        return again(o, "video.stillReading");
    }
  }

  async function read(o: Offered, allowed: AiConsent = consent) {
    busy("video.reading");
    settle(o, await client.extract(o.url, { locale: getLocale(), ai: allowed === "yes" }), true);
  }

  async function check(o: Offered, allowed: AiConsent) {
    busy("video.checking");
    const a = await client.check(o.url, { locale: getLocale(), ai: allowed === "yes" });
    if (a.state === "ready") return read(o, allowed);
    settle(o, a, false);
  }

  return {
    step,
    /** A link whose recipe was started and never arrived (the app was closed). */
    open,
    /** False: not a link for this flow, or it is switched off; the free import goes on as always. */
    async begin(url: string): Promise<boolean> {
      if (!isSocial(detectPlatform(url))) return false;
      const offers = await currentOffers(client);
      if (!offers.on) return false;
      const o: Offered = { url, ads: offers.ads, subscription: offers.subscription };
      if (consent === null) setStep({ ...offered(o), at: "consent" });
      else await check(o, consent);
      return true;
    },
    async answerConsent(allowed: boolean) {
      if (step.at !== "consent") return;
      setConsent(allowed);
      await check(step, allowed ? "yes" : "no");
    },
    close: idle,
    paste() {
      idle();
      on.paste(null, null);
    },
    async watchAd() {
      if (step.at !== "choice" || !adProvider) return;
      const from = step;
      busy("video.adComing");
      const out = await adProvider.showRewarded(from.rights.account).catch(() => "unavailable" as const);
      if (out !== "completed") return setStep({ ...from, message: t(out === "closed" ? "video.adClosed" : "video.adNone") });
      client.setOpen(from.url);
      busy("video.adConfirming");
      if (!(await client.waitFor((r) => r.credits > 0))) return again(from, "video.adLate");
      await read(from);
    },
    async showPlan() {
      if (step.at !== "choice" || !purchaseProvider) return;
      const from = { ...step, at: "plan" as const, message: null };
      setStep({ ...from, offer: "loading" });
      const offer = await purchaseProvider.offer(from.rights.account).catch(() => null);
      setStep((s) => (s.at === "plan" ? { ...from, offer } : s));
    },
    back() {
      if (step.at === "plan") setStep({ ...offered(step), at: "choice", rights: step.rights, message: null });
    },
    async buy() {
      if (step.at !== "plan" || !purchaseProvider) return;
      const from = step;
      busy("video.storeOpening");
      const out = await purchaseProvider.buy(from.rights.account).catch(() => "failed" as const);
      if (out === "cancelled") return setStep({ ...from, message: null });
      if (out !== "purchased") return setStep({ ...from, message: t(out === "pending" ? "video.buyPending" : "video.buyFailed") });
      client.setOpen(from.url);
      busy("video.storeConfirming");
      if (!(await client.waitFor((r) => r.subscribed))) return again(from, "video.buyLate");
      await read(from);
    },
    async restore() {
      if (step.at !== "plan" || !purchaseProvider) return;
      const from = step;
      busy("video.restoring");
      const out = await purchaseProvider.restore(from.rights.account).catch(() => "failed" as const);
      if (out !== "restored") return setStep({ ...from, message: t(out === "none" ? "video.restoreNone" : "video.restoreFailed") });
      client.setOpen(from.url);
      if (!(await client.waitFor((r) => r.subscribed))) return again(from, "video.buyLate");
      await read(from);
    },
    /** After a pause: looks again, so a credit that arrived meanwhile is used and nothing is paid twice. */
    async resume(url: string) {
      const offers = await currentOffers(client);
      if (!offers.on) return settle({ url, ads: false, subscription: false }, { state: "off" }, false);
      const o: Offered = { url, ads: offers.ads, subscription: offers.subscription };
      const before = step.at === "again" ? step.message : null;
      busy("video.reading");
      const a = await client.extract(url, { locale: getLocale(), ai: consent === "yes" });
      // Still not confirmed: keep saying so, and don't let the link go.
      if (a.state === "choice" && before) return again(o, "video.stillWaiting");
      settle(o, a, true);
    },
    forget() {
      client.setOpen(null);
      setOpen(null);
      idle();
    },
  };
}
export type VideoImport = ReturnType<typeof useVideoImport>;
