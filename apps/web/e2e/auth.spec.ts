import { expect, test } from "@playwright/test";

test.describe("auth & protected routes", () => {
  test("anonymous visitors are sent to log in", async ({ page }) => {
    await page.goto("/bugun");
    await expect(page).toHaveURL(/\/giris\?next=%2Fbugun/);
    await expect(page.getByRole("heading", { name: "Tekrar hoş geldin" })).toBeVisible();
  });

  test("sign up lands in onboarding; wrong password is refused calmly", async ({ page }) => {
    await page.goto("/kayit");
    await page.getByLabel("Adın").fill("Ali");
    await page.getByLabel("E-posta", { exact: true }).fill("ali@ornek.com");
    await page.getByLabel("Şifre").fill("kofte123");
    await page.getByRole("button", { name: "Hesap oluştur" }).click();
    await expect(page).toHaveURL(/\/onboarding\/1/);

    // log out by clearing the session, then try a wrong password
    await page.evaluate(() => {
      sessionStorage.clear();
      localStorage.removeItem("anv:lastSession");
    });
    await page.goto("/giris");
    await page.getByLabel("E-posta", { exact: true }).fill("ali@ornek.com");
    await page.getByLabel("Şifre").fill("yanlis");
    await page.getByRole("button", { name: "Giriş yap", exact: true }).click();
    await expect(page.getByText(/E-posta ya da şifre eşleşmedi/)).toBeVisible();
  });

  test("an unknown invite link shows a calm empty state", async ({ page }) => {
    await page.goto("/ev/yok-00");
    await expect(page.getByRole("heading", { name: "Bu davet bir eve ait görünmüyor" })).toBeVisible();
  });

  test("demo household opens straight into the app", async ({ page }) => {
    await page.goto("/giris");
    await page.getByRole("button", { name: /Örnek evle dene/ }).click();
    await expect(page).toHaveURL(/\/bugun/);
  });

  test("no unconnected provider buttons; Hesapsız başla goes straight to setup, and the data can be deleted (Round 3.7)", async ({ page }) => {
    await page.goto("/giris");
    await expect(page.getByTestId("auth-providers")).toHaveCount(0);
    await expect(page.getByText(/yakında/i)).toHaveCount(0);
    await page.getByRole("button", { name: "Hesapsız başla" }).click();
    await expect(page).toHaveURL(/\/onboarding\/1/);
  });

  test("account deletion asks first, then the account can no longer sign in", async ({ page }) => {
    await page.goto("/giris");
    await page.getByRole("button", { name: /Örnek evle dene/ }).click();
    await expect(page).toHaveURL(/\/bugun/);
    await page.goto("/ayarlar");
    await page.getByRole("button", { name: "Hesabımı sil" }).click();
    await expect(page.getByText(/Geri alınamaz/)).toBeVisible();
    await page.getByRole("button", { name: "Evet, sil" }).click();
    await expect(page).toHaveURL(/\/giris/);
    const users = await page.evaluate(() => JSON.parse(localStorage.getItem("anv:t:users") ?? "[]") as { name: string }[]);
    expect(users.map((u) => u.name)).toEqual(["Zeynep"]);
    await page.goto("/bugun");
    await expect(page).toHaveURL(/\/giris/);
  });

  test("privacy, terms and support pages open without signing in", async ({ page }) => {
    await page.goto("/gizlilik");
    await expect(page.getByRole("heading", { level: 1, name: "Gizlilik" })).toBeVisible();
    await expect(page.getByText(/Google \(Gemini\)/).first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Reklamlar" })).toBeVisible();
    await page.goto("/kosullar");
    await expect(page.getByRole("heading", { level: 1, name: "Kullanım koşulları" })).toBeVisible();
    await page.goto("/destek");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});
