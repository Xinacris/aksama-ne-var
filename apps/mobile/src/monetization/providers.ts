import type { AdProvider, PurchaseProvider } from "@anv/core/services/monetization";

/**
 * What this build can offer for "recipe from a video". Null: this build has no ad and no purchase library,
 * so nothing about ads or prices can ever show, whatever the server's switches say. The real ones are on
 * the branch `monetization/native`. No fake may be put here: tests replace this module (tests/fakes.ts).
 */
export const adProvider: AdProvider | null = null;
export const purchaseProvider: PurchaseProvider | null = null;
