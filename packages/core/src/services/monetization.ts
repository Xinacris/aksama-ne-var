/**
 * The two ways to pay for a recipe from a video, as the screens see them. The real ones wrap native
 * libraries (branch `monetization/native`); a build without them has null, and then nothing about ads or
 * prices is ever shown. Fakes exist only under tests/.
 */
export type AdOutcome =
  /** Watched to the end. The credit itself comes from the ad network's signed message to the server. */
  | "completed"
  /** Closed early: no credit. */
  | "closed"
  /** No ad to show right now. */
  | "unavailable";

export interface AdProvider {
  /** Shows one rewarded ad. `account` travels in the ad network's message to the server. */
  showRewarded(account: string): Promise<AdOutcome>;
  /** The consent form again, for Ayarlar. Null where the law asks for none. */
  privacyOptions(): Promise<(() => Promise<void>) | null>;
}

/** Exactly what the store says; no price is written in our code. */
export interface SubscriptionOffer {
  /** With currency, in the store's own words ("₺50,00"). */
  price: string;
  /** Only a monthly subscription is offered. */
  period: "month";
}

export interface PurchaseProvider {
  /** Null when the store has nothing to sell here. */
  offer(account: string): Promise<SubscriptionOffer | null>;
  buy(account: string): Promise<"purchased" | "cancelled" | "pending" | "failed">;
  /** Satın alımları geri yükle. */
  restore(account: string): Promise<"restored" | "none" | "failed">;
  /** The store's own page, where cancelling is one tap. */
  manage(): Promise<void>;
}
