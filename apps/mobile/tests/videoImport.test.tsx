import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";
import type { KeyValueStore } from "@anv/core/data/storage";
import Settings from "@/app/ayarlar";
import ImportRecipe from "@/app/tarifler/ice-aktar";
import { ads, purchases, resetWorld, serverFetch, VIDEO, world } from "./fakes";
import { freshStore, routerMock } from "./helpers";

jest.mock("@/monetization/providers", () => ({ get adProvider() { return require("./fakes").ads; }, get purchaseProvider() { return require("./fakes").purchases; } }));
const mockPhone = { store: null as unknown as KeyValueStore };
jest.mock("@/boot", () => ({ useMobileData: () => ({ store: mockPhone.store }) }));

const newPhone = () => {
  const kept = new Map<string, string>();
  mockPhone.store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } as unknown as KeyValueStore;
  mockPhone.store.setItem("anv.aiConsent", "yes");
  mockPhone.store.setItem("anv.aiVideoConsent", "yes");
};
const PAID = /[Rr]eklam|[Aa]bone|₺|Yakında/;
const paths = () => world.calls.map((c) => (c.body.op ? `${c.path}:${String(c.body.op)}` : c.path));
const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole("button", { name }));

beforeEach(async () => {
  resetWorld();
  newPhone();
  jest.clearAllMocks();
  global.fetch = serverFetch as unknown as typeof fetch;
  await freshStore({ demo: true });
  routerMock().__params.current = {};
});
async function paste(url: string) {
  await render(<ImportRecipe />);
  await fireEvent.changeText(screen.getByTestId("import-url"), url);
  await press("Taslağı çıkar");
}

describe("switched off", () => {
  it.each([
    ["all three", { videoAnalysis: false, rewardedAds: false, subscription: false }],
    ["video reading alone", { videoAnalysis: true, rewardedAds: false, subscription: false }],
  ])("%s: the free import as always, no word about ads or prices", async (_n, options) => {
    world.options = options;
    await render(<ImportRecipe />);
    expect(screen.queryByText(PAID)).toBeNull();
    await fireEvent.changeText(screen.getByTestId("import-url"), VIDEO);
    await press("Taslağı çıkar");
    expect(await screen.findByDisplayValue("Ücretsiz menemen")).toBeTruthy();
    expect(paths()).toEqual(["/api/import/options", "/api/import"]);
    expect(screen.queryByText(PAID)).toBeNull();
  });
  it("the server can't be reached: treated as off", async () => {
    world.offline = true;
    await paste(VIDEO);
    expect(await screen.findByText(/İnternet|internet|bağlan/i, { exact: false })).toBeTruthy();
    expect(screen.queryByText(PAID)).toBeNull();
  });
  it("Ayarlar shows nothing about it", async () => {
    world.options = {};
    await render(<Settings />);
    await waitFor(() => expect(paths()).toContain("/api/import/options"));
    expect(screen.queryByText("Videodan tarif")).toBeNull();
    expect(screen.queryByText(PAID)).toBeNull();
  });
});

