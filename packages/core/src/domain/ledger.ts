import { z } from "zod";

/**
 * The owner's income and expenses (admin panel). Amounts are positive, the type gives the direction,
 * and different currencies are never added together: every total is per currency.
 */
export const LEDGER_PLATFORMS = ["ios", "android", "web"] as const;
export const LEDGER_TYPES = ["sale", "refund", "store_fee", "expense"] as const;
/** What brought the money in, where it is one of these two. */
export const LEDGER_CATEGORIES = ["ads", "subscription"] as const;
export type LedgerCategory = (typeof LEDGER_CATEGORIES)[number];
export type LedgerPlatform = (typeof LEDGER_PLATFORMS)[number];
export type LedgerType = (typeof LEDGER_TYPES)[number];

const money = z.number().finite().min(0).max(999_999_999_999);
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d));

export const ledgerInputSchema = z
  .object({
    date: isoDate,
    platform: z.enum(LEDGER_PLATFORMS),
    item: z.string().trim().min(1).max(200),
    type: z.enum(LEDGER_TYPES),
    gross: money,
    net: money,
    currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
    category: z.enum(LEDGER_CATEGORIES).nullable().optional(),
  })
  .strict();
export type LedgerInput = z.infer<typeof ledgerInputSchema>;
export interface LedgerEntry extends LedgerInput {
  id: string;
  source: "manual" | "csv" | "app_store" | "google_play";
}

/** What a store or ad network connection has to deliver. None is built yet; the panel shows them as not connected. */
export interface LedgerImporter {
  id: "app_store" | "google_play" | "admob";
  connected(): boolean;
  /** Rows since `since` (ISO date), each with the store's own key so a second run adds nothing. */
  fetch(since: string): Promise<(LedgerInput & { externalId: string })[]>;
}

export interface CurrencyTotal {
  currency: string;
  /** Sales minus refunds, before store fees and expenses. */
  gross: number;
  /** What stays: net sales minus net refunds, fees and expenses. */
  net: number;
  sales: number;
  refunds: number;
  fees: number;
  expenses: number;
}

const cents = (n: number) => Math.round(n * 100);

export function ledgerTotals(rows: readonly LedgerInput[]): CurrencyTotal[] {
  const by = new Map<string, CurrencyTotal>();
  for (const r of rows) {
    const c = by.get(r.currency) ?? { currency: r.currency, gross: 0, net: 0, sales: 0, refunds: 0, fees: 0, expenses: 0 };
    const sign = r.type === "sale" ? 1 : -1;
    if (r.type === "sale" || r.type === "refund") c.gross += sign * cents(r.gross);
    c.net += sign * cents(r.net);
    c[({ sale: "sales", refund: "refunds", store_fee: "fees", expense: "expenses" } as const)[r.type]] += cents(r.type === "sale" || r.type === "refund" ? r.gross : r.net);
    by.set(r.currency, c);
  }
  return [...by.values()]
    .sort((a, b) => a.currency.localeCompare(b.currency))
    .map((c) => ({ currency: c.currency, gross: c.gross / 100, net: c.net / 100, sales: c.sales / 100, refunds: c.refunds / 100, fees: c.fees / 100, expenses: c.expenses / 100 }));
}

/** Newest month first, each with its own per-currency totals. */
export function ledgerMonths(rows: readonly LedgerInput[]): { month: string; totals: CurrencyTotal[] }[] {
  const by = new Map<string, LedgerInput[]>();
  for (const r of rows) by.set(r.date.slice(0, 7), [...(by.get(r.date.slice(0, 7)) ?? []), r]);
  return [...by.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([month, list]) => ({ month, totals: ledgerTotals(list) }));
}

/** Income from ads and from subscriptions, each on its own, per currency (refunds and store fees taken off). */
export function incomeByCategory(rows: readonly LedgerInput[]): { category: LedgerCategory; totals: CurrencyTotal[] }[] {
  return LEDGER_CATEGORIES.map((category) => ({ category, totals: ledgerTotals(rows.filter((r) => r.category === category && r.type !== "expense")) }));
}

// ───────────────────────── CSV ─────────────────────────

export const LEDGER_CSV_HEADER = ["date", "platform", "item", "type", "gross", "net", "currency"] as const;

/** One CSV line → cells ("" inside quotes is a quote). */
function cells(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"' && cur === "") quoted = true;
    else if (ch === sep) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

/** "1234.5", "1234,5", "1.234,50" and "1,234.50"; null when it can't be read for sure. */
export function parseMoney(raw: string): number | null {
  let s = raw.replace(/[\s\u00a0]/g, "");
  const dot = s.lastIndexOf(".");
  const comma = s.lastIndexOf(",");
  if (dot >= 0 && comma >= 0) s = dot > comma ? s.replace(/,/g, "") : s.replace(/\./g, "").replace(",", ".");
  else if (comma >= 0) s = s.replace(",", ".");
  // "1.234" / "1,234" alone: thousands or decimals? Refuse rather than guess.
  if (/^\d{1,3}\.\d{3}$/.test(s) && !(dot >= 0 && comma >= 0)) return null;
  return /^\d+(\.\d{1,2})?$/.test(s) ? Number(s) : null;
}

export interface CsvResult {
  rows: (LedgerInput & { externalId: string })[];
  /** 1-based line numbers with what is wrong; nothing is imported while there are any. */
  errors: { line: number; field: string }[];
}

/** The ledger's CSV (comma or semicolon). The same line twice in one file counts twice; the same file twice adds nothing. */
export function parseLedgerCsv(text: string): CsvResult {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const head = lines[0] ?? "";
  const sep = head.split(";").length > head.split(",").length ? ";" : ",";
  const header = cells(head.toLowerCase(), sep);
  const missing = LEDGER_CSV_HEADER.filter((h) => !header.includes(h));
  if (missing.length) return { rows: [], errors: missing.map((field) => ({ line: 1, field })) };
  const rows: CsvResult["rows"] = [];
  const errors: CsvResult["errors"] = [];
  const seen = new Map<string, number>();
  lines.slice(1).forEach((line, n) => {
    if (!line.trim()) return;
    const c = cells(line, sep);
    const get = (h: string) => c[header.indexOf(h)] ?? "";
    const parsed = ledgerInputSchema.safeParse({ date: get("date"), platform: get("platform").toLowerCase(), item: get("item"), type: get("type").toLowerCase(), gross: parseMoney(get("gross")), net: parseMoney(get("net")), currency: get("currency"), ...(get("category") ? { category: get("category").toLowerCase() } : {}) });
    if (!parsed.success) {
      for (const field of new Set(parsed.error.issues.map((i) => String(i.path[0])))) errors.push({ line: n + 2, field });
      return;
    }
    const key = [...LEDGER_CSV_HEADER.map((h) => String(parsed.data[h])), ...(parsed.data.category ? [parsed.data.category] : [])].join("|");
    const times = (seen.get(key) ?? 0) + 1;
    seen.set(key, times);
    rows.push({ ...parsed.data, externalId: `${key}#${times}` });
  });
  return errors.length ? { rows: [], errors } : { rows, errors };
}
