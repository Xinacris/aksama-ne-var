import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { qualityProblems } from "@anv/core/recipes/quality";
import type { CatalogRecipe } from "@anv/core/recipes/schema";
import { copiedText, shapeDraft, writeDraft } from "@/server/admin/draft";
import { handleAdmin, type AdminDeps } from "@/server/admin/handler";
import { DailyLimiter } from "@/server/import/rateLimit";
import { createCatalogHandler } from "@/server/public/catalog";
import { contentHash, handleSuggestions } from "@/server/public/suggestions";

const KEY = "k".repeat(40);
const ENV = { SUPABASE_URL: "https://db.test", SUPABASE_ANON_KEY: "anon", ADMIN_LOGIN_KEY: KEY };
const HASH = "a".repeat(64);
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const dish = (JSON.parse(readFileSync(path.join(__dirname, "../../../../packages/core/data/recipes/turkish/main-1.json"), "utf8")) as CatalogRecipe[]).find((r) => !qualityProblems(r).length)!;
const recipe = { ...dish, id: ID, slug: "yeni-yemek", title: { tr: "Yepyeni yemek", en: "Brand new dish" } };
const suggested = { name: "Teyze böreği", lang: "tr", course: "ana", servings: 4, prepMinutes: 10, cookMinutes: 20, ingredients: [{ name: "Un", quantity: 200, unit: "g" }], steps: ["Unu ele, suyu azar azar ekleyip yumuşak bir hamur olana kadar yoğur."] };

let calls: { method: string; path: string; token: string; body: unknown }[];
/** The database: token "owner" is the owner, "user" is a signed-in person who isn't. */
let tables: Record<string, unknown>;
let down: boolean;
const db = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const u = new URL(String(input));
  const token = String(new Headers(init?.headers).get("authorization")).replace("Bearer ", "");
  const body = init?.body ? JSON.parse(String(init.body)) : undefined;
  calls.push({ method: init?.method ?? "GET", path: u.pathname, token, body });
  const out = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
  if (u.pathname === "/auth/v1/token") return body.password === "right" ? out({ access_token: body.email.startsWith("owner") ? "owner" : "user", refresh_token: "r", expires_in: 3600 }) : out({ code: "invalid_credentials" }, 400);
  if (u.pathname === "/auth/v1/logout") return new Response(null, { status: 204 });
  if (u.pathname.endsWith("/is_app_owner")) return out(token === "owner");
  if (down) return out({ code: "57P03" }, 503);
  if (token !== "owner") return out([]);
  if (init?.method === "GET") return out(tables[u.pathname.split("/").pop()!] ?? []);
  if (init?.method === "POST") return out(Array.isArray(body) ? body.map((_, i) => ({ id: i })) : [body], 201);
  return new Response(null, { status: 204 });
}) as typeof fetch;

const deps = (p: Partial<AdminDeps> = {}): AdminDeps => ({ env: ENV, fetch: db, providers: [], attempts: new DailyLimiter(3), now: () => new Date("2026-12-25T10:00:00Z"), uuid: () => ID, ...p });
const call = (method: string, p: string, o: { token?: string; body?: unknown; origin?: string | null; deps?: AdminDeps } = {}) =>
  handleAdmin(
    new Request(`https://app.test/admin/api/${p}`, {
      method,
      headers: { host: "app.test", ...(o.origin === null ? {} : { origin: o.origin ?? "https://app.test" }), ...(o.token ? { cookie: `x=1; anv_admin=${o.token}` } : {}) },
      ...(method === "GET" ? {} : { body: JSON.stringify(o.body ?? {}) }),
    }),
    p.split("/"),
    o.deps ?? deps(),
  );
const save = (p: object = {}) => ({ id: ID, recipe, scaling: null, action: "now", publishAt: null, sourceUrl: null, suggestionHash: null, ...p });

