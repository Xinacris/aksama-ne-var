import { describe, expect, it } from "vitest";
import { ledgerMonths, ledgerTotals, parseLedgerCsv, parseMoney, type LedgerInput } from "../../src/domain/ledger";

const row = (p: Partial<LedgerInput>): LedgerInput => ({ date: "2027-01-10", platform: "ios", item: "x", type: "sale", gross: 10, net: 7, currency: "TRY", ...p });

describe("ledger totals", () => {
  it("never adds different currencies together", () => {
    const t = ledgerTotals([row({}), row({ currency: "USD", gross: 5, net: 4 }), row({ gross: 0.1, net: 0.1 }), row({ gross: 0.2, net: 0.2 })]);
    expect(t.map((x) => [x.currency, x.gross, x.net])).toEqual([
      ["TRY", 10.3, 7.3],
      ["USD", 5, 4],
    ]);
  });
  it("subtracts refunds, fees and expenses", () => {
    const [t] = ledgerTotals([row({ gross: 100, net: 85 }), row({ type: "refund", gross: 20, net: 17 }), row({ type: "store_fee", gross: 5, net: 5 }), row({ type: "expense", gross: 60, net: 50 })]);
    expect(t).toEqual({ currency: "TRY", gross: 80, net: 13, sales: 100, refunds: 20, fees: 5, expenses: 50 });
  });
  it("lists months newest first, each on its own", () => {
    const m = ledgerMonths([row({ date: "2026-12-31" }), row({}), row({ currency: "EUR" })]);
    expect(m.map((x) => [x.month, x.totals.length])).toEqual([["2027-01", 2], ["2026-12", 1]]);
  });
  it("shows nothing for nothing", () => expect(ledgerTotals([])).toEqual([]));
});

describe("ledger CSV", () => {
  const head = "date,platform,item,type,gross,net,currency\n";
  it("reads commas, semicolons, quotes and both decimal styles", () => {
    expect(parseLedgerCsv(`${head}2027-01-02,ios,"Apple, yearly",expense,99.00,99.00,usd`).rows[0]).toMatchObject({ item: "Apple, yearly", gross: 99, currency: "USD" });
    expect(parseLedgerCsv("\uFEFFdate;platform;item;type;gross;net;currency\r\n2027-01-02;web;Sunucu;expense;1.234,50;1.234,50;TRY\r\n").rows[0]).toMatchObject({ gross: 1234.5, currency: "TRY" });
  });
  it("gives equal lines in one file their own key, and the same file the same keys", () => {
    const text = `${head}2027-01-02,ios,a,sale,1,1,TRY\n2027-01-02,ios,a,sale,1,1,TRY\n`;
    const keys = parseLedgerCsv(text).rows.map((r) => r.externalId);
    expect(new Set(keys).size).toBe(2);
    expect(parseLedgerCsv(text).rows.map((r) => r.externalId)).toEqual(keys);
  });
  it("adds nothing while a line is wrong, and says which", () => {
    const r = parseLedgerCsv(`${head}2027-01-02,ios,a,sale,1,1,TRY\n2027-02-30,ps5,a,sale,-1,1,TRY\n`);
    expect(r.rows).toEqual([]);
    expect(r.errors).toEqual([{ line: 3, field: "date" }, { line: 3, field: "platform" }, { line: 3, field: "gross" }]);
    expect(parseLedgerCsv("a,b\n1,2").errors.map((e) => e.field)).toContain("currency");
  });
  it("refuses an amount it can't be sure about", () => {
    expect(["1.234", "1,234", "abc", "", "1.234,5"].map(parseMoney)).toEqual([null, null, null, null, 1234.5]);
  });
});
