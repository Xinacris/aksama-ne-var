import { describe, expect, it } from "vitest";
import { authProvidersUi } from "@/lib/flags";

describe("auth providers UI flag", () => {
  it("is off until the env switches it on: no buttons that lead nowhere", () => {
    expect(authProvidersUi(undefined)).toBe(false);
    expect(authProvidersUi("")).toBe(false);
    for (const off of ["0", "false", "OFF", " no "]) expect(authProvidersUi(off)).toBe(false);
    for (const on of ["1", "true", " ON "]) expect(authProvidersUi(on)).toBe(true);
  });
});
