import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** Round 3.9: approximate values under the ingredients, opened on request, on the recipe page only. */
test("nutrition: opens on the recipe page, names its source, works offline and can be turned off", async ({ page, context }) => {
  await page.goto("/giris");
  await page.getByRole("button", { name: /Örnek evle dene/ }).click();
  await expect(page).toHaveURL(/\/bugun/);
  await expect(page.getByText(/kcal/)).toHaveCount(0);

  await page.goto("/tarif/karniyarik");
  const line = page.getByRole("button", { name: /^1 porsiyon: yaklaşık \d+ kcal$/ });
  await expect(line).toBeVisible();
  const source = page.getByRole("link", { name: "Kaynak: USDA FoodData Central" });
  await expect(source).toHaveCount(0); // closed: not for screen readers or the keyboard either
  await context.setOffline(true);
  await line.click();
  await expect(source).toBeVisible();
  await expect(page.getByText("Karbonhidrat")).toBeVisible();
  await page.waitForTimeout(400);
  await line.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("nutrition.png"), fullPage: true });
  await context.setOffline(false);
  const axe = await new AxeBuilder({ page }).include("main").analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);

  await page.goto("/ayarlar");
  await page.getByRole("group", { name: "Besin değerlerini göster" }).getByRole("button", { name: "Kapalı" }).click();
  await page.goto("/tarif/karniyarik");
  await expect(page.getByRole("region", { name: "Malzemeler" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByText(/kcal/)).toHaveCount(0);
});
