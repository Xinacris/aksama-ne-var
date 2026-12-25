"use client";

import { useState } from "react";
import { Button } from "../ui/Button";
import { DishChip } from "../ui/Chip";
import s from "./admin.module.css";
import { adminApi } from "./api";
import { Catalog } from "./Catalog";
import { Ledger } from "./Ledger";
import { a } from "./strings";
import { Suggestions } from "./Suggestions";
import { Video } from "./Video";

const TABS = [
  ["ledger", "tabLedger"],
  ["suggestions", "tabSuggestions"],
  ["catalog", "tabCatalog"],
  ["video", "tabVideo"],
] as const;

export function AdminPanel() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("ledger");
  return (
    <main className={s.page}>
      <div className={s.head}>
        <h1 className={s.title}>{a("title")}</h1>
        <Button
          size="sm"
          variant="soft"
          onClick={async () => {
            await adminApi("POST", "logout");
            window.location.replace("/");
          }}
        >
          {a("signOut")}
        </Button>
      </div>
      <div className={s.chips} role="group" aria-label={a("title")}>
        {TABS.map(([id, label]) => (
          <DishChip key={id} selected={tab === id} onClick={() => setTab(id)}>
            {a(label)}
          </DishChip>
        ))}
      </div>
      {tab === "ledger" && <Ledger />}
      {tab === "suggestions" && <Suggestions />}
      {tab === "catalog" && <Catalog />}
      {tab === "video" && <Video />}
    </main>
  );
}
