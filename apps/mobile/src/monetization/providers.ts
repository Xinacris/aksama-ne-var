import type { AdProvider, PurchaseProvider } from "@anv/core/services/monetization";
import { createAds } from "./ads";
import { createPurchases } from "./purchases";

/**
 * What this build can offer for "recipe from a video". Null when its ids or keys are missing: then nothing
 * about ads or prices can show, whatever the server's switches say. No fake may be put here: tests replace
 * this module (tests/fakes.ts).
 */
export const adProvider: AdProvider | null = createAds();
export const purchaseProvider: PurchaseProvider | null = createPurchases();
