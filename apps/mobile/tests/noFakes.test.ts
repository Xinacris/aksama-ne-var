import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(path.join(dir, f)).isDirectory() ? files(path.join(dir, f)) : [path.join(dir, f)]));
const src = path.join(__dirname, "../src");
const core = path.join(__dirname, "../../../packages/core/src");

/** A pretend ad or purchase must be impossible in a build: nothing that ships may know the fakes. */
it("no shipped file imports from tests, and only src/monetization makes providers", () => {
  for (const f of [...files(src), ...files(core)].filter((x) => /\.tsx?$/.test(x))) {
    const text = readFileSync(f, "utf8");
    expect([f, /from\s+["'][^"']*(\/tests\/|fakes)|require\(["'][^"']*(\/tests\/|fakes)/.test(text)]).toEqual([f, false]);
    if (!f.includes(`${path.sep}monetization${path.sep}`) && !f.endsWith("monetization.ts")) expect([f, /:\s*(AdProvider|PurchaseProvider)\b/.test(text)]).toEqual([f, false]);
  }
});
it("the providers can't be switched to a pretend one by a setting", () => {
  for (const f of files(path.join(src, "monetization"))) expect([f, /fake|mock|EXPO_PUBLIC_[A-Z_]*(FAKE|MOCK)/i.test(readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""))]).toEqual([f, false]);
});
