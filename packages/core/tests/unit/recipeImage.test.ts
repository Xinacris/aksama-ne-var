import { describe, expect, it } from "vitest";
import { recipeImageBase, recipeImageUrl } from "../../src/domain/recipeImage";

const catalog = { id: "mercimek-corbasi", catalogId: "8a5bd0a0-0000-4000-8000-000000000000", householdId: null };
const BASE = "https://img.example.com/tarif/v1";

describe("recipe picture address", () => {
  it("points at the ready-made size of a catalog recipe", () => {
    expect(recipeImageUrl(BASE, catalog, 400)).toBe(`${BASE}/mercimek-corbasi-400.webp`);
    expect(recipeImageUrl(`${BASE}/`, catalog, 800)).toBe(`${BASE}/mercimek-corbasi-800.webp`);
    expect(recipeImageUrl("/tarif-gorselleri", catalog, 800)).toBe("/tarif-gorselleri/mercimek-corbasi-800.webp");
  });

  it("is null without a base address", () => {
    for (const raw of [undefined, "", "   ", "/", "//", "img.example.com", "javascript:alert(1)", "https://", "https://a.b/x y", "https://a.b/x?y=1"]) {
      expect(recipeImageBase(raw)).toBeNull();
      expect(recipeImageUrl(raw, catalog, 400)).toBeNull();
    }
  });

  it("leaves a household's own and imported recipes as they are", () => {
    expect(recipeImageUrl(BASE, { ...catalog, householdId: "h1" }, 400)).toBeNull();
    expect(recipeImageUrl(BASE, { ...catalog, catalogId: undefined }, 400)).toBeNull();
    expect(recipeImageUrl(BASE, { ...catalog, id: "../secret" }, 400)).toBeNull();
    expect(recipeImageUrl(BASE, null, 400)).toBeNull();
  });
});
