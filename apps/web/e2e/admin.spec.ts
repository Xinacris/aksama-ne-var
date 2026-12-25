import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { CatalogRecipe } from "../../../packages/core/src/recipes/schema";

/**
 * The owner's panel against a stand-in database on its own port (the same build, started with its own
 * environment). The database's own rules are tested in supabase/tests/admin_rls_scenarios.sql.
 */
const KEY = "e2e-key-".repeat(5);
const today = () => new Date().toISOString();
type Row = Record<string, unknown>;

let app: ChildProcess;
let db: Server;
let base: string;
let settings: Row;
let report: Row;
let rows: { ledger_entries: Row[]; recipe_suggestions: Row[]; catalog_additions: Row[] };

const dish = (JSON.parse(readFileSync(path.join(__dirname, "../../../packages/core/data/recipes/turkish/main-4.json"), "utf8")) as CatalogRecipe[]).at(-1)!;

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({}, info) => {
  const port = info.project.name === "mobile" ? 3190 : 3192;
  rows = { ledger_entries: [], recipe_suggestions: [], catalog_additions: [] };
  settings = { video_analysis: false, rewarded_ads: false, subscription: false, monthly_video_limit: 100, daily_ai_budget_usd: 1 };
  report = { activeSubscribers: 0, testSubscribers: 0, spentToday: 0, months: [] };
  db = createServer(async (req, res) => {
    let text = "";
    for await (const c of req) text += c;
    const body = text ? JSON.parse(text) : null;
    const url = new URL(req.url!, "http://db");
    const token = String(req.headers.authorization).replace("Bearer ", "");
    const send = (b: unknown, status = 200) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(b));
    const name = url.pathname.split("/").pop()!;
    if (url.pathname === "/auth/v1/token") return body.password === "right-password" ? send({ access_token: "owner", refresh_token: "r", expires_in: 3600 }) : send({}, 400);
    if (url.pathname === "/auth/v1/logout") return send({});
    if (name === "is_app_owner") return send(token === "owner");
    if (name === "published_guidance") return send([]);
    if (name === "published_catalog") return send(rows.catalog_additions.filter((r) => r.status !== "draft" && String(r.publish_at) <= today()).map((r) => ({ recipe: r.recipe, scaling: r.scaling })));
    if (name === "submit_suggestion") {
      rows.recipe_suggestions.unshift({ content_hash: body.p_content_hash, recipe: body.p_recipe, source_url: body.p_source_url, status: "new", created_at: today(), token_hash: body.p_token_hash });
      return send(true);
    }
    if (name === "withdraw_suggestions") {
      rows.recipe_suggestions = rows.recipe_suggestions.filter((r) => r.token_hash !== body.p_token_hash || r.status === "added");
      return send(1);
    }
    if (token !== "owner") return send({}, 401);
    if (name === "import_report") return send(report);
    if (name === "import_settings") return send([Object.assign(settings, body)]);
    const table = name as keyof typeof rows;
    const eq = (k: string) => url.searchParams.get(k)?.replace("eq.", "");
    if (req.method === "GET") return send(rows[table].filter((r) => !eq("content_hash") || r.content_hash === eq("content_hash")));
    if (req.method === "POST") {
      const added = (Array.isArray(body) ? body : [body]).map((r: Row) => ({ id: crypto.randomUUID(), ...r }));
      rows[table] = [...added, ...rows[table].filter((r) => !added.some((x: Row) => x.id === r.id))];
      return send(added, 201);
    }
    if (req.method === "PATCH") for (const r of rows[table]) if (r.content_hash === eq("content_hash")) Object.assign(r, body);
    if (req.method === "DELETE") rows[table] = rows[table].filter((r) => r.id !== eq("id"));
    return send(null);
  });
  await new Promise<void>((r) => db.listen(port + 1, r));
  base = `http://localhost:${port}`;
  app = spawn("npx", ["next", "start", "-p", String(port)], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, SUPABASE_URL: `http://localhost:${port + 1}`, SUPABASE_ANON_KEY: "anon", ADMIN_LOGIN_KEY: KEY, AI_PROVIDER: "none" },
    stdio: "ignore",
    detached: true,
  });
  await expect(async () => expect((await fetch(`${base}/api/catalog`)).status).toBe(200)).toPass({ timeout: 30_000 });
});
test.afterAll(() => {
  if (app?.pid) process.kill(-app.pid);
  db?.close();
});

