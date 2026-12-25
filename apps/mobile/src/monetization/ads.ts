import { Platform } from "react-native";
import mobileAds, { AdEventType, AdsConsent, AdsConsentPrivacyOptionsRequirementStatus, MaxAdContentRating, RewardedAd, RewardedAdEventType, TestIds } from "react-native-google-mobile-ads";
import type { AdOutcome, AdProvider } from "@anv/core/services/monetization";

const LOAD_TIMEOUT_MS = 15_000;
/** iOS can't put the ad over a sheet that is still sliding away. */
const SHEET_GONE_MS = 600;

/**
 * Google's own test unit in development and in builds made for testing; our unit only in a store build
 * (eas.json › production). Without one: no ads at all.
 */
export function rewardedUnit(env: { dev: boolean; test?: string; ios?: string; android?: string }, os: string = Platform.OS): string | null {
  if (env.dev || env.test === "1") return TestIds.REWARDED;
  return (os === "ios" ? env.ios : env.android)?.trim() || null;
}

/** AdMob rewarded ads: non-personalised, no tracking prompt. Nothing of Google's starts before someone asks for an ad. */
export function createAds(): AdProvider | null {
  const unit = rewardedUnit({
    dev: __DEV__,
    test: process.env.EXPO_PUBLIC_ADMOB_TEST,
    ios: process.env.EXPO_PUBLIC_ADMOB_REWARDED_IOS,
    android: process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID,
  });
  if (!unit) return null;
  let started: Promise<unknown> | null = null;

  async function start() {
    await mobileAds().setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.PG, publisherPrivacyPersonalizationState: "disabled" });
    await mobileAds().setPublisherFirstPartyIdEnabled(false);
    await mobileAds().initialize();
  }

  return {
    async showRewarded(account) {
      await new Promise((r) => setTimeout(r, SHEET_GONE_MS));
      // Google's consent form, where the law asks for one. Without an answer there is no ad.
      const consent = await AdsConsent.gatherConsent().catch(() => AdsConsent.getConsentInfo());
      if (!consent.canRequestAds) return "unavailable";
      started ??= start();
      try {
        await started;
      } catch (e) {
        started = null;
        throw e;
      }
      return show(unit, account);
    },
    async privacyOptions() {
      // What the form left on this phone; Google isn't asked just because Ayarlar was opened.
      const { privacyOptionsRequirementStatus: status } = await AdsConsent.getConsentInfo();
      if (status !== AdsConsentPrivacyOptionsRequirementStatus.REQUIRED) return null;
      return async () => {
        await AdsConsent.showPrivacyOptionsForm();
      };
    },
  };
}

function show(unit: string, account: string): Promise<AdOutcome> {
  return new Promise((resolve) => {
    const ad = RewardedAd.createForAdRequest(unit, { requestNonPersonalizedAdsOnly: true, serverSideVerificationOptions: { userId: account } });
    let earned = false;
    let over = false;
    const off: (() => void)[] = [];
    const end = (o: AdOutcome) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      off.forEach((f) => f());
      resolve(o);
    };
    const timer = setTimeout(() => end("unavailable"), LOAD_TIMEOUT_MS);
    off.push(
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
        if (over) return;
        clearTimeout(timer);
        ad.show().catch(() => end("unavailable"));
      }),
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      }),
      ad.addAdEventListener(AdEventType.CLOSED, () => end(earned ? "completed" : "closed")),
      ad.addAdEventListener(AdEventType.ERROR, () => end(earned ? "completed" : "unavailable")),
    );
    ad.load();
  });
}