beforeEach(() => {
  calls = [];
  tables = {};
  down = false;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const ROUTES: [string, string, unknown?][] = [
  ["GET", "ledger"],
  ["POST", "ledger", { date: "2027-01-01", platform: "ios", item: "x", type: "expense", gross: 1, net: 1, currency: "USD" }],
  ["POST", "ledger/csv", { text: "date,platform,item,type,gross,net,currency\n2027-01-01,ios,x,sale,1,1,TRY" }],
  ["DELETE", `ledger/${ID}`],
  ["GET", "suggestions"],
  ["POST", "suggestions/status", { hash: HASH, status: "dismissed" }],
  ["POST", "suggestions/draft", { hash: HASH }],
  ["GET", "catalog"],
  ["POST", "catalog", save()],
  ["DELETE", `catalog/${ID}`],
  ["POST", "logout"],
  ["GET", "anything"],
];

describe("who gets in", () => {
  it.each(ROUTES)("%s %s is missing for everyone but the owner", async (method, p, body) => {
    tables = { ledger_entries: [{ id: ID, item: "LEAK" }], recipe_suggestions: [{ content_hash: HASH, recipe: suggested }], catalog_additions: [{ id: ID, recipe }] };
    for (const token of [undefined, "user", "forged"]) {
      const r = await call(method, p, { token, body });
      expect([r.status, await r.json()]).toEqual([404, { error: "not_found" }]);
    }
    // Not one query beyond the owner question was sent.
    expect(calls.every((c) => c.path.endsWith("/is_app_owner"))).toBe(true);
  });
  it("refuses changes that come from another site", async () => {
    for (const origin of ["https://evil.test", null, "null"]) expect((await call("POST", "ledger", { token: "owner", origin, body: ROUTES[1][2] })).status).toBe(404);
    expect(calls).toEqual([]);
  });
  it("is missing altogether when no database is set up", async () => expect((await call("GET", "ledger", { token: "owner", deps: deps({ env: {} }) })).status).toBe(404));
  it("lets nobody in when the owner question can't be answered", async () => {
    const broken = (async () => Promise.reject(new Error("net"))) as unknown as typeof fetch;
    expect((await call("GET", "ledger", { token: "owner", deps: deps({ fetch: broken }) })).status).toBe(404);
  });
});

describe("signing in", () => {
  const login = (p: object = {}, d = deps()) => call("POST", "login", { body: { key: KEY, email: "owner@x.test", password: "right", ...p }, deps: d });
  it("gives the owner cookies no script or other site can use", async () => {
    const r = await login();
    expect(r.status).toBe(200);
    const cookies = r.headers.getSetCookie();
    expect(cookies.length).toBe(2);
    for (const c of cookies) for (const f of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/admin"]) expect(c).toContain(f);
    expect(await r.text()).toBe('{"ok":true}');
  });
  it("answers a wrong key like a missing page, without asking the database", async () => {
    expect((await login({ key: "x".repeat(40) })).status).toBe(404);
    expect((await login({}, deps({ env: { ...ENV, ADMIN_LOGIN_KEY: "" } }))).status).toBe(404);
    expect(calls).toEqual([]);
  });
  it("tells a wrong password and a non-owner the same thing, and signs the latter out", async () => {
    const a = await login({ password: "no" });
    const b = await login({ email: "user@x.test" });
    expect([a.status, await a.json(), b.status, await b.json()]).toEqual([401, { error: "wrong" }, 401, { error: "wrong" }]);
    expect(b.headers.getSetCookie()).toEqual([]);
    expect(calls.at(-1)!.path).toBe("/auth/v1/logout");
  });
  it("stops after too many attempts", async () => {
    const d = deps();
    for (let i = 0; i < 3; i++) await login({ password: "no" }, d);
    expect((await login({}, d)).status).toBe(429);
  });
});

describe("suggestions", () => {
  it("groups the same recipe with a count and says nothing about who", async () => {
    const row = (p: object) => ({ content_hash: HASH, recipe: suggested, source_url: null, status: "new", created_at: "2026-12-24T10:11:12Z", token_hash: "TOKEN", user_id: "USER", ...p });
    tables = { recipe_suggestions: [row({ source_url: "https://example.com/a" }), row({}), row({ content_hash: "b".repeat(64), recipe: { ...suggested, author: "AYŞE", note: "NOTE" } })] };
    const r = await call("GET", "suggestions", { token: "owner" });
    const text = await r.text();
    const { items } = JSON.parse(text);
    // A row with fields we never collect isn't shown at all.
    expect(items).toEqual([{ hash: HASH, recipe: suggested, sourceUrl: "https://example.com/a", status: "new", count: 2, date: "2026-12-24" }]);
    for (const x of ["TOKEN", "USER", "AYŞE", "NOTE", "10:11"]) expect(text).not.toContain(x);
    expect(calls.at(-1)!.token).toBe("owner");
  });
  it("carries on by hand without an AI key, and says when it was withdrawn", async () => {
    expect((await call("POST", "suggestions/draft", { token: "owner", body: { hash: HASH } })).status).toBe(410);
    tables = { recipe_suggestions: [{ content_hash: HASH, recipe: suggested, status: "new", created_at: "2026-12-24" }] };
    expect(await (await call("POST", "suggestions/draft", { token: "owner", body: { hash: HASH } })).json()).toEqual({ draft: null, reason: "no_ai" });
  });
  it("drafts in our own words: identity fields are ours, copied sentences are named", async () => {
    const content: Partial<CatalogRecipe> & Pick<CatalogRecipe, "steps"> = { ...recipe };
    for (const k of ["id", "slug", "source", "version", "leftover"] as const) delete content[k];
    const copy = { ...content, steps: [{ text: { tr: suggested.steps[0], en: "Knead." } }, ...content.steps.slice(1)] };
    const answers: unknown[] = [copy, { ...content, id: "evil", source: "stolen" }];
    const run = vi.fn(async () => answers.shift());
    const out = await writeDraft(suggested as never, [{ name: "gemini", call: run, run }], ID, AbortSignal.timeout(1000));
    expect(run).toHaveBeenCalledTimes(2);
    expect(out).toMatchObject({ problems: [], recipe: { id: ID, slug: "brand-new-dish", source: "curated-v1" } });
    expect(copiedText(shapeDraft(copy, ID)!, suggested as never)).toEqual(["steps.0: repeats the original wording"]);
  });
});

describe("publishing", () => {
  const post = (p: object, token = "owner") => call("POST", "catalog", { token, body: save(p) });
  const sent = () => calls.find((c) => c.method === "POST" && c.path.endsWith("/catalog_additions"))?.body as Record<string, unknown> | undefined;
  it("publishes now, or on a future day", async () => {
    expect((await post({})).status).toBe(200);
    expect(sent()).toMatchObject({ status: "published", publish_at: "2026-12-25T10:00:00.000Z" });
    calls = [];
    expect((await post({ action: "schedule", publishAt: "2026-12-28T03:00:00.000Z" })).status).toBe(200);
    expect(sent()).toMatchObject({ status: "scheduled", publish_at: "2026-12-28T03:00:00.000Z" });
    expect((await post({ action: "schedule", publishAt: "2026-12-01T03:00:00.000Z" })).status).toBe(422);
  });
  it("keeps an unfinished draft but won't publish it", async () => {
    const bad = { ...recipe, title: { tr: "Yarım", en: "" } };
    const r = await post({ recipe: bad });
    expect([r.status, sent()]).toEqual([422, undefined]);
    expect((await r.json()).problems.length).toBeGreaterThan(0);
    const d = await post({ recipe: bad, action: "draft" });
    expect([d.status, sent()!.status, sent()!.publish_at]).toEqual([200, "draft", null]);
  });
  it("won't publish the suggester's own sentences, and marks the suggestion added when it does publish", async () => {
    tables = { recipe_suggestions: [{ recipe: suggested }] };
    const copy = { ...recipe, steps: [{ text: { tr: suggested.steps[0], en: "Knead." } }, ...recipe.steps.slice(1)] };
    expect((await (await post({ recipe: copy, suggestionHash: HASH })).json()).problems).toContain("steps.0: repeats the original wording");
    expect((await post({ suggestionHash: HASH })).status).toBe(200);
    expect(calls.at(-1)).toMatchObject({ method: "PATCH", body: { status: "added" } });
  });
  it("keeps hand-written guidance, and won't publish it half done", async () => {
    const guidance = { hash: "0".repeat(16), tr: { equipment: ["Tava"], prep: [], steps: [] }, en: { equipment: ["Pan"], prep: [], steps: [] } };
    const r = await post({ guidance });
    expect(r.status).toBe(422);
    expect((await r.json()).problems.some((p: string) => p.startsWith("guidance "))).toBe(true);
    expect((await post({ guidance, action: "draft" })).status).toBe(200);
    expect(sent()!.guidance).toEqual(guidance);
  });
  it("won't start from a suggestion that was withdrawn meanwhile", async () => expect((await post({ suggestionHash: HASH })).status).toBe(410));
  it("says the database is down and leaves the draft with the owner", async () => {
    down = true;
    expect((await post({})).status).toBe(503);
  });
});

describe("the ledger", () => {
  it("adds, imports and reads", async () => {
    expect((await call("POST", "ledger", { token: "owner", body: ROUTES[1][2] })).status).toBe(201);
    expect(await (await call("POST", "ledger/csv", { token: "owner", body: ROUTES[2][2] })).json()).toEqual({ added: 1, skipped: 0 });
    expect((await call("POST", "ledger", { token: "owner", body: { ...(ROUTES[1][2] as object), currency: "dollars" } })).status).toBe(400);
    expect((await call("POST", "ledger/csv", { token: "owner", body: { text: "nope" } })).status).toBe(400);
  });
});

describe("POST /api/suggestions", () => {
  const TOKEN = "11111111-1111-4111-8111-111111111111";
  const send = (method: string, body: unknown, d: object = {}) =>
    handleSuggestions(new Request("https://app.test/api/suggestions", { method, headers: { "x-forwarded-for": "9.9.9.9" }, ...(method === "GET" ? {} : { body: JSON.stringify(body) }) }), {
      env: ENV,
      fetch: (async (u: RequestInfo | URL, i?: RequestInit) => {
        calls.push({ method: "POST", path: new URL(String(u)).pathname, token: "", body: JSON.parse(String(i!.body)) });
        return new Response("true");
      }) as typeof fetch,
      perAddress: new DailyLimiter(2),
      total: new DailyLimiter(9),
      ...d,
    });
  const ok = { token: TOKEN, recipe: suggested, sourceUrl: null };
  it("stores the recipe and a fingerprint of the token, no address", async () => {
    expect((await send("POST", ok)).status).toBe(201);
    const text = JSON.stringify(calls);
    expect(calls[0].path).toContain("submit_suggestion");
    for (const x of [TOKEN, "9.9.9.9"]) expect(text).not.toContain(x);
    calls = [];
    expect((await send("DELETE", { token: TOKEN })).status).toBe(200);
    expect(calls[0].path).toContain("withdraw_suggestions");
  });
  it("refuses anything beyond the recipe", async () => {
    for (const bad of [{ ...ok, email: "a@b.c" }, { ...ok, recipe: { ...suggested, author: "x" } }, { ...ok, token: "1" }, { ...ok, recipe: { ...suggested, steps: ["x".repeat(40_000)] } }]) expect((await send("POST", bad)).status).toBe(400);
    expect(calls).toEqual([]);
  });
  it("limits how many one address can send, and is off without a database", async () => {
    const perAddress = new DailyLimiter(2);
    const codes = [];
    for (let i = 0; i < 3; i++) codes.push((await send("POST", ok, { perAddress })).status);
    expect(codes).toEqual([201, 201, 429]);
    expect(await (await send("GET", null, { env: {} })).json()).toEqual({ available: false });
    expect((await send("POST", ok, { env: {} })).status).toBe(503);
  });
  it("counts the same dish once, however it is spelled", () => {
    const h = (p: object, sourceUrl: string | null = null) => contentHash({ recipe: { ...suggested, ...p } as never, sourceUrl });
    expect(h({ name: "TEYZE BÖREĞİ" })).toBe(h({}));
    expect(h({ steps: ["Başka."] })).not.toBe(h({}));
    expect(h({ steps: ["Başka."] }, "https://x.test/p/1")).toBe(h({}, "https://x.test/p/1"));
  });
});

describe("GET /api/catalog", () => {
  it("adds hand-written guidance to its recipe, and goes out without it when that can't be read", async () => {
    const answer = (guidance: () => Response) => vi.fn(async (url: string) => (String(url).endsWith("/published_guidance") ? guidance() : new Response(JSON.stringify([{ recipe, scaling: null }]))));
    const ask = async (g: () => Response) => (await (await createCatalogHandler({ env: () => ENV, fetch: answer(g) as unknown as typeof fetch, now: () => 0 })()).json()).recipes;
    expect(await ask(() => new Response(JSON.stringify([{ id: recipe.id, guidance: { hash: "x" } }])))).toEqual([{ recipe, scaling: null, guidance: { hash: "x" } }]);
    expect(await ask(() => new Response("x", { status: 404 }))).toEqual([{ recipe, scaling: null }]);
  });
  it("returns what is out, asks at most every ten seconds, and falls back to its last answer", async () => {
    let now = 0;
    let fail = false;
    const rounds = () => fetchFn.mock.calls.filter(([url]) => String(url).endsWith("/published_catalog")).length;
    const fetchFn = vi.fn(async (...[]: [string]) => (fail ? new Response("x", { status: 500 }) : new Response(JSON.stringify([{ recipe, scaling: null, publish_at: "x", source_url: "SECRET" }]))));
    const get = createCatalogHandler({ env: () => ENV, fetch: fetchFn as unknown as typeof fetch, now: () => now });
    const first = await (await get()).text();
    expect(first).not.toContain("SECRET");
    expect(JSON.parse(first).recipes.length).toBe(1);
    await get();
    expect(rounds()).toBe(1);
    expect(fetchFn).toHaveBeenCalledTimes(2); // the recipes and their guidance
    now = 61_000;
    fail = true;
    expect(await (await get()).text()).toBe(first);
    expect(rounds()).toBe(2);
    expect(await (await createCatalogHandler({ env: () => ({}), fetch: fetchFn as unknown as typeof fetch, now: () => 0 })()).json()).toEqual({ recipes: null });
  });
});