test("strangers find nothing: page, sign-in address and every admin request are 404", async ({ request, page }) => {
  for (const p of ["/admin", "/admin/", "/admin/giris/wrong", "/admin/giris", "/admin/api/ledger", "/admin/api/suggestions", "/admin/api/catalog", "/admin/api/x"]) {
    for (const cookie of ["", "anv_admin=forged", "anv_admin=forged; anv_admin_r=forged"]) {
      const r = await request.get(base + p, { headers: { cookie } });
      expect(r.status(), `${p} ${cookie}`).toBe(404);
      expect(r.headers()["x-robots-tag"]).toContain("noindex");
    }
  }
  expect((await request.post(`${base}/admin/api/ledger`, { data: {}, headers: { origin: base, cookie: "anv_admin=forged" } })).status()).toBe(404);
  await page.goto(`${base}/admin`);
  await expect(page.getByText("Yönetim")).toHaveCount(0);
});

test("the owner signs in, keeps the books, turns a suggestion into a recipe, and people see it", async ({ page, browser }) => {
  test.setTimeout(120_000);
  // Someone allows their recipe to be suggested.
  const token = crypto.randomUUID();
  const suggest = await page.request.post(`${base}/api/suggestions`, {
    data: { token, sourceUrl: "https://example.com/tarif/1", recipe: { name: "Teyze usulü köfte", lang: "tr", course: "ana", servings: 4, prepMinutes: 10, cookMinutes: 20, ingredients: [{ name: "Kıyma", quantity: 500, unit: "g" }], steps: ["Kıymayı yoğur."] } },
  });
  expect(suggest.status()).toBe(201);

  await page.goto(`${base}/admin/giris/${KEY}`);
  await page.getByLabel("E-posta").fill("owner@example.test");
  await page.getByLabel("Parola").fill("wrong");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByText("E-posta ya da parola uyuşmadı.")).toBeVisible();
  await page.getByLabel("Parola").fill("right-password");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page).toHaveURL(`${base}/admin`);

  // Books: honest when empty, currencies apart.
  await expect(page.getByText("Henüz kayıt yok.", { exact: false })).toBeVisible();
  // App Store Connect, Google Play and AdMob.
  await expect(page.getByText("Bağlı değil")).toHaveCount(3);
  await page.getByLabel("Kalem").fill("Apple geliştirici ücreti");
  await page.getByLabel("Brüt").fill("99");
  await page.getByLabel("Para birimi").fill("usd");
  await page.getByRole("button", { name: "Kaydı ekle" }).click();
  await expect(page.getByRole("cell", { name: "Apple geliştirici ücreti", exact: true })).toBeVisible();
  await page.getByTestId("csv").setInputFiles({ name: "x.csv", mimeType: "text/csv", buffer: Buffer.from("date;platform;item;type;gross;net;currency\n2026-12-01;web;Sunucu;expense;250,50;250,50;TRY\n") });
  await expect(page.getByText("1 kayıt eklendi, 0 kayıt zaten vardı.")).toBeVisible();
  const totals = page.getByRole("region", { name: "Toplam" });
  await expect(totals.getByRole("rowheader")).toHaveText(["TRY", "USD"]);
  await page.getByRole("group", { name: "Platform" }).getByRole("button", { name: "iOS" }).click();
  await expect(totals.getByRole("rowheader")).toHaveText(["USD"]);
  await page.screenshot({ path: test.info().outputPath("ledger.png"), fullPage: true });

  // Suggestions: no key on this server, so the recipe is written by hand.
  await page.getByRole("button", { name: "Önerilen tarifler" }).click();
  await expect(page.getByRole("heading", { name: "Teyze usulü köfte" })).toBeVisible();
  await page.getByRole("button", { name: "Kataloğa ekle", exact: true }).click();
  await expect(page.getByText("Sunucuda yapay zekâ anahtarı yok", { exact: false })).toBeVisible();
  await expect(page.getByLabel("Miktar").first()).toHaveValue("500");
  await expect(page.getByRole("region", { name: "Besin değerleri (1 porsiyon)" })).toContainText(/kcal|Eşleşmeyen malzemeler/);
  await page.getByRole("button", { name: "Bu gün yayımla" }).click();
  await expect(page.getByText("Yayımlanmadı. Düzeltilecekler:")).toBeVisible();
  // Guidance by hand is optional and saved with the draft.
  await page.getByText("Detaylı anlatım (isteğe bağlı)").click();
  await page.getByLabel("Gerekenler (TR)").fill("Tava\nKaşık");
  await page.getByRole("button", { name: "Taslak olarak kaydet" }).click();
  await expect(page.getByText("Taslak kaydedildi.", { exact: false })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("editor.png"), fullPage: true });

  // The rest of the writing, done at once; then schedule it from the editor.
  const row = rows.catalog_additions[0];
  expect((row.guidance as { tr: { equipment: string[] } }).tr.equipment).toEqual(["Tava", "Kaşık"]);
  row.guidance = null;
  row.recipe = { ...dish, id: row.id, slug: "e2e-kofte", title: { tr: "Deneme köftesi", en: "Trial meatballs" } };
  await page.getByRole("button", { name: "Listeye dön" }).click();
  await page.getByRole("button", { name: "Kataloğa eklenenler" }).click();
  await page.getByRole("button", { name: "Düzenle" }).click();
  await page.getByRole("button", { name: "Bu gün yayımla" }).click();
  await expect(page.getByText("Kaydedildi.")).toBeVisible();
  const scheduled = new Date(String(row.publish_at ?? rows.catalog_additions[0].publish_at));
  expect(scheduled.getUTCDay()).toBe(1);
  expect(scheduled.getTime()).toBeGreaterThan(Date.now());
  expect(rows.recipe_suggestions[0].status).toBe("added");
  expect((await (await page.request.get(`${base}/api/catalog`)).json()).recipes).toEqual([]);

  // Publishing now asks first.
  await page.getByRole("button", { name: "Hemen yayımla" }).click();
  await expect(page.getByText("Tarif şimdi herkese görünecek.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Hemen yayımla" }).last().click();
  await expect(page.getByRole("button", { name: "Yayındaki tarifi güncelle" })).toBeVisible();

  // The public endpoint answers from memory for ten seconds.
  await expect(async () => {
    const text = await (await page.request.get(`${base}/api/catalog`)).text();
    expect(text).toContain("e2e-kofte");
    expect(text).not.toContain("example.com");
  }).toPass({ timeout: 25_000, intervals: [2_000] });
  const visitor = await browser.newPage();
  await visitor.goto(base);
  await expect.poll(() => visitor.evaluate(() => localStorage.getItem("anv.catalogAdditions") ?? "")).toContain("e2e-kofte");
  await visitor.close();

  await page.getByRole("button", { name: "Çıkış yap" }).click();
  await expect(page).toHaveURL(`${base}/`);
  expect((await page.request.get(`${base}/admin`)).status()).toBe(404);
});

