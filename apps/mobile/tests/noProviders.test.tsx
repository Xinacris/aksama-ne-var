import { fireEvent, render, screen } from "@testing-library/react-native";
import ImportRecipe from "@/app/tarifler/ice-aktar";
import { adProvider, purchaseProvider } from "@/monetization/providers";
import { resetWorld, serverFetch, VIDEO, world } from "./fakes";
import { freshStore } from "./helpers";

// A build without ids and keys: createAds() and createPurchases() give null (tests/providers.test.ts).
jest.mock("@/monetization/providers", () => ({ adProvider: null, purchaseProvider: null }));

/** No ad and no subscription in the build. */
it("without a provider nothing changes, even with every switch on: the server isn't asked", async () => {
  expect([adProvider, purchaseProvider]).toEqual([null, null]);
  resetWorld();
  global.fetch = serverFetch as unknown as typeof fetch;
  await freshStore({ demo: true });
  await render(<ImportRecipe />);
  await fireEvent.changeText(screen.getByTestId("import-url"), VIDEO);
  await fireEvent.press(screen.getByRole("button", { name: "Taslağı çıkar" }));
  expect(await screen.findByDisplayValue("Ücretsiz menemen")).toBeTruthy();
  expect(world.calls.map((c) => c.path)).toEqual(["/api/translate", "/api/import"]);
  expect(screen.queryByText(/[Rr]eklam|[Aa]bone|₺|Yakında/)).toBeNull();
});
