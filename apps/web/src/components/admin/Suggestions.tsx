"use client";

import { useState } from "react";
import type { CatalogRecipe } from "@anv/core/recipes/schema";
import { normalizeDishName } from "@anv/core/recipes/schema";
import type { SuggestionRecipe } from "@anv/core/services/suggestions";
import type { AdminSuggestion } from "@/server/admin/handler";
import { Button } from "../ui/Button";
import { DishChip } from "../ui/Chip";
import { TextField } from "../ui/Field";
import s from "./admin.module.css";
import { adminApi } from "./api";
import { Editor, type EditorStart } from "./Editor";
import { blankRecipe, fromSuggestion } from "./model";
import { a } from "./strings";
import { useLoad } from "./useLoad";

export function Original({ recipe, sourceUrl }: { recipe: SuggestionRecipe; sourceUrl: string | null }) {
  return (
    <div className={s.original}>
      <ul>
        {recipe.ingredients.map((i, n) => (
          <li key={n}>{[i.quantity, i.unit, i.name].filter(Boolean).join(" ")}</li>
        ))}
      </ul>
      <ol>
        {recipe.steps.map((x, n) => (
          <li key={n}>{x}</li>
        ))}
      </ol>
      {sourceUrl && (
        <p className={s.note}>
          {a("source")} ({a("ownerOnly")}):{" "}
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer nofollow">
            {sourceUrl}
          </a>
        </p>
      )}
    </div>
  );
}

export function Suggestions() {
  const { data, load, state } = useLoad<{ items: AdminSuggestion[] }>("suggestions");
  const [status, setStatus] = useState<AdminSuggestion["status"] | null>("new");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<EditorStart | null>(null);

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

  const q = normalizeDishName(query);
  const items = (data?.items ?? []).filter((i) => (!status || i.status === status) && (!q || [i.recipe.name, ...i.recipe.ingredients.map((x) => x.name)].some((n) => normalizeDishName(n).includes(q))));

  async function draft(i: AdminSuggestion) {
    setBusy(i.hash);
    setError(null);
    const r = await adminApi<{ draft: CatalogRecipe | null; problems?: string[]; reason?: string }>("POST", "suggestions/draft", { hash: i.hash });
    setBusy(null);
    if (r.status === 410) {
      setError(a("gone"));
      return void load();
    }
    if (r.status === 404) return setError(r.message);
    const base = { sourceUrl: i.sourceUrl, suggestionHash: i.hash, original: i.recipe, scaling: null, status: "draft" as const, publishAt: null };
    // Without a draft the numbers and names are carried over; the sentences are written by hand.
    if (r.body.draft) setEditing({ ...base, recipe: { ...blankRecipe(), ...r.body.draft }, problems: r.body.problems ?? [] });
    else setEditing({ ...base, recipe: fromSuggestion(i.recipe), problems: [], notice: a(r.body.reason === "no_ai" ? "aiMissing" : "aiFailed") });
  }

  return (
    <section className={s.card} aria-labelledby="s-title">
      <h2 id="s-title" className={s.h2}>
        {a("tabSuggestions")}
      </h2>
      <p className={s.note}>{a("suggestionsNote")}</p>
      <TextField label={a("search")} type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className={s.chips} role="group" aria-label={a("status")}>
        {(["new", "added", "dismissed", null] as const).map((v) => (
          <DishChip key={v ?? "all"} selected={status === v} onClick={() => setStatus(v)}>
            {a(v ?? "all")}
          </DishChip>
        ))}
      </div>
      {state}
      {error && (
        <p className={s.error} role="alert">
          {error}
        </p>
      )}
      {data && !items.length && <p className={s.note}>{a(data.items.length ? "nothingFound" : "suggestionsEmpty")}</p>}
      <ul className={s.list}>
        {items.map((i) => (
          <li key={i.hash} className={s.row}>
            <h3 className={s.rowTitle}>{i.recipe.name}</h3>
            <p className={s.note}>{[i.date, i.recipe.lang.toUpperCase(), i.count > 1 && a("times", { n: i.count }), !status && a(i.status)].filter(Boolean).join(" · ")}</p>
            <details>
              <summary>{a("show")}</summary>
              <Original recipe={i.recipe} sourceUrl={i.sourceUrl} />
            </details>
            <div className={s.actions}>
              {i.status !== "added" && (
                <>
                  <Button size="sm" disabled={!!busy} onClick={() => void draft(i)}>
                    {a(busy === i.hash ? "drafting" : "toCatalog")}
                  </Button>
                  <Button
                    size="sm"
                    variant="soft"
                    disabled={!!busy}
                    onClick={async () => {
                      const r = await adminApi("POST", "suggestions/status", { hash: i.hash, status: i.status === "new" ? "dismissed" : "new" });
                      setError(r.ok ? null : (r.message ?? a("unavailable")));
                      void load();
                    }}
                  >
                    {a(i.status === "new" ? "dismiss" : "undoDismiss")}
                  </Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
