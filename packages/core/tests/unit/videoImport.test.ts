import { describe, expect, it, vi } from "vitest";
import { isoSeconds } from "../../src/domain/import/adapters/youtube";
import { videoIdOf } from "../../src/domain/import/detect";
import { aiCostUsd, ALL_OFF, effectiveSwitches, markMissingAmounts, usableRecipe, videoCostCeiling } from "../../src/domain/import/videoImport";
import type { ImportedRecipe } from "../../src/domain/import/types";
import { incomeByCategory, parseLedgerCsv } from "../../src/domain/ledger";
import { createVideoImportClient, offersFor } from "../../src/services/videoImport";

const recipe = (n: number, steps = 1): ImportedRecipe => ({ name: "x", servings: null, role: null, totalMinutes: null, prep: [], ingredients: Array.from({ length: n }, (_, i) => ({ amount: i ? 1 : null, unit: i ? "adet" as const : null, item: `m${i}`, side: null, note: null })), steps: Array.from({ length: steps }, () => ({ text: "Pişir.", minutes: null })) });

describe("rules", () => {
  it("treats anything unclear as off, and video reading as off on its own", () => {
    for (const x of [null, undefined, "yes", 1, {}, { rewardedAds: "true" }, { videoAnalysis: true }]) expect(effectiveSwitches(x)).toEqual(ALL_OFF);
    expect(effectiveSwitches({ videoAnalysis: true, subscription: true })).toEqual({ videoAnalysis: true, subscription: true, rewardedAds: false });
  });
  it("a build without a provider offers nothing, whatever the server says", () => {
    const on = { videoAnalysis: true, rewardedAds: true, subscription: true };
    expect(offersFor(on, { ads: false, purchases: false }).on).toBe(false);
    expect(offersFor(on, { ads: true, purchases: false })).toEqual({ ads: true, subscription: false, on: true });
    expect(offersFor(ALL_OFF, { ads: true, purchases: true }).on).toBe(false);
  });
  it("a recipe is two ingredients and a step", () => {
    expect([usableRecipe(recipe(2)), usableRecipe(recipe(1)), usableRecipe(recipe(2, 0)), usableRecipe(null)]).toEqual([true, false, false, false]);
  });
  it("marks a missing amount once and never fills it", () => {
    const r = markMissingAmounts(markMissingAmounts(recipe(2), "yok"), "yok");
    expect(r.ingredients.map((i) => [i.amount, i.note])).toEqual([[null, "yok"], [1, null]]);
  });
  it("knows videos by their own number", () => {
    expect(["https://youtu.be/abcdefghijk?si=1", "https://www.youtube.com/shorts/abcdefghijk", "https://m.youtube.com/watch?v=abcdefghijk&t=5"].map(videoIdOf)).toEqual(Array(3).fill("abcdefghijk"));
    expect(["https://www.instagram.com/usta/reel/ABC_1-2/?igsh=1", "https://www.tiktok.com/@a/video/7312345678901234567", "https://vm.tiktok.com/ZM1/", "https://yemek.com/x"].map(videoIdOf)).toEqual(["ABC_1-2", "7312345678901234567", null, null]);
    expect(["PT3M1S", "PT58S", "PT1H", "P0D", "x", null].map(isoSeconds)).toEqual([181, 58, 3600, 0, null, null]);
  });
  it("counts cost at list price, and an unknown model as a dear one", () => {
    expect(aiCostUsd({ model: "gemini-3.1-flash-lite", inputTokens: 1_000_000, audioTokens: 1_000_000, outputTokens: 1_000_000 })).toBe(2.25);
    expect(aiCostUsd({ model: "new", inputTokens: 1000, audioTokens: 0, outputTokens: 0 })).toBeGreaterThan(aiCostUsd({ model: "gemini-3.5-flash-lite", inputTokens: 1000, audioTokens: 0, outputTokens: 0 }));
    // Three minutes stay under two cents, and a longer number doesn't raise it.
    expect(videoCostCeiling("gemini-3.1-flash-lite", 180, 4096)).toBeLessThan(0.02);
    expect(videoCostCeiling("gemini-3.1-flash-lite", 9999, 4096)).toBe(videoCostCeiling("gemini-3.1-flash-lite", 180, 4096));
  });
  it("splits income into ads and subscriptions; old files keep their keys", () => {
    const head = "date,platform,item,type,gross,net,currency";
    const old = parseLedgerCsv(`${head}\n2027-01-02,ios,a,sale,1,1,TRY`).rows[0];
    expect(old).not.toHaveProperty("category");
    expect(old.externalId).toBe("2027-01-02|ios|a|sale|1|1|TRY#1");
    const { rows, errors } = parseLedgerCsv(`${head},category\n2027-01-02,ios,a,sale,10,7,TRY,ads\n2027-01-02,ios,b,sale,50,35,TRY,Subscription\n2027-01-02,ios,c,refund,50,35,TRY,subscription\n2027-01-02,ios,d,sale,5,5,TRY,`);
    expect(errors).toEqual([]);
    expect(incomeByCategory(rows).map((x) => [x.category, x.totals.map((t) => t.net)])).toEqual([["ads", [7]], ["subscription", [0]]]);
    expect(parseLedgerCsv(`${head},category\n2027-01-02,ios,a,sale,1,1,TRY,tips`).errors).toEqual([{ line: 2, field: "category" }]);
  });
});

