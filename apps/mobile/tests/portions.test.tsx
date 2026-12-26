import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { appStore } from "@anv/core/store/app";
import Today from "@/app/(tabs)/bugun";
import Match from "@/app/(tabs)/eslesme";
import Settings from "@/app/ayarlar";
import PickDishes from "@/app/onboarding/yemekler";
import Cooking from "@/app/pisir/[id]";
import RecipePage from "@/app/tarif/[id]";
import { selectList } from "@/store";
import { freshStore, routerMock } from "./helpers";

const S = () => appStore.getState();
const id = (name: string) => S().recipes.find((r) => r.name === name)!.id;
const params = (p: Record<string, string>) => (routerMock().__params.current = p);
const more = () => screen.getAllByRole("button", { name: "Bir kişi artır" })[0];
const fewer = () => screen.getAllByRole("button", { name: "Bir kişi azalt" })[0];

async function alone(size = 1) {
  await freshStore();
  await S().signUp({ name: "Ali", email: "ali@ornek.com", password: "123456" });
  await S().createHousehold();
  await S().refresh();
  await S().setHouseholdSize(size);
}

beforeEach(() => {
  routerMock().router.push.mockClear();
  params({});
});

describe("how many people (phone)", () => {
  it("recipe page scales from the household size and leaves it alone", async () => {
    await alone();
    params({ id: id("Kuru fasulye") });
    await render(<RecipePage />);
    expect(screen.getAllByText("1 kişi").length).toBeGreaterThan(0);
    await fireEvent.press(more());
    expect(screen.getAllByText("2 kişi").length).toBeGreaterThan(0);
    expect(S().household!.householdSize).toBe(1);
  });

  it("guests tonight reach the list, not the household", async () => {
    await freshStore({ demo: true });
    const size = S().household!.householdSize!;
    const before = JSON.stringify(selectList(S()).map((r) => r.quantityText));
    await render(<Today />);
    await fireEvent.press(more());
    await fireEvent.press(more());
    expect(S().planDays.find((d) => d.date === S().today)?.eaters).toBe(size + 2);
    expect(S().household!.householdSize).toBe(size);
    expect(JSON.stringify(selectList(S()).map((r) => r.quantityText))).not.toBe(before);
  });

  it("cooking asks first and lists the extra for more people", async () => {
    await freshStore({ demo: true });
    params({ id: S().today });
    await render(<Cooking />);
    expect(await screen.findByText("Bu yemeği kaç kişi yiyecek?")).toBeTruthy();
    expect(screen.queryByText("Fazladan gerekenler")).toBeNull();
    for (let i = 0; i < 4; i++) await fireEvent.press(more());
    expect(screen.getByText("Fazladan gerekenler")).toBeTruthy();
  });
});

describe("living alone (phone)", () => {
  it("onboarding: one person skips the invite", async () => {
    await alone(2);
    await render(<PickDishes />);
    expect(screen.getByText("Evde kaç kişi yaşıyor?")).toBeTruthy();
    await fireEvent.press(fewer());
    await fireEvent.press(screen.getByRole("button", { name: /Devam/ }));
    expect(S().household!.householdSize).toBe(1);
    expect(routerMock().router.push).toHaveBeenCalledWith("/onboarding/evde?son=1");
  });

  it("a like is a pick in Seçtiklerim, without the match moment", async () => {
    await alone();
    await render(<Match />);
    expect(screen.getByText("Seçtiklerim")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Olur" }));
    expect(S().matches).toHaveLength(1);
    expect(screen.queryByText("Kaydırmaya devam et")).toBeNull();
    expect(screen.getByRole("button", { name: /: Güne ekle$/ })).toBeTruthy();
  });

  it("settings: 1 → 2 → 1, the invite code stays reachable", async () => {
    await alone();
    await render(<Settings />);
    expect(screen.getByText(new RegExp(S().household!.inviteCode))).toBeTruthy();
    await fireEvent.press(more());
    expect(S().household!.householdSize).toBe(2);
    await fireEvent.press(fewer());
    expect(S().household!.householdSize).toBe(1);
  });

  it("'Yarına da kalsın' plans tomorrow's leftover", async () => {
    await alone();
    await S().addToPlan({ date: S().today, slot: "ana", recipeId: id("Kuru fasulye"), source: "manual" });
    await render(<Today />);
    await fireEvent.press(screen.getByText("Yarına da kalsın (2 porsiyon)"));
    expect(S().planItems.map((i) => i.source).sort()).toEqual(["leftover", "manual"]);
  });

  it("nutrition: opens under the ingredients, stays per serving, and can be turned off in settings", async () => {
    await alone();
    routerMock().__params.current = { id: "hamsi-tava" };
    const page = await render(<RecipePage />);
    const line = screen.getByRole("button", { name: /^1 porsiyon: yaklaşık \d+ kcal$/ });
    const label = screen.getByText(/yaklaşık \d+ kcal/).props.children;
    await fireEvent.press(line);
    expect(screen.getByText("Karbonhidrat")).toBeTruthy();
    expect(screen.getByText(/tıbbi tavsiye değildir/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kaynak: USDA FoodData Central" })).toBeTruthy();
    await fireEvent.press(more());
    expect(screen.getByText(/yaklaşık \d+ kcal/).props.children).toEqual(label);
    await page.unmount();

    const settings = await render(<Settings />);
    await fireEvent.press(within(screen.getByLabelText("Besin değerlerini göster")).getByRole("button", { name: "Kapalı" }));
    await settings.unmount();
    const hidden = await render(<RecipePage />);
    expect(screen.queryByText(/kcal/)).toBeNull();
    await hidden.unmount();
    await render(<Settings />);
    await fireEvent.press(within(screen.getByLabelText("Besin değerlerini göster")).getByRole("button", { name: "Açık" }));
  });

  it("detailed instructions: checklist, how / cue / rescue under the step; short hides them; settings has the same choice", async () => {
    await alone();
    params({ id: "tavuk-sote" });
    const page = await render(<Cooking />);
    expect(await screen.findByText("Ocağı açmadan önce")).toBeTruthy();
    const box = screen.getAllByRole("checkbox")[0];
    await fireEvent.press(box);
    expect(box.props.accessibilityState).toEqual({ checked: true });
    expect(screen.getByText("Güvenli pişirme")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: /^(Yine de başla|Başla)$/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Sonraki" }));
    expect(screen.getByText("Nasıl yapılır")).toBeTruthy();
    await fireEvent.press(screen.getByRole("link", { name: /yüksek ateş/ }));
    expect(screen.getByText(/güçlü bir cızırtı/)).toBeTruthy();
    await fireEvent.press(screen.getByText("Kısa anlatım"));
    expect(screen.queryByText("Nasıl yapılır")).toBeNull();
    await page.unmount();
    await render(<Settings />);
    await fireEvent.press(screen.getByText("Detaylı anlatım"));
  });
});
