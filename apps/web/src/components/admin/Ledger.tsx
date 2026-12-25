"use client";

import { useRef, useState } from "react";
import { incomeByCategory, LEDGER_CATEGORIES, LEDGER_PLATFORMS, LEDGER_TYPES, ledgerMonths, ledgerTotals, parseMoney, type CurrencyTotal, type LedgerCategory, type LedgerEntry, type LedgerPlatform, type LedgerType } from "@anv/core/domain/ledger";
import { getLocale } from "@anv/core/i18n";
import { Button } from "../ui/Button";
import { DishChip } from "../ui/Chip";
import { SelectField, TextField } from "../ui/Field";
import s from "./admin.module.css";
import { adminApi } from "./api";
import { a, type AdminKey } from "./strings";
import { useLoad } from "./useLoad";
import { usd, type VideoData } from "./Video";

const money = (n: number, currency: string) => new Intl.NumberFormat(getLocale() === "en" ? "en-GB" : "tr-TR", { style: "currency", currency, currencyDisplay: "code" }).format(n);
const monthName = (m: string) => new Intl.DateTimeFormat(getLocale() === "en" ? "en-GB" : "tr-TR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));

function Totals({ totals, caption }: { totals: CurrencyTotal[]; caption: string }) {
  return (
    <div className={s.scroll}>
      <table className={s.table}>
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{a("currency")}</th>
            {(["sales", "refunds", "fees", "expenses", "net"] as const).map((k) => (
              <th key={k} scope="col" className={s.num}>
                {a(k)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {totals.map((t) => (
            <tr key={t.currency}>
              <th scope="row">{t.currency}</th>
              {(["sales", "refunds", "fees", "expenses", "net"] as const).map((k) => (
                <td key={k} className={s.num}>
                  {money(t[k], t.currency)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const today = () => new Date().toLocaleDateString("sv-SE");
const BLANK = { item: "", gross: "", net: "" };

export function Ledger() {
  const { data, load, state } = useLoad<{ rows: LedgerEntry[] }>("ledger");
  // Only an extra line: the ledger works without it.
  const { data: video } = useLoad<VideoData>("video");
  const [platform, setPlatform] = useState<LedgerPlatform | null>(null);
  const [form, setForm] = useState({ date: today(), platform: "ios" as LedgerPlatform, type: "expense" as LedgerType, currency: "TRY", category: "" as LedgerCategory | "", ...BLANK });
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const rows = (data?.rows ?? []).filter((r) => !platform || r.platform === platform);
  const aiCost = new Map((platform ? [] : (video?.report.months ?? [])).filter((m) => m.aiCost > 0).map((m) => [m.month, m.aiCost]));
  const months = [...ledgerMonths(rows), ...[...aiCost.keys()].filter((m) => !rows.some((r) => r.date.startsWith(m))).map((month) => ({ month, totals: [] }))].sort((x, y) => y.month.localeCompare(x.month));
  const cost = form.type === "expense" || form.type === "store_fee";

  async function add() {
    setBusy(true);
    const net = parseMoney(form.net || form.gross);
    const r = await adminApi<{ fields?: string[] }>("POST", "ledger", { ...form, category: cost ? null : form.category || null, gross: parseMoney(form.gross), net });
    setBusy(false);
    if (!r.ok) return setMessage({ bad: true, text: r.message ?? a("badEntry", { x: (r.body.fields ?? []).map((f) => a(f as AdminKey)).join(", ") }) });
    set(BLANK);
    setMessage({ bad: false, text: a("saved") });
    void load();
  }

  async function importCsv(f: File) {
    setBusy(true);
    const r = await adminApi<{ added?: number; skipped?: number; lines?: { line: number; field: string }[] }>("POST", "ledger/csv", { text: await f.text() });
    setBusy(false);
    if (file.current) file.current.value = "";
    if (!r.ok) return setMessage({ bad: true, text: r.message ?? a("csvBad", { x: (r.body.lines ?? []).map((l) => a("line", { n: l.line, f: l.field })).join("; ") || "CSV" }) });
    setMessage({ bad: false, text: a("csvDone", { a: r.body.added ?? 0, s: r.body.skipped ?? 0 }) });
    void load();
  }

  return (
    <>
      <div className={s.chips} role="group" aria-label={a("platform")}>
        <DishChip selected={!platform} onClick={() => setPlatform(null)}>
          {a("all")}
        </DishChip>
        {LEDGER_PLATFORMS.map((p) => (
          <DishChip key={p} selected={platform === p} onClick={() => setPlatform(p)}>
            {a(p)}
          </DishChip>
        ))}
      </div>
      <section className={s.card} aria-labelledby="l-total">
        <h2 id="l-total" className={s.h2}>
          {a("totals")}
        </h2>
        {state}
        {data && !rows.length && <p className={s.note}>{a(data.rows.length ? "ledgerEmptyFilter" : "ledgerEmpty")}</p>}
        {rows.length > 0 && (
          <>
            <Totals totals={ledgerTotals(rows)} caption={a("totals")} />
            <p className={s.note}>{a("perCurrency")}</p>
          </>
        )}
      </section>
      {data && (
        <section className={s.card} aria-labelledby="l-income">
          <h2 id="l-income" className={s.h2}>
            {a("income")}
          </h2>
          {incomeByCategory(rows).map(({ category, totals }) => (
            <div key={category} className={s.stores}>
              <span>{a(`cat_${category}`)}</span>
              <span className={totals.length ? undefined : s.note}>{totals.length ? totals.map((t) => money(t.net, t.currency)).join(" · ") : a("noIncome")}</span>
            </div>
          ))}
        </section>
      )}
      {months.length > 0 && (
        <section className={s.card} aria-labelledby="l-months">
          <h2 id="l-months" className={s.h2}>
            {a("months")}
          </h2>
          {months.map((m) => (
            <div key={m.month} className={s.row}>
              <h3 className={s.h3}>{monthName(m.month)}</h3>
              {aiCost.has(m.month) && (
                <div>
                  <p className={s.stores}>
                    <span>{a("aiCostRow")}</span>
                    <span>{usd(aiCost.get(m.month)!)}</span>
                  </p>
                  <p className={s.note}>{a("aiCostNote")}</p>
                </div>
              )}
              {m.totals.length > 0 && <Totals totals={m.totals} caption={monthName(m.month)} />}
              {m.totals.length > 0 && <div className={s.scroll}>
                <table className={s.table}>
                  <thead>
                    <tr>
                      {(["date", "platform", "item", "type"] as const).map((k) => (
                        <th key={k} scope="col">
                          {a(k)}
                        </th>
                      ))}
                      <th scope="col" className={s.num}>{a("gross")}</th>
                      <th scope="col" className={s.num}>{a("net")}</th>
                      <th scope="col">
                        <span className="visually-hidden">{a("remove")}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows
                      .filter((r) => r.date.startsWith(m.month))
                      .map((r) => (
                        <tr key={r.id}>
                          <td>{r.date}</td>
                          <td>{a(r.platform)}</td>
                          <td>{r.item}</td>
                          <td>{r.category ? `${a(r.type)} · ${a(`cat_${r.category}`)}` : a(r.type)}</td>
                          <td className={s.num}>{money(r.gross, r.currency)}</td>
                          <td className={s.num}>{money(r.net, r.currency)}</td>
                          <td>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={async () => {
                                if (deleting !== r.id) return setDeleting(r.id);
                                const out = await adminApi("DELETE", `ledger/${r.id}`);
                                setDeleting(null);
                                if (!out.ok) setMessage({ bad: true, text: out.message ?? a("unavailable") });
                                void load();
                              }}
                              aria-label={`${a(deleting === r.id ? "removeSure" : "remove")} ${r.item}`}
                            >
                              {a(deleting === r.id ? "removeSure" : "remove")}
                            </Button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>}
            </div>
          ))}
        </section>
      )}
      <form
        className={s.card}
        aria-labelledby="l-add"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <h2 id="l-add" className={s.h2}>
          {a("addEntry")}
        </h2>
        <div className={s.grid}>
          <TextField label={a("date")} type="date" required value={form.date} onChange={(e) => set({ date: e.target.value })} />
          <SelectField label={a("platform")} value={form.platform} onChange={(e) => set({ platform: e.target.value as LedgerPlatform })}>
            {LEDGER_PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {a(p)}
              </option>
            ))}
          </SelectField>
          <SelectField label={a("type")} value={form.type} onChange={(e) => set({ type: e.target.value as LedgerType })}>
            {LEDGER_TYPES.map((p) => (
              <option key={p} value={p}>
                {a(p)}
              </option>
            ))}
          </SelectField>
          {!cost && (
            <SelectField label={a("category")} value={form.category} onChange={(e) => set({ category: e.target.value as LedgerCategory | "" })}>
              <option value="">{a("cat_none")}</option>
              {LEDGER_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {a(`cat_${c}`)}
                </option>
              ))}
            </SelectField>
          )}
          <TextField label={a("item")} required maxLength={200} value={form.item} onChange={(e) => set({ item: e.target.value })} />
          <TextField label={a("gross")} required inputMode="decimal" value={form.gross} onChange={(e) => set({ gross: e.target.value })} />
          <TextField label={a("net")} required={!cost} inputMode="decimal" placeholder={cost ? form.gross : undefined} value={form.net} onChange={(e) => set({ net: e.target.value })} />
          <TextField label={a("currency")} required maxLength={3} value={form.currency} onChange={(e) => set({ currency: e.target.value.toUpperCase() })} />
        </div>
        <div className={s.actions}>
          <Button type="submit" disabled={busy}>
            {a("saveEntry")}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => file.current?.click()}>
            {a("csv")}
          </Button>
          <input ref={file} type="file" accept=".csv,text/csv" hidden data-testid="csv" onChange={(e) => e.target.files?.[0] && void importCsv(e.target.files[0])} />
        </div>
        {message && (
          <p className={message.bad ? s.error : s.ok} role={message.bad ? "alert" : "status"}>
            {message.text}
          </p>
        )}
        <p className={s.note}>{a("csvHint")}</p>
      </form>
      <section className={s.card} aria-labelledby="l-stores">
        <h2 id="l-stores" className={s.h2}>
          {a("stores")}
        </h2>
        {["App Store Connect", "Google Play", "AdMob"].map((n) => (
          <div key={n} className={s.stores}>
            <span>{n}</span>
            <span className={s.note}>{a("notConnected")}</span>
          </div>
        ))}
      </section>
    </>
  );
}
