"use client";

import { t } from "@anv/core/i18n";
import { LegalPage } from "@/components/LegalPage";
import { shell } from "@/components/SimpleShell";
import { buttonClass } from "@/components/ui/Button";

/** The owner's support address (set at build time); without it the public issue tracker is the contact. */
const EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
const ISSUES = "https://github.com/Xinacris/aksama-ne-var/issues";

export default function SupportPage() {
  return (
    <LegalPage page="support" sections={["q1", "q2", "q3"]}>
      <p className={shell.links}>
        {EMAIL && (
          <a className={buttonClass({ size: "md" })} href={`mailto:${EMAIL}`}>
            {t("legal.support.email")}
          </a>
        )}
        <a className={buttonClass({ size: "md", variant: EMAIL ? "secondary" : "primary" })} href={ISSUES} target="_blank" rel="noopener noreferrer">
          {t("legal.support.issues")}
        </a>
      </p>
      <p className={shell.note} style={{ textAlign: "left" }}>
        {t("legal.support.issuesNote")}
      </p>
    </LegalPage>
  );
}
