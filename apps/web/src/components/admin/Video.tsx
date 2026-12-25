"use client";

import { useState } from "react";
import { getLocale } from "@anv/core/i18n";
import type { VideoReport, VideoSettings, VideoSetup } from "@/server/admin/handler";
import { Button } from "../ui/Button";
import { TextField } from "../ui/Field";
import s from "./admin.module.css";
import { adminApi } from "./api";
import { a, type AdminKey } from "./strings";
import { useLoad } from "./useLoad";

export interface VideoData {
  settings: VideoSettings;
  report: VideoReport;
  setup: VideoSetup | null;
}

/** AI costs are fractions of a cent, so four decimals. */
export const usd = (n: number) => new Intl.NumberFormat(getLocale() === "en" ? "en-GB" : "tr-TR", { style: "currency", currency: "USD", currencyDisplay: "code", minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(n);

const SWITCHES = [
  ["rewardedAds", "vAds"],
  ["subscription", "vSub"],
  ["videoAnalysis", "vVideo"],
] as const;

function Settings({ data, onSaved }: { data: VideoData; onSaved: () => void }) {
  const [form, setForm] = useState({ ...data.settings, monthlyVideoLimit: String(data.settings.monthlyVideoLimit), dailyAiBudgetUsd: String(data.settings.dailyAiBudgetUsd) });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const number = (v: string) => (v.trim() ? Number(v.replace(",", ".")) : NaN);
  const orphan = form.videoAnalysis && !form.rewardedAds && !form.subscription;
  return (
    <form
      className={s.card}
      aria-labelledby="v-switches"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await adminApi<{ fields?: string[] }>("POST", "video", { ...form, monthlyVideoLimit: number(form.monthlyVideoLimit), dailyAiBudgetUsd: number(form.dailyAiBudgetUsd) });
        setBusy(false);
        const names: Record<string, AdminKey> = { monthlyVideoLimit: "vLimit", dailyAiBudgetUsd: "vBudget" };
        if (!r.ok) return setMessage({ bad: true, text: r.message ?? a("badEntry", { x: (r.body.fields ?? []).map((f) => (names[f] ? a(names[f]) : f)).join(", ") }) });
        setMessage({ bad: false, text: a("saved") });
        onSaved();
      }}
    >
      <h2 id="v-switches" className={s.h2}>
        {a("vSwitches")}
      </h2>
      {SWITCHES.map(([key, label]) => (
        <label key={key} className={s.stores}>
          <span>{a(label)}</span>
          <input type="checkbox" role="switch" className={s.switch} checked={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))} />
        </label>
      ))}
      <p className={orphan ? s.error : s.note} role={orphan ? "status" : undefined}>
        {a("vVideoNeeds")}
      </p>
      <p className={s.note}>{a("vOffNote")}</p>
      {data.settings.subscription && !form.subscription && data.report.activeSubscribers > 0 && (
        <p className={s.error} role="status">
          {a("vSubsLeft", { n: data.report.activeSubscribers })}
        </p>
      )}
      <div className={s.grid}>
        <TextField label={a("vLimit")} required inputMode="numeric" value={form.monthlyVideoLimit} onChange={(e) => setForm((f) => ({ ...f, monthlyVideoLimit: e.target.value }))} />
        <TextField label={a("vBudget")} required inputMode="decimal" value={form.dailyAiBudgetUsd} onChange={(e) => setForm((f) => ({ ...f, dailyAiBudgetUsd: e.target.value }))} />
      </div>
      <div className={s.actions}>
        <Button type="submit" disabled={busy}>
          {a("vSave")}
        </Button>
      </div>
      {message && (
        <p className={message.bad ? s.error : s.ok} role={message.bad ? "alert" : "status"}>
          {message.text}
        </p>
      )}
    </form>
  );
}

const failed = (stats: Record<string, number>) => Object.entries(stats).reduce((n, [k, v]) => n + (k.startsWith("failed_") ? v : 0), 0);

/** Recipe from video: the three switches, the limits, and what it brings and costs. */
export function Video() {
  const { data, load, state } = useLoad<VideoData>("video");
  if (!data) return state;
  const { report, setup } = data;
  const month = (m: string) => new Intl.DateTimeFormat(getLocale() === "en" ? "en-GB" : "tr-TR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));
  return (
    <>
      {state}
      <Settings data={data} onSaved={() => void load()} />
      {setup && (
        <section className={s.card} aria-labelledby="v-setup">
          <h2 id="v-setup" className={s.h2}>
            {a("vSetup")}
          </h2>
          {(Object.keys(setup) as (keyof VideoSetup)[]).map((k) => (
            <div key={k} className={s.stores}>
              <span>{a(`vs_${k}`)}</span>
              <span className={s.note}>{a(setup[k] ? "vReady" : "vMissing")}</span>
            </div>
          ))}
        </section>
      )}
      <section className={s.card} aria-labelledby="v-counters">
        <h2 id="v-counters" className={s.h2}>
          {a("vCounters")}
        </h2>
        <p>{a("vActive", { n: report.activeSubscribers })}</p>
        {report.testSubscribers > 0 && <p className={s.note}>{a("vTest", { n: report.testSubscribers })}</p>}
        <p>{a("vToday", { x: usd(report.spentToday) })}</p>
        {report.months.length === 0 ? (
          <p className={s.note}>{a("vEmpty")}</p>
        ) : (
          <div className={s.scroll}>
            <table className={s.table}>
              <caption className="visually-hidden">{a("vCounters")}</caption>
              <thead>
                <tr>
                  <th scope="col">{a("vMonth")}</th>
                  {(["vAdsDone", "vCache", "vCaption", "vVideoRoute", "vFailed", "vAiCost", "vPerVideo"] as const).map((k) => (
                    <th key={k} scope="col" className={s.num}>
                      {a(k)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.months.map((m) => (
                  <tr key={m.month}>
                    <th scope="row">{month(m.month)}</th>
                    <td className={s.num}>{m.stats.ads_completed ?? 0}</td>
                    <td className={s.num}>{m.stats.route_cache ?? 0}</td>
                    <td className={s.num}>{m.stats.route_caption ?? 0}</td>
                    <td className={s.num}>{m.stats.route_video ?? 0}</td>
                    <td className={s.num}>{failed(m.stats)}</td>
                    <td className={s.num}>{usd(m.aiCost)}</td>
                    {/* Every video that was read, with or without a recipe in it. */}
                    <td className={s.num}>{m.stats.video_started ? usd(m.videoCost / m.stats.video_started) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className={s.note}>{a("vCostNote")}</p>
      </section>
    </>
  );
}
