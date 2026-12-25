import type { AdOutcome, AdProvider, PurchaseProvider, SubscriptionOffer } from "@anv/core/services/monetization";

/**
 * Stand-ins for the ad network, the store and our server. They live under tests/ and get into a screen only
 * by jest.mock("@/monetization/providers"); a build can't contain them (tests/noFakes.test.ts).
 */
export const world = {
  options: { videoAnalysis: true, rewardedAds: true, subscription: true } as Record<string, boolean>,
  credits: 0,
  subscribed: false,
  ad: "completed" as AdOutcome,
  /** The ad network's message to the server gets lost or late. */
  callbackArrives: true,
  purchase: "purchased" as "purchased" | "cancelled" | "pending" | "failed",
  restore: "restored" as "restored" | "none" | "failed",
  offer: { price: "₺50,00", period: "month" } as SubscriptionOffer | null,
  offline: false,
  /** What check answers instead of ready / choice. */
  check: null as object | null,
  extract: null as object | null,
  calls: [] as { path: string; body: Record<string, unknown> }[],
};
const START = JSON.stringify(world);
export function resetWorld() {
  Object.assign(world, JSON.parse(START));
}

export const ads: AdProvider & { showRewarded: jest.Mock } = {
  showRewarded: jest.fn(async () => {
    if (world.ad === "completed" && world.callbackArrives) world.credits++;
    return world.ad;
  }),
  privacyOptions: async () => null,
};
export const purchases: PurchaseProvider & { buy: jest.Mock; restore: jest.Mock; manage: jest.Mock } = {
  offer: async () => world.offer,
  buy: jest.fn(async () => {
    if (world.purchase === "purchased") world.subscribed = true;
    return world.purchase;
  }),
  restore: jest.fn(async () => {
    if (world.restore === "restored") world.subscribed = true;
    return world.restore;
  }),
  manage: jest.fn(async () => {}),
};

export const VIDEO = "https://www.youtube.com/shorts/abcdefghijk";
const source = { platform: "youtube", url: VIDEO, author: "Usta", title: "Menemen", thumbnailUrl: null, needsPaste: false, hasText: true };
export const RESULT = {
  source,
  draft: {
    name: "Tava menemen", servings: 2, role: "ana", totalMinutes: null, prep: [],
    ingredients: [{ amount: 4, unit: "adet", item: "domates", side: "pazar", note: null }, { amount: null, unit: null, item: "tuz", side: "market", note: "miktar belirtilmemiş" }],
    steps: [{ text: "Domatesi pişir.", minutes: null }],
  },
  path: "llm", provider: "gemini", needsPaste: false, message: null,
};
const rights = () => ({ account: "a".repeat(64), credits: world.credits, subscribed: world.subscribed, videosLeft: 99, videoLimit: 100 });

export const serverFetch = jest.fn(async (url: string, init?: { body?: string }) => {
  const path = url.replace(/^https?:\/\/[^/]+/, "");
  const body = init?.body ? JSON.parse(init.body) : {};
  world.calls.push({ path, body });
  if (world.offline) throw new TypeError("Network request failed");
  const send = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { "content-type": "application/json" } });
  if (path === "/api/import/options") return send(world.options);
  if (path === "/api/translate") return send({ available: false });
  if (path === "/api/import") return send({ ...RESULT, draft: { ...RESULT.draft, name: "Ücretsiz menemen" } });
  if (path !== "/api/import/video") throw new Error(path);
  const looked = { ...RESULT, draft: null };
  const covered = world.subscribed || world.credits > 0;
  if (body.op === "status") return send({ state: "status", rights: rights() });
  if (body.op === "check") return send(world.check ?? { state: covered ? "ready" : "choice", result: looked, rights: rights(), message: null });
  if (world.extract) return send({ ...world.extract, rights: rights() });
  if (!covered) return send({ state: "choice", result: looked, rights: rights() });
  if (!world.subscribed) world.credits--;
  return send({ state: "done", route: "video", result: RESULT, rights: rights() });
});
