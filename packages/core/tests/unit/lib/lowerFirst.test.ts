import { expect, it } from "vitest";
import { lowerFirst } from "@/lib/text";

it("lowers the first letter by the language's rules, and leaves foreign words readable", () => {
  expect(["Ispanak", "İrmik", "Un", ""].map((x) => lowerFirst(x, "tr"))).toEqual(["ıspanak", "irmik", "un", ""]);
  expect(lowerFirst("Instant maya", "tr")).toBe("instant maya");
  expect(lowerFirst("Instant yeast", "en")).toBe("instant yeast");
});
