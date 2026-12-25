import { Linking } from "react-native";
import appJson from "../app.json";
import { createAds, rewardedUnit } from "@/monetization/ads";
import { ANDROID_PACKAGE, createPurchases, manageUrl, purchaseKey } from "@/monetization/purchases";

const mockAd = { listeners: {} as Record<string, () => void>, load: jest.fn(), show: jest.fn(async () => {}), options: null as unknown, unit: "" };
const mockConsent = { info: { canRequestAds: true, privacyOptionsRequirementStatus: "NOT_REQUIRED" } };
const mockSdk = { initialize: jest.fn(async () => []), setRequestConfiguration: jest.fn(async () => {}), setPublisherFirstPartyIdEnabled: jest.fn(async () => {}) };
jest.mock("react-native-google-mobile-ads", () => ({
  __esModule: true,
  default: () => mockSdk,
  TestIds: { REWARDED: "ca-app-pub-3940256099942544/5224354917" },
  AdEventType: { CLOSED: "closed", ERROR: "error" },
  RewardedAdEventType: { LOADED: "loaded", EARNED_REWARD: "earned" },
  MaxAdContentRating: { PG: "PG" },
  AdsConsentPrivacyOptionsRequirementStatus: { REQUIRED: "REQUIRED" },
  AdsConsent: { gatherConsent: jest.fn(async () => mockConsent.info), getConsentInfo: jest.fn(async () => mockConsent.info), showPrivacyOptionsForm: jest.fn(async () => {}) },
  RewardedAd: {
    createForAdRequest: (unit: string, options: unknown) => {
      Object.assign(mockAd, { unit, options, listeners: {} });
      return { addAdEventListener: (t: string, f: () => void) => ((mockAd.listeners[t] = f), () => delete mockAd.listeners[t]), load: mockAd.load, show: mockAd.show };
    },
  },
}));
jest.mock("react-native-purchases", () => ({
  __esModule: true,
  default: { configure: jest.fn(), logIn: jest.fn(async () => ({})), getOfferings: jest.fn(), purchasePackage: jest.fn(), restorePurchases: jest.fn() },
  PURCHASES_ERROR_CODE: { PURCHASE_CANCELLED_ERROR: "1", PRODUCT_ALREADY_PURCHASED_ERROR: "6", PAYMENT_PENDING_ERROR: "20" },
}));
const P = () => jest.requireMock("react-native-purchases").default as Record<string, jest.Mock>;
const ACCOUNT = "a".repeat(64);
const tick = () => new Promise((r) => setTimeout(r, 0));
const GOOGLE_TEST = "ca-app-pub-3940256099942544";

beforeEach(() => jest.clearAllMocks());

describe("ads", () => {
  const start = async () => {
    const out = createAds()!.showRewarded(ACCOUNT);
    await new Promise((r) => setTimeout(r, 650));
    await tick();
    return out === undefined ? out : { out };
  };
  it("our own unit only in a store build; development and test builds use Google's test unit; neither: no ads", () => {
    const own = { ios: "ca-app-pub-1/1", android: "ca-app-pub-1/2" };
    expect(rewardedUnit({ dev: true, ...own }, "ios")).toContain(GOOGLE_TEST);
    expect(rewardedUnit({ dev: false, test: "1", ...own }, "ios")).toContain(GOOGLE_TEST);
    expect([rewardedUnit({ dev: false, ...own }, "ios"), rewardedUnit({ dev: false, ...own }, "android")]).toEqual([own.ios, own.android]);
    expect(rewardedUnit({ dev: false }, "ios")).toBeNull();
  });
  it("nothing of Google's runs until an ad is asked for", () => {
    createAds();
    expect(mockSdk.initialize).not.toHaveBeenCalled();
  });
  it("watched to the end: completed; asked without personalisation, for our account", async () => {
    const { out } = (await start())!;
    expect(mockAd.unit).toContain(GOOGLE_TEST);
    expect(mockAd.options).toEqual({ requestNonPersonalizedAdsOnly: true, serverSideVerificationOptions: { userId: ACCOUNT } });
    expect(mockSdk.setPublisherFirstPartyIdEnabled).toHaveBeenCalledWith(false);
    mockAd.listeners.loaded();
    expect(mockAd.show).toHaveBeenCalled();
    mockAd.listeners.earned();
    mockAd.listeners.closed();
    expect(await out).toBe("completed");
  });
  it("closed early: closed. No ad: unavailable. No consent: no ad is even asked for", async () => {
    let { out } = (await start())!;
    mockAd.listeners.loaded();
    mockAd.listeners.closed();
    expect(await out).toBe("closed");
    ({ out } = (await start())!);
    mockAd.listeners.error();
    expect(await out).toBe("unavailable");
    mockAd.load.mockClear();
    mockConsent.info.canRequestAds = false;
    ({ out } = (await start())!);
    expect(await out).toBe("unavailable");
    expect(mockAd.load).not.toHaveBeenCalled();
    mockConsent.info.canRequestAds = true;
  });
  it("the consent form can be opened again only where there is one", async () => {
    expect(await createAds()!.privacyOptions()).toBeNull();
    mockConsent.info.privacyOptionsRequirementStatus = "REQUIRED";
    expect(await createAds()!.privacyOptions()).toEqual(expect.any(Function));
  });
});

