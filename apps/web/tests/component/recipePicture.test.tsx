import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PhotoPlaceholder } from "@/components/ui/Misc";
import { RecipePicture } from "@/components/ui/RecipePicture";

const BASE = "https://img.example.com/v1";
const soup = { id: "mercimek-corbasi", name: "Mercimek çorbası", catalogId: "8a5bd0a0-0000-4000-8000-000000000000", householdId: null };

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_RECIPE_IMAGE_BASE", BASE));
afterEach(() => vi.unstubAllEnvs());

const today = () => render(<PhotoPlaceholder dish={soup.name} height={190} radius={24} />).container.innerHTML;

describe("recipe picture on the web", () => {
  it("loads the ready-made size directly and takes the recipe's name once it has arrived", () => {
    const { container } = render(<PhotoPlaceholder dish={soup.name} recipe={soup} size={800} height={190} />);
    const img = container.querySelector("img")!;
    expect(img.getAttribute("src")).toBe(`${BASE}/mercimek-corbasi-800.webp`);
    expect(img.getAttribute("srcset")).toBeNull();
    // Still loading: the box is announced as today.
    expect(screen.getByRole("img", { name: "Fotoğraf yeri: Mercimek çorbası" })).toHaveStyle({ height: "190px" });
    fireEvent.load(img);
    expect(screen.getByRole("img", { name: "Mercimek çorbası" })).toBe(img);
    expect(screen.queryByRole("img", { name: /Fotoğraf yeri/ })).toBeNull();
    expect(img.closest("div")).toHaveStyle({ height: "190px" });
  });

  it("falls back to today's box when the picture is missing", () => {
    const { container } = render(<PhotoPlaceholder dish={soup.name} recipe={soup} height={190} />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("img", { name: "Fotoğraf yeri: Mercimek çorbası" })).toHaveTextContent("Fotoğraf · Mercimek çorbası");
  });

  it("starts again when the box gets another recipe", () => {
    const { container, rerender } = render(<RecipePicture recipe={soup} size={400} />);
    fireEvent.error(container.querySelector("img")!);
    rerender(<RecipePicture recipe={{ ...soup, id: "karniyarik", name: "Karnıyarık" }} size={400} />);
    expect(container.querySelector("img")!.getAttribute("src")).toBe(`${BASE}/karniyarik-400.webp`);
  });

  it("draws exactly today's markup without a base address or for a household's own recipe", () => {
    const own = render(<PhotoPlaceholder dish={soup.name} recipe={{ ...soup, householdId: "ev" }} height={190} radius={24} />);
    expect(own.container.innerHTML).toBe(today());
    vi.stubEnv("NEXT_PUBLIC_RECIPE_IMAGE_BASE", "");
    const none = render(<PhotoPlaceholder dish={soup.name} recipe={soup} height={190} radius={24} />);
    expect(none.container.innerHTML).toBe(today());
  });
});
