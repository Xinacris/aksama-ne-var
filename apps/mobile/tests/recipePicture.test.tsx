import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { setLocale } from "@anv/core/i18n";
import Today from "@/app/(tabs)/bugun";
import Recipes from "@/app/(tabs)/tarifler";
import RecipePage from "@/app/tarif/[id]";
import { RecipeBanner, RecipePicture } from "@/components/RecipePicture";
import { Text } from "@/ui";
import { freshStore, routerMock } from "./helpers";

const BASE = "https://img.example.com/v1";
const soup = { id: "mercimek-corbasi", name: "Mercimek çorbası", catalogId: "8a5bd0a0-0000-4000-8000-000000000000", householdId: null };
const hidden = { includeHiddenElements: true } as const;

beforeEach(() => {
  process.env.EXPO_PUBLIC_RECIPE_IMAGE_BASE = BASE;
  routerMock().__params.current = {};
  setLocale("tr");
});
afterEach(() => {
  delete process.env.EXPO_PUBLIC_RECIPE_IMAGE_BASE;
});

describe("recipe picture on the phone", () => {
  it("asks for the ready-made size, keeps it on disk and names it once it has arrived", async () => {
    await render(
      <RecipePicture recipe={soup} size={400}>
        <Text>eski kutu</Text>
      </RecipePicture>,
    );
    const img = screen.getByTestId("recipe-picture-mercimek-corbasi", hidden);
    expect(img.props.source).toEqual({ uri: `${BASE}/mercimek-corbasi-400.webp`, cache: "force-cache" });
    // Still loading: the box is what it was.
    expect(screen.getByText("eski kutu")).toBeTruthy();
    expect(screen.queryByLabelText("Mercimek çorbası")).toBeNull();
    await fireEvent(img, "load");
    expect(screen.getByLabelText("Mercimek çorbası")).toBeTruthy();
  });

  it("goes back to today's box when the picture is missing", async () => {
    await render(
      <RecipePicture recipe={soup} size={400}>
        <Text>eski kutu</Text>
      </RecipePicture>,
    );
    await fireEvent(screen.getByTestId("recipe-picture-mercimek-corbasi", hidden), "error");
    expect(screen.queryByTestId("recipe-picture-mercimek-corbasi", hidden)).toBeNull();
    expect(screen.getByText("eski kutu")).toBeTruthy();
  });

  it("a banner whose picture is missing disappears, also the next time", async () => {
    const other = { ...soup, id: "ezogelin-corbasi" };
    const first = await render(<RecipeBanner recipe={other} size={800} />);
    await fireEvent(screen.getByTestId("recipe-picture-ezogelin-corbasi", hidden), "error");
    expect(screen.toJSON()).toBeNull();
    await act(async () => first.unmount());
    await render(<RecipeBanner recipe={other} size={800} />);
    expect(screen.toJSON()).toBeNull();
  });

  it("shows nothing new for a household's own recipe or without a base address", async () => {
    await render(<RecipeBanner recipe={{ ...soup, householdId: "ev" }} size={800} />);
    expect(screen.toJSON()).toBeNull();
    delete process.env.EXPO_PUBLIC_RECIPE_IMAGE_BASE;
    await render(<RecipeBanner recipe={soup} size={800} />);
    expect(screen.toJSON()).toBeNull();
  });

  it("is on tonight's card, in the list and on the recipe page, and on none of them without a base address", async () => {
    await freshStore({ demo: true });
    const screens = [Today, Recipes, RecipePage];
    for (const base of [BASE, undefined]) {
      if (base) process.env.EXPO_PUBLIC_RECIPE_IMAGE_BASE = base;
      else delete process.env.EXPO_PUBLIC_RECIPE_IMAGE_BASE;
      for (const S of screens) {
        routerMock().__params.current = { id: "izmir-kofte" };
        const view = await render(<S />);
        const found = screen.queryAllByTestId(/^recipe-picture-/, hidden);
        if (base) expect(found.length).toBeGreaterThan(0);
        else expect(found).toHaveLength(0);
        await act(async () => view.unmount());
      }
    }
  }, 30000);
});