describe("the phone's side", () => {
  const setup = (answers: unknown[]) => {
    const saved = new Map<string, string>();
    const store = { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) };
    const sent: Record<string, string>[] = [];
    let n = 0;
    const fetch = vi.fn(async (url: string, init: { body?: string }) => {
      if (init.body) sent.push(JSON.parse(init.body));
      const a = answers.length > 1 ? answers.shift() : answers[0];
      if (a instanceof Error) throw a;
      return { ok: true, status: 200, json: async () => a };
    });
    const make = () => createVideoImportClient({ store, fetch, uuid: () => `id-${++n}`, sleep: async () => {} });
    return { client: make(), again: make, sent, fetch };
  };
  const o = { locale: "tr" as const, ai: true };

  it("no server, no answer, nonsense: off", async () => {
    for (const a of [new Error("net"), "x", { rewardedAds: 1 }]) expect(await setup([a]).client.options()).toEqual(ALL_OFF);
  });
  it("keeps one number per installation and per link, also after a restart", async () => {
    const s = setup([{ state: "done", route: "video", result: {} }]);
    await s.client.extract("https://a", o);
    await s.again().extract("https://a", o);
    await s.client.extract("https://b", o);
    expect(new Set(s.sent.map((x) => x.install)).size).toBe(1);
    expect(s.sent[0].request).toBe(s.sent[1].request);
    expect(s.sent[2].request).not.toBe(s.sent[0].request);
  });
  it("offline after the ad: says so and remembers the link", async () => {
    const s = setup([new Error("net")]);
    expect(await s.client.extract("https://a", o)).toEqual({ state: "offline" });
    expect(s.again().open()).toBe("https://a");
  });
  it("waits for a request that is still running instead of starting another", async () => {
    const s = setup([{ state: "busy" }, { state: "busy" }, { state: "done", route: "cache", result: {} }]);
    expect((await s.client.extract("https://a", o)).state).toBe("done");
    expect(new Set(s.sent.map((x) => x.request)).size).toBe(1);
    expect(s.client.open()).toBeNull();
  });
  it("waits for the credit to arrive, and gives up calmly", async () => {
    const no = { state: "status", rights: { credits: 0 } };
    expect(await setup([no, no, { state: "status", rights: { credits: 1 } }]).client.waitFor((r) => r.credits > 0)).toMatchObject({ credits: 1 });
    expect(await setup([no]).client.waitFor((r) => r.credits > 0)).toBeNull();
  });
});
