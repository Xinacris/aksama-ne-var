"use client";

import { t } from "@anv/core/i18n";
import { AI_PROVIDER_NAMES } from "@anv/core/lib/devicePrefs";
import Link from "next/link";
import type { ReactNode } from "react";
import { shell, SimpleShell } from "./SimpleShell";

/** Gizlilik / Destek / Kullanım koşulları: public pages (no sign-in) that the stores and the phone app link to. */
export function LegalPage({ page, sections, updated, children }: { page: "privacy" | "support" | "terms"; sections: string[]; updated?: string; children?: ReactNode }) {
  return (
    <SimpleShell>
      <main className={shell.article}>
        <h1 className={shell.title}>{t(`legal.${page}.title`)}</h1>
        <p className={shell.lead}>{t(`legal.${page}.lead`)}</p>
        {children}
        {sections.map((k) => (
          <section key={k} className={shell.section}>
            <h2 className={shell.subtitle}>{t(`legal.${page}.${k}.title`)}</h2>
            <p>{t(`legal.${page}.${k}.text`, { names: AI_PROVIDER_NAMES })}</p>
          </section>
        ))}
        {updated && <p className={shell.note} style={{ textAlign: "left" }}>{t("legal.updated", { date: updated })}</p>}
        <p className={shell.links}>
          <Link href={page === "privacy" ? "/destek" : "/gizlilik"}>{t(page === "privacy" ? "legal.support.title" : "legal.privacy.title")}</Link>
          <Link href="/">{t("legal.toApp")}</Link>
        </p>
      </main>
    </SimpleShell>
  );
}
