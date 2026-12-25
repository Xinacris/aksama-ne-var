import { beforeEach, describe, expect, it } from "vitest";
import type { Recipe } from "../../src/data/models";
import { memoryStore } from "../../src/data/storage";
import { catalogRecipes } from "../../src/recipes/catalog";
import { cleanSourceUrl, createSuggestionClient, suggestionOf } from "../../src/services/suggestions";

const TOKEN = "11111111-1111-4111-8111-111111111111";
const own = (p: Partial<Recipe> = {}): Recipe => ({
  ...catalogRecipes[0],
  id: "r1",
  householdId: "hh-secret",
  createdBy: "user-secret",
  name: "Teyzemin gizli böreği",
  ...({ photo: "data:image/png;base64,PHOTO" } as object),
  sourceUrl: "https://www.instagram.com/reel/abc/?igsh=WHO",
  ingredients: [{ name: "Un", quantity: 200, unit: "g", side: "main", aisle: "kuru", note: "NOTE-secret" } as never],
  steps: ["Unu ele."],
  ...p,
});

let calls: { method: string; body: Record<string, unknown> | null }[];
let mode: "ok" | "offline" | "off";
const fetchFn = async (_url: string, init: { method: string; body?: string }) => {
  if (mode === "offline") throw new Error("offline");
  if (init.method === "GET") return { ok: true, status: 200, json: async () => ({ available: mode === "ok" }) };
  calls.push({ method: init.method, body: JSON.parse(init.body!) });
  return { ok: true, status: 201, json: async () => ({ ok: true }) };
};
const client = (store = memoryStore()) => createSuggestionClient({ store, fetch: fetchFn, uuid: () => TOKEN });
beforeEach(() => {
  calls = [];
  mode = "ok";
});

describe("what a suggestion holds", () => {
  it("is the recipe, and nothing about the person", () => {
    const text = JSON.stringify(suggestionOf(own()));
    expect(text).toContain("Unu ele.");
    for (const x of ["secret", "PHOTO", "igsh", "r1\""]) expect(text).not.toContain(x);
    expect(suggestionOf(own())!.sourceUrl).toBe("https://www.instagram.com/reel/abc/");
  });
  it("leaves out copies of our own recipes and catalog recipes", () => {
    expect(suggestionOf(own({ name: catalogRecipes[5].name }))).toBeNull();
    expect(suggestionOf(catalogRecipes[0])).toBeNull();
  });
  it("keeps only what a YouTube address needs", () => {
    expect(cleanSourceUrl("https://www.youtube.com/watch?v=abc&si=WHO")).toBe("https://www.youtube.com/watch?v=abc");
    expect(cleanSourceUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("consent", () => {
  it("asks on the first own recipe and sends nothing before a yes", async () => {
    const c = client();
    await c.recipeSaved(own());
    expect([c.isAsking(), calls.length]).toEqual([true, 0]);
    await c.setConsent(true);
    expect(c.isAsking()).toBe(false);
    expect(calls.map((x) => [x.method, x.body!.token])).toEqual([["POST", TOKEN]]);
  });
  it("a no sends nothing, ever, and isn't asked again", async () => {
    const store = memoryStore();
    const c = client(store);
    await c.recipeSaved(own());
    await c.setConsent(false);
    await c.recipeSaved(own({ name: "Başka börek" }));
    expect([c.isAsking(), calls.length]).toEqual([false, 0]);
    const again = client(store);
    await again.recipeSaved(own());
    expect([again.isAsking(), calls.length]).toEqual([false, 0]);
  });
  it("doesn't ask while suggestions can't be received", async () => {
    mode = "off";
    const c = client();
    await c.recipeSaved(own());
    expect(c.isAsking()).toBe(false);
  });
  it("keeps suggestions made offline and sends them later", async () => {
    const store = memoryStore();
    const c = client(store);
    await c.setConsent(true);
    mode = "offline";
    await c.recipeSaved(own());
    expect(calls).toEqual([]);
    mode = "ok";
    await client(store).flush();
    expect(calls.length).toBe(1);
  });
  it("withdraws, also after being offline, and drops what was waiting", async () => {
    const store = memoryStore();
    const c = client(store);
    await c.setConsent(true);
    mode = "offline";
    await c.recipeSaved(own());
    await c.setConsent(false);
    mode = "ok";
    await client(store).flush();
    expect(calls).toEqual([{ method: "DELETE", body: { token: TOKEN } }]);
    await client(store).flush();
    expect(calls.length).toBe(1);
  });
});