test("recipe from video: everything starts off, the owner changes it, numbers are honest", async ({ page }) => {
  await page.goto(`${base}/admin/giris/${KEY}`);
  await page.getByLabel("E-posta").fill("owner@example.test");
  await page.getByLabel("Parola").fill("right-password");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.getByRole("button", { name: "Videodan tarif" }).click();
  for (const name of ["Ödüllü reklam", "Abonelik", "Video okuma"]) await expect(page.getByRole("switch", { name })).not.toBeChecked();
  await expect(page.getByText("Henüz sayı yok.", { exact: false })).toBeVisible();
  await expect(page.getByText("Eksik")).toHaveCount(5);
  await page.getByRole("switch", { name: "Ödüllü reklam" }).check();
  await page.getByLabel("Günlük yapay zekâ bütçesi (USD)").fill("abc");
  await page.getByRole("button", { name: "Ayarları kaydet" }).click();
  await expect(page.getByText("Şu alanlara bak: Günlük yapay zekâ bütçesi (USD)")).toBeVisible();
  expect(settings.rewarded_ads).toBe(false);
  await page.getByLabel("Günlük yapay zekâ bütçesi (USD)").fill("0,5");
  report = { activeSubscribers: 3, testSubscribers: 1, spentToday: 0.0123, months: [{ month: "2026-12", stats: { ads_completed: 7, route_cache: 2, route_caption: 4, route_video: 3, failed_no_recipe: 1, failed_error: 1, video_started: 4 }, aiCost: 0.03, videoCost: 0.02 }] };
  await page.getByRole("button", { name: "Ayarları kaydet" }).click();
  await expect(page.getByText("Aktif abone: 3")).toBeVisible();
  expect(settings).toMatchObject({ rewarded_ads: true, video_analysis: false, daily_ai_budget_usd: 0.5 });
  await expect(page.getByRole("row", { name: /Aralık 2026/ }).getByRole("cell")).toHaveText(["7", "2", "4", "3", "2", /0,03/, /0,005/]);
  await page.screenshot({ path: test.info().outputPath("video.png"), fullPage: true });

  // The month's AI cost stands beside the books, marked as an estimate and outside the totals.
  await page.getByRole("button", { name: "Gelir ve gider" }).click();
  await expect(page.getByText("Yapay zekâ gideri (tahmini)")).toBeVisible();
  await expect(page.getByRole("region", { name: "Gelir türüne göre" })).toContainText("Kayıt yok");
  await page.getByLabel("Tür", { exact: true }).selectOption({ label: "Satış" });
  await page.getByLabel("Gelir türü", { exact: true }).selectOption({ label: "Reklam" });
  await page.getByLabel("Kalem").fill("AdMob aralık");
  await page.getByLabel("Brüt").fill("12,50");
  await page.getByLabel("Net", { exact: true }).fill("12,50");
  await page.getByRole("button", { name: "Kaydı ekle" }).click();
  await expect(page.getByRole("region", { name: "Gelir türüne göre" })).toContainText("12,50");
  await page.screenshot({ path: test.info().outputPath("income.png"), fullPage: true });
  expect((await page.request.get(`${base}/api/import/options`)).ok()).toBe(true);
});