describe("switched on", () => {
  it("websites and pasted text stay free", async () => {
    await paste("https://yemek.example/menemen");
    expect(await screen.findByDisplayValue("Ücretsiz menemen")).toBeTruthy();
    expect(paths()).toEqual(["/api/import"]);
  });
  it("one ad, one recipe, with its source on it", async () => {
    await paste(VIDEO);
    expect(await screen.findByText(/Bu bir reklam/)).toBeTruthy();
    expect(world.calls.some((c) => c.body.op === "extract")).toBe(false);
    await press("Reklam izle, tarifi kaydet");
    expect(await screen.findByDisplayValue("Tava menemen")).toBeTruthy();
    expect(screen.getByText(/Tarifi yapay zekâ çıkardı/)).toBeTruthy();
    expect(screen.getAllByText(/Usta/).length).toBeGreaterThan(0);
    expect(ads.showRewarded).toHaveBeenCalledWith("a".repeat(64));
    expect(world.credits).toBe(0);
    expect(paths()).not.toContain("/api/import");
  });
  it("asks before AI reads it, naming who; no means no", async () => {
    mockPhone.store.setItem("anv.aiVideoConsent", "");
    await paste(VIDEO);
    expect(await screen.findByText(/Google \(Gemini\).*videoyu Google okur/)).toBeTruthy();
    expect(paths()).toEqual(["/api/import/options"]);
    await press("Yapay zekâ olmadan devam et");
    await waitFor(() => expect(world.calls.at(-1)!.body).toMatchObject({ op: "check", ai: false }));
  });
  it("an ad closed early gives nothing and asks for nothing", async () => {
    world.ad = "closed";
    await paste(VIDEO);
    await press("Reklam izle, tarifi kaydet");
    expect(await screen.findByText(/sonuna kadar izlenmedi/)).toBeTruthy();
    expect(world.calls.some((c) => c.body.op === "extract")).toBe(false);
  });
  it("no ad to show: said so, and pasting is one tap away", async () => {
    world.ad = "unavailable";
    await paste(VIDEO);
    await press("Reklam izle, tarifi kaydet");
    expect(await screen.findByText(/gösterilecek reklam yok/)).toBeTruthy();
    await press("Açıklamayı yapıştır, ücretsiz");
    expect(await screen.findByLabelText("Açıklamayı buraya yapıştır")).toBeTruthy();
    expect(screen.queryByText(PAID)).toBeNull();
  });
  it("a link that can't work never leads to the choice", async () => {
    world.check = { state: "paste", result: null, message: "Bu video 3 dakikadan uzun." };
    await paste(VIDEO);
    expect(await screen.findByText("Bu video 3 dakikadan uzun.")).toBeTruthy();
    expect(screen.getByLabelText("Açıklamayı buraya yapıştır")).toBeTruthy();
    expect(screen.queryByText(PAID)).toBeNull();
  });
  it("no recipe in it: what happened, and the paste box", async () => {
    world.credits = 1;
    world.extract = { state: "failed", reason: "no_recipe", result: null, message: "Bu videoda tarif bulamadık. Hakkın kullanılmadı." };
    await paste(VIDEO);
    expect(await screen.findByText(/Hakkın kullanılmadı/)).toBeTruthy();
    expect(screen.getByLabelText("Açıklamayı buraya yapıştır")).toBeTruthy();
    expect(world.credits).toBe(1);
  });
  it("offline after the ad: nothing is lost, and going on needs no second ad", async () => {
    await paste(VIDEO);
    ads.showRewarded.mockImplementationOnce(async () => {
      world.credits++;
      world.offline = true;
      return "completed";
    });
    // The waits between two questions to the server, made short.
    const real = setTimeout;
    // (Not a jest mock: the testing library would take that for fake timers.)
    global.setTimeout = ((f: () => void, ms?: number) => real(f, ms && ms >= 1500 && ms <= 8000 ? 1 : ms)) as typeof setTimeout;
    await press("Reklam izle, tarifi kaydet");
    expect(await screen.findByText(/onayı henüz bize ulaşmadı/, {}, { timeout: 5000 })).toBeTruthy();
    global.setTimeout = real;
    // Not back at the choice: nobody watches a second ad for the same recipe.
    expect(screen.queryByRole("button", { name: "Reklam izle, tarifi kaydet" })).toBeNull();
    world.offline = false;
    await press("Devam et");
    expect(await screen.findByDisplayValue("Tava menemen")).toBeTruthy();
    expect(ads.showRewarded).toHaveBeenCalledTimes(1);
  });
  it("the app was closed while the recipe was made: offered again, with the same number", async () => {
    world.credits = 1;
    world.extract = { state: "nonsense" };
    await paste(VIDEO);
    await waitFor(() => expect(world.calls.some((c) => c.body.op === "extract")).toBe(true));
    await screen.unmount();
    world.extract = null;
    await render(<ImportRecipe />);
    expect(await screen.findByText("Yarım kalan bir bağlantın var.")).toBeTruthy();
    await press("Devam et");
    expect(await screen.findByDisplayValue("Tava menemen")).toBeTruthy();
    const numbers = world.calls.filter((c) => c.body.op === "extract").map((c) => c.body.request);
    expect(numbers.length).toBe(2);
    expect(new Set(numbers).size).toBe(1);
  });
});

