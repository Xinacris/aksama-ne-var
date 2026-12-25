import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Round 3.9: how to do each step, for someone who has never cooked. */
async function demo(page: Page) {
  await page.goto("/giris");
  await page.getByRole("button", { name: /Örnek evle dene/ }).click();
  await expect(page).toHaveURL(/\/bugun/);
}
const axe = async (page: Page) => expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
const noSideways = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test("guidance: checklist, detailed step, glossary, short, language; nothing of it in the first load", async ({ page }) => {
  const bodies: string[] = [];
  page.on("response", (r) => {
    if (r.url().includes("/_next/static/")) void r.text().then((x) => bodies.push(x), () => {});
  });
  await demo(page);
  await page.waitForLoadState("networkidle");
  expect(bodies.some((x) => x.includes("Mercimeği süzgece koy, küçük taş"))).toBe(false);
  expect(bodies.some((x) => x.includes("Kulak memesi yumuşaklığı"))).toBe(false);

  await page.goto("/pisir/mercimek-corbasi");
  const prep = page.getByRole("region", { name: "Ocağı açmadan önce" });
  await expect(prep).toBeVisible();
  await prep.getByRole("checkbox").first().check();
  await expect(page.getByRole("button", { name: "Ateş rehberi" })).toBeVisible();
  await axe(page);
  await noSideways(page);
  await page.screenshot({ path: test.info().outputPath("prep.png"), fullPage: true });

  await page.getByRole("button", { name: /^(Yine de başla|Başla)$/ }).click();
  await page.getByRole("button", { name: "Sonraki" }).click();
  await expect(page.getByRole("heading", { name: "Nasıl yapılır" })).toBeVisible();
  await page.waitForTimeout(300);
  await axe(page);
  await noSideways(page);
  await page.screenshot({ path: test.info().outputPath("step.png"), fullPage: true });
  await page.getByRole("button", { name: /orta ateş/ }).click();
  await expect(page.getByRole("dialog")).toContainText("yumuşak bir cızırtı");
  await page.screenshot({ path: test.info().outputPath("term.png") });
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Kısa anlatım" }).click();
  await expect(page.getByRole("heading", { name: "Nasıl yapılır" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Kısa anlatım" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Detaylı anlatım" }).click();
  await expect(page.getByRole("heading", { name: "Nasıl yapılır" })).toBeVisible();

  // Another language in the middle of cooking: the same step, the other text.
  await page.goto("/ayarlar");
  await page.getByRole("button", { name: "English" }).first().click();
  await page.goto("/pisir/mercimek-corbasi");
  await expect(page.getByRole("heading", { name: "How to do it" })).toBeVisible();
  await expect(page.getByText("melt the first half of the butter", { exact: false })).toBeVisible();
});

test("guidance on a small phone with large text, light and dark", async ({ page }, info) => {
  test.skip(info.project.name === "desktop", "a phone's layout");
  await demo(page);
  // The smallest iPhone, and the same with the page's text at 130%: what a browser's zoom leaves of 320 points.
  await page.setViewportSize({ width: 320, height: 568 });
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/pisir/tavuk-sote");
    const begin = page.getByRole("button", { name: /^(Yine de başla|Başla)$/ });
    if (scheme === "light") {
      await expect(page.getByRole("region", { name: "Güvenli pişirme" })).toBeVisible();
      await noSideways(page);
      await page.screenshot({ path: info.outputPath(`prep-${scheme}.png`), fullPage: true });
      await begin.click();
      await page.getByRole("button", { name: "Sonraki" }).click();
    }
    await expect(page.getByRole("heading", { name: "Ters giderse" })).toBeVisible();
    await page.waitForTimeout(300);
    await noSideways(page);
    await axe(page);
    await page.screenshot({ path: info.outputPath(`step-${scheme}.png`), fullPage: true });
    await page.setViewportSize({ width: 246, height: 437 });
    await expect.poll(() => page.locator("ol").evaluate((e) => e.getBoundingClientRect().right - innerWidth)).toBeLessThanOrEqual(0);
    await noSideways(page);
    await page.screenshot({ path: info.outputPath(`step-large-${scheme}.png`), fullPage: true });
    await page.setViewportSize({ width: 320, height: 568 });
  }
});