describe("purchases", () => {
  const make = () => {
    process.env.EXPO_PUBLIC_REVENUECAT_IOS = "appl_x";
    return createPurchases()!;
  };
  beforeEach(() => P().getOfferings.mockResolvedValue({ current: { monthly: { product: { priceString: "₺64,99" } } } }));
  it("no key, or the Test Store's key in a store build: no subscription", () => {
    expect(purchaseKey({ dev: false }, "ios")).toBeNull();
    expect(purchaseKey({ dev: false, ios: "test_abc" }, "ios")).toBeNull();
    expect(purchaseKey({ dev: true, ios: "test_abc" }, "ios")).toBe("test_abc");
    expect(purchaseKey({ dev: false, android: "goog_abc" }, "android")).toBe("goog_abc");
  });
  it("the price is the store's; the account is the hash, never an e-mail", async () => {
    expect(await make().offer(ACCOUNT)).toEqual({ price: "₺64,99", period: "month" });
    expect(P().configure).toHaveBeenCalledWith({ apiKey: "appl_x", appUserID: ACCOUNT });
    P().getOfferings.mockResolvedValue({ current: null });
    expect(await make().offer(ACCOUNT)).toBeNull();
  });
  it.each([
    [{ userCancelled: true, code: "1" }, "cancelled"],
    [{ code: "20" }, "pending"],
    [{ code: "2" }, "failed"],
  ])("%o is %s", async (error, outcome) => {
    const p = make();
    await p.offer(ACCOUNT);
    P().purchasePackage.mockRejectedValue(error);
    expect(await p.buy(ACCOUNT)).toBe(outcome);
  });
  it("bought; bought before on another phone; restored; nothing to restore", async () => {
    const p = make();
    await p.offer(ACCOUNT);
    P().purchasePackage.mockResolvedValue({});
    expect(await p.buy(ACCOUNT)).toBe("purchased");
    P().purchasePackage.mockRejectedValue({ code: "6" });
    P().restorePurchases.mockResolvedValue({ activeSubscriptions: ["aylik"] });
    expect(await p.buy(ACCOUNT)).toBe("purchased");
    expect(await p.restore(ACCOUNT)).toBe("restored");
    P().restorePurchases.mockResolvedValue({ activeSubscriptions: [] });
    expect(await p.restore(ACCOUNT)).toBe("none");
  });
  it("managing opens the store's own page", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    await make().manage();
    expect(open).toHaveBeenCalledWith("https://apps.apple.com/account/subscriptions");
    expect(manageUrl("android", ANDROID_PACKAGE)).toContain(appJson.expo.android.package);
  });
});

describe("the app's settings", () => {
  const ads = () => (appJson.expo.plugins as unknown[]).find((p) => Array.isArray(p) && p[0] === "react-native-google-mobile-ads") as [string, Record<string, unknown>];
  const config = () => (require("../app.config.js") as (x: { config: unknown }) => { plugins: unknown[] })({ config: JSON.parse(JSON.stringify(appJson.expo)) });
  it("only Google's sample app ids are in git, and there is no tracking prompt or advertising id", () => {
    expect([ads()[1].iosAppId, ads()[1].androidAppId].every((x) => String(x).startsWith(GOOGLE_TEST))).toBe(true);
    expect(JSON.stringify(appJson)).not.toMatch(/NSUserTrackingUsageDescription|userTrackingUsageDescription|ca-app-pub-(?!3940256099942544)/);
    expect(appJson.expo.android.blockedPermissions).toContain("com.google.android.gms.permission.AD_ID");
    expect(appJson.expo.ios.privacyManifests.NSPrivacyTracking).toBe(false);
  });
  it("store builds bring their own; a unit without its app id stops the build", () => {
    process.env.ADMOB_APP_ID_IOS = "ca-app-pub-1~2";
    expect(JSON.stringify(config().plugins)).toContain("ca-app-pub-1~2");
    process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID = "ca-app-pub-1/3";
    expect(config).toThrow(/ADMOB_APP_ID_ANDROID/);
    delete process.env.ADMOB_APP_ID_IOS;
    delete process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID;
  });
});