describe("subscription", () => {
  const plan = async () => {
    await paste(VIDEO);
    await press("Aylık abonelik, reklamsız");
  };
  it("shows the store's price, renewal, limit, terms and restore before anything is bought", async () => {
    world.offer = { price: "₺64,99", period: "month" };
    await plan();
    expect(await screen.findByText("Ayda ₺64,99")).toBeTruthy();
    expect(screen.getByText(/kendiliğinden yenilenir.*İstediğin zaman iptal/)).toBeTruthy();
    expect(screen.getByText(/Ayda 100 video/)).toBeTruthy();
    for (const name of ["Kullanım koşulları", "Gizlilik", "Satın alımları geri yükle"]) expect(screen.getByRole("button", { name })).toBeTruthy();
    expect(purchases.buy).not.toHaveBeenCalled();
  });
  it("bought: straight on to the recipe, no ad", async () => {
    await plan();
    await press("Ayda ₺50,00 ile abone ol");
    expect(await screen.findByDisplayValue("Tava menemen")).toBeTruthy();
    expect(ads.showRewarded).not.toHaveBeenCalled();
  });
  it.each([
    ["pending", /onay bekliyor/],
    ["failed", /tamamlanmadı/],
  ] as const)("%s: said so, nothing is read", async (purchase, text) => {
    world.purchase = purchase;
    await plan();
    await press("Ayda ₺50,00 ile abone ol");
    expect(await screen.findByText(text)).toBeTruthy();
    expect(world.calls.some((c) => c.body.op === "extract")).toBe(false);
  });
  it("the store says nothing: no price is made up", async () => {
    world.offer = null;
    await plan();
    expect(await screen.findByText(/Mağaza şu an abonelik bilgisini vermedi/)).toBeTruthy();
    expect(screen.queryByText(/₺/)).toBeNull();
  });
  it("bought on another phone: restored here", async () => {
    await plan();
    await press("Satın alımları geri yükle");
    expect(await screen.findByDisplayValue("Tava menemen")).toBeTruthy();
  });
  it("at the monthly limit: explained, only the ad is offered", async () => {
    world.subscribed = true;
    world.check = { state: "choice", result: null, message: "Bu ayki 100 video hakkın doldu.", rights: { account: "a".repeat(64), credits: 0, subscribed: true, videosLeft: 0, videoLimit: 100 } };
    await paste(VIDEO);
    expect(await screen.findByText(/hakkın doldu/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reklam izle, tarifi kaydet" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aylık abonelik, reklamsız" })).toBeNull();
  });
  it("Ayarlar: what is left, restore and cancel; cancelling stays there after the switch is off", async () => {
    world.subscribed = true;
    await render(<Settings />);
    expect(await screen.findByText("Aboneliğin açık. Bu ay 100 videodan 99 tanesi duruyor.")).toBeTruthy();
    await press("Aboneliği yönet");
    expect(purchases.manage).toHaveBeenCalled();
    await screen.unmount();
    world.options = {};
    await render(<Settings />);
    expect(await screen.findByRole("button", { name: "Aboneliği yönet" })).toBeTruthy();
  });
  it("a bad ad can be reported", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    await paste(VIDEO);
    await press("Uygunsuz reklam bildir");
    expect(openURL).toHaveBeenCalledWith(expect.stringMatching(/\/destek$/));
  });
});
