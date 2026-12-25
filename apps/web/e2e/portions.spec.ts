import { expect, test, type Page } from "@playwright/test";

/** Round 3.7: how many people eat, and the app for someone living alone. */
const MORNING = new Date("2026-10-12T08:45:00+03:00");

async function signUp(page: Page, name: string) {
  await page.clock.install({ time: MORNING });
  await page.goto("/kayit");
  await page.getByLabel("Adın").fill(name);
  await page.getByLabel("E-posta", { exact: true }).fill(`${name.toLowerCase()}@ornek.com`);
  await page.getByLabel("Şifre").fill("kofte123");
  await page.getByRole("button", { name: "Hesap oluştur" }).click();
}

const more = (page: Page) => page.getByRole("button", { name: "Bir kişi artır" }).first();

test("guests tonight: amounts and list grow, the household stays, cooking asks and lists the extra", async ({ page }) => {
  await page.clock.install({ time: MORNING });
  await page.goto("/giris");
  await page.getByRole("button", { name: /Örnek evle dene/ }).click();
  await expect(page).toHaveURL(/\/bugun/);
  await more(page).click();
  await expect(page.getByText("5 kişi", { exact: true }).first()).toBeVisible();
  await page.goto("/ayarlar");
  await expect(page.getByText("4 kişi", { exact: true }).first()).toBeVisible();

  await page.goto("/pisir/2026-10-12");
  await expect(page.getByText("Bu yemeği kaç kişi yiyecek?")).toBeVisible();
  for (let i = 0; i < 4; i++) await more(page).click();
  await expect(page.getByText("Fazladan gerekenler")).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("prep.png"), fullPage: true });
  await page.getByRole("button", { name: "Yine de başla" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Adım 1 /");
  await page.screenshot({ path: test.info().outputPath("step.png"), fullPage: true });
});

test("living alone: size 1 skips the invite, a like is a pick, tomorrow's portion is planned", async ({ page }) => {
  await signUp(page, "Deniz");
  await expect(page).toHaveURL(/\/onboarding\/1/);
  await page.getByRole("button", { name: "Bir kişi azalt" }).click();
  await page.screenshot({ path: test.info().outputPath("onboarding.png") });
  await page.getByRole("button", { name: /Devam/ }).click();
  await expect(page).toHaveURL(/\/onboarding\/evde\?son=1/);
  await page.getByRole("button", { name: "Şimdilik geç" }).click();
  await expect(page).toHaveURL(/\/bugun/);

  await page.goto("/eslesme");
  await expect(page.getByRole("heading", { name: "Seçtiklerim" })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("eslesme.png"), fullPage: true });
  await page.getByRole("button", { name: "Olur", exact: true }).click();
  await expect(page.getByRole("button", { name: /akşamına koy$/ })).toHaveCount(0);

  await page.goto("/tarif/kuru-fasulye");
  await expect(page.getByRole("region", { name: "Malzemeler" })).toContainText("1 kişi");
  await page.screenshot({ path: test.info().outputPath("tarif.png"), fullPage: true });
});
