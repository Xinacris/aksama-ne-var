import { Linking, Platform } from "react-native";
import Purchases, { PURCHASES_ERROR_CODE, type CustomerInfo, type PurchasesPackage } from "react-native-purchases";
import type { PurchaseProvider } from "@anv/core/services/monetization";

/** The store's own page of subscriptions, where cancelling is one tap. */
export const manageUrl = (os: string, androidPackage: string) =>
  os === "ios" ? "https://apps.apple.com/account/subscriptions" : `https://play.google.com/store/account/subscriptions?package=${androidPackage}`;
export const ANDROID_PACKAGE = "tr.mustafalieren.aksamanevar";

/** Public SDK key of RevenueCat; its Test Store key ("test_…") sells nothing and is refused in a store build. */
export function purchaseKey(env: { dev: boolean; ios?: string; android?: string }, os: string = Platform.OS): string | null {
  const key = (os === "ios" ? env.ios : env.android)?.trim();
  if (!key || (!env.dev && key.startsWith("test_"))) return null;
  return key;
}

/** App Store / Google Play through RevenueCat. The subscription counts only once its signed message reached our server. */
export function createPurchases(): PurchaseProvider | null {
  const apiKey = purchaseKey({ dev: __DEV__, ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS, android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID });
  if (!apiKey) return null;
  let who: string | null = null;
  let monthly: PurchasesPackage | null = null;

  /** Starts with the first look at the subscription; the account is the hash our server knows. */
  async function start(account: string) {
    if (who === account) return;
    if (who === null) Purchases.configure({ apiKey: apiKey!, appUserID: account });
    else await Purchases.logIn(account);
    who = account;
  }
  const active = (c: CustomerInfo) => c.activeSubscriptions.length > 0;

  return {
    async offer(account) {
      await start(account);
      monthly = (await Purchases.getOfferings()).current?.monthly ?? null;
      return monthly ? { price: monthly.product.priceString, period: "month" } : null;
    },
    async buy(account) {
      await start(account);
      if (!monthly) return "failed";
      try {
        await Purchases.purchasePackage(monthly);
        return "purchased";
      } catch (e) {
        const { code, userCancelled } = e as { code?: string; userCancelled?: boolean | null };
        if (userCancelled || code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return "cancelled";
        if (code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return "pending";
        // Already subscribed with this store account, perhaps on another phone: bring it here.
        if (code === PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR) return active(await Purchases.restorePurchases()) ? "purchased" : "failed";
        return "failed";
      }
    },
    async restore(account) {
      await start(account);
      return active(await Purchases.restorePurchases()) ? "restored" : "none";
    },
    async manage() {
      await Linking.openURL(manageUrl(Platform.OS, ANDROID_PACKAGE));
    },
  };
}