test("the question comes once, after the first own recipe; no means nothing is sent", async ({ page }) => {
  rows.recipe_suggestions = [];
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/suggestions") && r.method() !== "GET") sent.push(r.method());
  });
  await page.goto(`${base}/giris`);
  await page.getByRole("button", { name: /Örnek evle dene/ }).click();
  await expect(page).toHaveURL(/bugun/);
  const add = async (name: string) => {
    await page.goto(`${base}/tarifler/yeni`);
    await page.getByLabel("Tarifin adı", { exact: true }).fill(name);
    await page.getByLabel("Malzeme", { exact: true }).first().fill("Un");
    await page.getByLabel("1. adım", { exact: true }).first().fill("Unu ele.");
    await page.getByRole("button", { name: "Tarifi kaydet" }).click();
  };
  await add("Anneannemin çöreği");
  const ask = page.getByRole("dialog", { name: /önermemize izin verir misin/ });
  await expect(ask).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("ask.png") });
  await ask.getByRole("button", { name: "Hayır, bende kalsın" }).click();
  await add("Dedemin çöreği");
  await expect(page.getByRole("heading", { name: "Dedemin çöreği" })).toBeVisible();
  await expect(ask).toHaveCount(0);
  expect([sent, rows.recipe_suggestions]).toEqual([[], []]);

  // Turned on in settings: the next recipe goes. Turned off: it is gone again.
  const setting = async (on: boolean) => {
    await page.goto(`${base}/ayarlar`);
    await page.getByRole("group", { name: "Tariflerimi katalog için öner" }).getByRole("button", { name: on ? "Açık" : "Kapalı" }).click();
  };
  await setting(true);
  await add("Halamın çöreği");
  await expect.poll(() => rows.recipe_suggestions.length).toBe(1);
  expect(JSON.stringify(rows.recipe_suggestions)).toContain("Halamın çöreği");
  await setting(false);
  await expect.poll(() => rows.recipe_suggestions.length).toBe(0);
});
