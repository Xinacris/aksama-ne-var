import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import AyarlarPage from "@/app/(app)/ayarlar/page";
import BugunPage from "@/app/(app)/bugun/page";
import EslesmePage from "@/app/(app)/eslesme/page";
import ListePage from "@/app/(app)/liste/page";
import TarifPage from "@/app/(app)/tarif/[id]/page";
import Onboarding1 from "@/app/onboarding/1/page";
import { CookingMode } from "@/components/cooking/CookingMode";
import { selectList, useApp } from "@/store/app";
import { nav, router } from "../setup";
import { freshStore, soloUser } from "./helpers";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  Element.prototype.scrollIntoView = () => {};
});
beforeEach(() => {
  nav.params = {};
  nav.search = new URLSearchParams();
  router.push.mockClear();
  window.matchMedia = ((q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} })) as never;
});

const S = () => useApp.getState();
const id = (name: string) => S().recipes.find((r) => r.name === name)!.id;
const more = () => screen.getAllByRole("button", { name: "Bir kişi artır" })[0];

describe("how many people", () => {
  it("recipe page starts from the household and scales the amounts", async () => {
    await freshStore();
    await soloUser();
    await S().setHouseholdSize(1);
    nav.params = { id: id("Kuru fasulye") };
    render(<TarifPage />);
    const ing = screen.getByRole("region", { name: "Malzemeler" });
    expect(ing).toHaveTextContent("1 kişi");
    const forOne = ing.textContent;
    await userEvent.click(more());
    expect(ing).toHaveTextContent("2 kişi");
    expect(ing.textContent).not.toBe(forOne);
    expect(S().household!.householdSize).toBe(1);
  });

  it("a guest tonight grows tonight's meal and the list, never the household", async () => {
    await freshStore({ demo: true });
    const size = S().household!.householdSize;
    const before = JSON.stringify(selectList(S()).map((r) => r.quantityText));
    render(<BugunPage />);
    await userEvent.click(more());
    await userEvent.click(more());
    expect(S().planDays.find((d) => d.date === S().today)?.eaters).toBe(size! + 2);
    expect(S().household!.householdSize).toBe(size);
    expect(JSON.stringify(selectList(S()).map((r) => r.quantityText))).not.toBe(before);
  });

  it("cooking opens with the question; more people than planned lists what to get", async () => {
    await freshStore({ demo: true });
    render(<CookingMode id={S().today} />);
    expect(await screen.findByText("Bu yemeği kaç kişi yiyecek?")).toBeInTheDocument();
    expect(screen.queryByText("Fazladan gerekenler")).not.toBeInTheDocument();
    for (let i = 0; i < 4; i++) await userEvent.click(more());
    expect(await screen.findByText("Fazladan gerekenler")).toBeInTheDocument();
  });

  it("the list says when part of an item is already bought", async () => {
    await freshStore({ demo: true });
    for (const r of selectList(S())) if (!r.checkedBy) await S().toggleCheck(r);
    await S().setEaters(S().today, 12);
    expect(selectList(S()).some((r) => r.bought && !r.checkedBy)).toBe(true);
    window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} })) as never;
    render(<ListePage />);
    expect(screen.getAllByText("Bir kısmı alındı, bu kadarı eksik").length).toBeGreaterThan(0);
  });
});

describe("living alone", () => {
  it("onboarding asks how many live there; one person skips the partner step", async () => {
    await freshStore();
    await soloUser();
    render(<Onboarding1 />);
    expect(screen.getByText("Evde kaç kişi yaşıyor?")).toBeInTheDocument();
    expect(screen.getByText("2 kişi")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Bir kişi azalt" }));
    expect(screen.getByRole("button", { name: "Bir kişi azalt" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: /Devam/ }));
    expect(S().household!.householdSize).toBe(1);
    expect(router.push).toHaveBeenCalledWith(expect.stringContaining("son=1"));
  });

  it("a like is a pick: no match moment, the dish is in Seçtiklerim", async () => {
    await freshStore();
    await soloUser();
    await S().setHouseholdSize(1);
    render(<EslesmePage />);
    const dish = screen.getByRole("article").getAttribute("aria-label")!;
    await userEvent.click(screen.getByRole("button", { name: "Olur" }));
    expect(S().matches).toHaveLength(1);
    expect(S().notice?.text).toContain(dish);
    expect(screen.queryByRole("button", { name: /akşamına koy$/ })).not.toBeInTheDocument();
    expect(screen.getAllByText("Seçtiklerim").length).toBeGreaterThan(0);
  });

  it("settings change the size both ways and keep the invite reachable", async () => {
    await freshStore();
    await soloUser();
    await S().setHouseholdSize(1);
    render(<AyarlarPage />);
    expect(screen.getByLabelText("Davet linki")).toBeInTheDocument();
    await userEvent.click(more());
    expect(S().household!.householdSize).toBe(2);
    await userEvent.click(screen.getAllByRole("button", { name: "Bir kişi azalt" })[0]);
    expect(S().household!.householdSize).toBe(1);
  });

  it("'Yarına da kalsın' cooks two portions and plans tomorrow", async () => {
    await freshStore();
    await soloUser();
    await S().setHouseholdSize(1);
    await S().addToPlan({ date: S().today, slot: "ana", recipeId: id("Kuru fasulye"), source: "manual" });
    render(<BugunPage />);
    const keep = screen.getByRole("button", { name: "Yarına da kalsın (2 porsiyon)" });
    expect(keep).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(keep);
    expect(S().planItems.filter((i) => i.recipeId === id("Kuru fasulye")).map((i) => i.source).sort()).toEqual(["leftover", "manual"]);
    expect(within(document.body).getByRole("button", { name: "Yarına da kalsın (2 porsiyon)" })).toHaveAttribute("aria-pressed", "true");
  });
});
