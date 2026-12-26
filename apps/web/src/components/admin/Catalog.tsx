"use client";

import { useState } from "react";
import { getLocale } from "@anv/core/i18n";
import type { AdminAddition } from "@/server/admin/handler";
import { Button } from "../ui/Button";
import s from "./admin.module.css";
import { adminApi } from "./api";
import { Editor, type EditorStart } from "./Editor";
import { blankRecipe } from "./model";
import { a } from "./strings";
import { useLoad } from "./useLoad";

const day = (iso: string) => new Intl.DateTimeFormat(getLocale() === "en" ? "en-GB" : "tr-TR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));

export function Catalog() {
  const { data, load, state } = useLoad<{ items: AdminAddition[]; now: string }>("catalog");
  const [editing, setEditing] = useState<EditorStart | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (editing)
    return (
      <Editor
        start={editing}
        onClose={() => {
          setEditing(null);
          void load();
        }}
      />
    );
  return (
    <section className={s.card} aria-labelledby="c-title">
      <h2 id="c-title" className={s.h2}>
        {a("tabCatalog")}
      </h2>
      <div className={s.actions}>
        <Button size="sm" variant="secondary" onClick={() => setEditing({ recipe: blankRecipe(), scaling: null, status: "draft", publishAt: null, sourceUrl: null, suggestionHash: null, original: null, problems: [] })}>
          {a("newRecipe")}
        </Button>
      </div>
      {state}
      {error && (
        <p className={s.error} role="alert">
          {error}
        </p>
      )}
      {data && !data.items.length && <p className={s.note}>{a("catalogEmpty")}</p>}
      <ul className={s.list}>
        {data?.items.map((i) => {
          const live = i.status !== "draft" && !!i.publishAt && i.publishAt <= data.now;
          return (
            <li key={i.id} className={s.row}>
              <h3 className={s.rowTitle}>{i.recipe.title?.[getLocale()] || i.recipe.title?.tr || i.recipe.slug}</h3>
              <p className={s.note}>{live ? a("published") : i.publishAt ? a("scheduled", { d: day(i.publishAt) }) : a("draft")}</p>
              <div className={s.actions}>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setEditing({ recipe: { ...blankRecipe(), ...i.recipe }, scaling: (i.scaling as EditorStart["scaling"]) ?? null, guidance: (i.guidance as EditorStart["guidance"]) ?? null, status: live ? "live" : i.status === "draft" ? "draft" : "scheduled", publishAt: i.publishAt, sourceUrl: i.sourceUrl, suggestionHash: i.suggestionHash, original: null, problems: [] })}
                >
                  {a("edit")}
                </Button>
                {i.status === "draft" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      if (deleting !== i.id) return setDeleting(i.id);
                      const r = await adminApi("DELETE", `catalog/${i.id}`);
                      setDeleting(null);
                      setError(r.ok ? null : (r.message ?? a("unavailable")));
                      void load();
                    }}
                  >
                    {a(deleting === i.id ? "removeSure" : "remove")}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
