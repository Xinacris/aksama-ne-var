import { fireEvent, render, screen } from "@testing-library/react-native";
import ImportRecipe from "@/app/tarifler/ice-aktar";
import { adProvider, purchaseProvider } from "@/monetization/providers";
import { resetWorld, serverFetch, VIDEO, world } from "./fakes";
import { freshStore } from "./helpers";

/** The build from `main`: no ad and no purchase library in it. */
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
