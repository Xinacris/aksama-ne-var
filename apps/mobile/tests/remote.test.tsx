import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { suggestions } from "@anv/core/services/suggestions";
import { appStore } from "@/store";
import catalogFile from "../../../packages/core/data/recipes/turkish/main-4.json";
import { bootMobile, resetBootForTests } from "@/boot";
import { SuggestConsentHost } from "@/components/SuggestConsentSheet";

const dish = { ...(catalogFile as { id: string }[])[0], id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", slug: "yeni-yemek", title: { tr: "Yepyeni yemek", en: "Brand new dish" } };
let online = true;
let sent: string[] = [];
const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

beforeEach(async () => {
  await AsyncStorage.clear();
  resetBootForTests();
  online = true;
  sent = [];
  global.fetch = jest.fn(async (url: string, init: { method: string }) => {
    if (!online) throw new Error("Network request failed");
    if (url.endsWith("/api/catalog")) return json({ recipes: [{ recipe: dish, scaling: null }] });
    if (init.method !== "GET") sent.push(init.method);
    return json({ available: true, ok: true });
  }) as never;
});

const has = async (d: Awaited<ReturnType<typeof bootMobile>>) => !!(await d.ctx.repos.recipes.get("yeni-yemek"));

test("a newly published recipe arrives without an update of the app, and stays offline", async () => {
  const first = await bootMobile();
  await waitFor(async () => expect(await has(first)).toBe(true));
  await first.flush();

  online = false;
  resetBootForTests();
  expect(await has(await bootMobile())).toBe(true);
});

test("a first start without a connection has the whole bundled catalog", async () => {
  online = false;
  const d = await bootMobile();
  expect(await has(d)).toBe(false);
  expect((await d.ctx.repos.recipes.list(null)).length).toBeGreaterThanOrEqual(1000);
});

test("the first own recipe asks; no sends nothing and the recipe is saved either way", async () => {
  await bootMobile();
  await act(() => appStore.getState().loadDemo());
  await render(<SuggestConsentHost />);
  const { id: _i, createdAt: _c, updatedAt: _u, householdId: _h, createdBy: _b, ...input } = { ...appStore.getState().recipes[0], name: "Anneannemin çöreği", catalogId: undefined };
  await act(async () => void (await appStore.getState().createRecipe(input as never)));
  expect(await screen.findByText(/önermemize izin verir misin/)).toBeTruthy();
  await fireEvent.press(screen.getByTestId("suggest-decline"));
  await waitFor(() => expect(suggestions()!.getConsent()).toBe("no"));
  expect(sent).toEqual([]);
  expect(appStore.getState().recipes.some((r) => r.name === "Anneannemin çöreği")).toBe(true);
});
