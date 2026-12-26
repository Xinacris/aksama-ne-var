"use client";

import { useState } from "react";
import { UNITS, type Unit } from "@anv/core/data/models";
import { INGREDIENT_CATALOG } from "@anv/core/data/seed/ingredients";
import { SCALE_TYPES } from "@anv/core/data/seed/scalingDefaults";
import type { Guidance } from "@anv/core/domain/guidance";
import { templateBase, type RecipeScaling, type StepScaling } from "@anv/core/domain/scaling";
import { t } from "@anv/core/i18n";
import { newId } from "@anv/core/lib/id";
import { nextMonday } from "@anv/core/recipes/additions";
import { cuisineLabelKey } from "@anv/core/recipes/cuisines";
import { CATEGORIES, CUISINES, MEAL_SLOTS, TAG_VOCABULARY, type CatalogRecipe } from "@anv/core/recipes/schema";
import type { SuggestionRecipe } from "@anv/core/services/suggestions";
import type { AdminAddition } from "@/server/admin/handler";
import { Button } from "../ui/Button";
import { SelectField, TextArea, TextField } from "../ui/Field";
import s from "./admin.module.css";
import { adminApi } from "./api";
import { blankIngredient, blankStep, slugFrom } from "./model";
import { GuidanceFields, guidanceOf, guideForm, type GuideForm } from "./GuidanceFields";
import { NutritionCheck } from "./NutritionCheck";
import { a, type AdminKey } from "./strings";
import { Original } from "./Suggestions";

export interface EditorStart {
  recipe: CatalogRecipe;
  scaling: RecipeScaling | null;
  guidance?: Guidance | null;
  status: "draft" | "scheduled" | "live";
  publishAt: string | null;
  sourceUrl: string | null;
  suggestionHash: string | null;
  original: SuggestionRecipe | null;
  problems: string[];
  notice?: string;
}

type Ing = CatalogRecipe["ingredients"][number];
type Step = CatalogRecipe["steps"][number];
/** Labels are edited next to their ingredient or step, so moving and removing keeps them together. */
interface Form {
  r: Omit<CatalogRecipe, "ingredients" | "steps">;
  ingredients: { k: string; v: Ing; type: string }[];
  steps: { k: string; v: Step; label: StepScaling }[];
  minServings: string;
  /** Hand-written guidance; the steps' part is keyed like the steps, so moving one takes it along. */
  guide: GuideForm;
}

const toForm = ({ recipe, scaling, guidance }: EditorStart): Form => {
  const { ingredients, steps: written, ...r } = recipe;
  const steps = written.map((v, i) => ({ k: newId(), v, label: scaling?.steps?.[i] ?? {} }));
  return {
    r,
    ingredients: ingredients.map((v, i) => ({ k: newId(), v, type: scaling?.ingredients?.[i] ?? "" })),
    steps,
    guide: guideForm(guidance ?? null, steps.map((x) => x.k)),
    minServings: scaling?.minServings ? String(scaling.minServings) : "",
  };
};

const pair = (p: { tr: string; en: string } | null | undefined) => (p && (p.tr.trim() || p.en.trim()) ? p : null);

export function fromForm(f: Form): { recipe: CatalogRecipe; scaling: RecipeScaling | null; guidance: Guidance | null } {
  const recipe: CatalogRecipe = {
    ...f.r,
    slug: f.r.slug || slugFrom(f.r.title.en),
    ingredients: f.ingredients.map(({ v }) => ({ ...v, note: pair(v.note) })),
    steps: f.steps.map(({ v }) => v),
  };
  const ingredients = Object.fromEntries(f.ingredients.flatMap(({ type }, i) => (type ? [[String(i), type]] : [])));
  const steps = Object.fromEntries(
    f.steps.flatMap(({ v, label }, i) => {
      const { cue, text, servingsPerBatch, time } = label;
      const out: StepScaling = {
        ...(time ? { time } : {}),
        ...(time === "batch" && servingsPerBatch ? { servingsPerBatch } : {}),
        ...(pair(cue) ? { cue } : {}),
        // Amount placeholders only hold for the sentence they were written for.
        ...(text && templateBase(text.tr) === v.text.tr && templateBase(text.en) === v.text.en ? { text } : {}),
      };
      return Object.keys(out).length ? [[String(i), out]] : [];
    }),
  );
  const scaling = { ...(Object.keys(ingredients).length ? { ingredients } : {}), ...(Object.keys(steps).length ? { steps } : {}), ...(Number(f.minServings) ? { minServings: Number(f.minServings) } : {}) } as RecipeScaling;
  return { recipe, scaling: Object.keys(scaling).length ? scaling : null, guidance: guidanceOf(f.guide, f.steps.map((x) => x.k), recipe) };
}

const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
const int = (v: string) => Math.max(0, Math.round(num(v) || 0));

export function Editor({ start, onClose }: { start: EditorStart; onClose: () => void }) {
  const [f, setF] = useState<Form>(() => toForm(start));
  const [day, setDay] = useState((start.publishAt && start.status === "scheduled" ? new Date(start.publishAt) : nextMonday(new Date())).toISOString().slice(0, 10));
  const [status, setStatus] = useState(start.status);
  const [dirty, setDirty] = useState(start.suggestionHash !== null && !start.publishAt);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<"leave" | "now" | null>(null);
  const [result, setResult] = useState<{ bad: boolean; text: string; problems: string[] } | null>(start.problems.length ? { bad: true, text: a("draftProblems"), problems: start.problems } : null);

  const change = (patch: Partial<Form>) => {
    setF((x) => ({ ...x, ...patch }));
    setDirty(true);
  };
  const setR = (patch: Partial<Form["r"]>) => change({ r: { ...f.r, ...patch } });
  const setIng = (i: number, patch: Partial<Ing>, type?: string) => change({ ingredients: f.ingredients.map((x, n) => (n === i ? { k: x.k, v: { ...x.v, ...patch }, type: type ?? x.type } : x)) });
  const setStep = (i: number, patch: Partial<Step>, label?: StepScaling) => change({ steps: f.steps.map((x, n) => (n === i ? { k: x.k, v: { ...x.v, ...patch }, label: label ?? x.label } : x)) });

  async function save(action: "draft" | "schedule" | "now") {
    setBusy(true);
    setAsking(null);
    const { recipe, scaling, guidance } = fromForm(f);
    const r = await adminApi<{ item?: AdminAddition; problems?: string[] }>("POST", "catalog", {
      id: recipe.id,
      recipe,
      scaling,
      guidance,
      action,
      publishAt: action === "schedule" ? `${day}T03:00:00.000Z` : null,
      sourceUrl: start.sourceUrl,
      suggestionHash: start.suggestionHash,
    });
    setBusy(false);
    if (!r.ok) return setResult({ bad: true, text: r.message ?? a(r.status === 410 ? "gone" : "problems"), problems: r.body.problems ?? [] });
    setDirty(false);
    setStatus(action === "draft" ? "draft" : action === "now" ? "live" : "scheduled");
    const problems = r.body.problems ?? [];
    setResult({ bad: false, text: a(problems.length ? "savedWithProblems" : "saved"), problems });
  }

  return (
    <>
      <div className={s.actions}>
        <Button size="sm" variant="soft" onClick={() => (dirty ? setAsking("leave") : onClose())}>
          {a("back")}
        </Button>
        {asking === "leave" && (
          <>
            <span className={s.note}>{a("leaveSure")}</span>
            <Button size="sm" variant="secondary" onClick={onClose}>
              {a("leave")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAsking(null)}>
              {a("cancel")}
            </Button>
          </>
        )}
      </div>
      {start.notice && <p className={s.note}>{start.notice}</p>}
      {start.original && (
        <details className={s.card}>
          <summary>{a("original")}</summary>
          <Original recipe={start.original} sourceUrl={start.sourceUrl} />
        </details>
      )}
      {!start.original && start.sourceUrl && (
        <p className={s.note}>
          {a("source")} ({a("ownerOnly")}): {start.sourceUrl}
        </p>
      )}

      <section className={s.card} aria-labelledby="e-basics">
        <h2 id="e-basics" className={s.h2}>
          {a("basics")}
        </h2>
        <div className={s.grid}>
          {(["tr", "en"] as const).map((l) => (
            <TextField key={l} label={a(l === "tr" ? "titleTr" : "titleEn")} value={f.r.title[l]} onChange={(e) => setR({ title: { ...f.r.title, [l]: e.target.value } })} />
          ))}
          <TextField label={a("slug")} value={f.r.slug} placeholder={slugFrom(f.r.title.en)} onChange={(e) => setR({ slug: e.target.value })} />
          {(["tr", "en"] as const).map((l) => (
            <TextArea key={l} className={s.wide} rows={2} label={a(l === "tr" ? "descTr" : "descEn")} value={f.r.description?.[l] ?? ""} onChange={(e) => setR({ description: { tr: "", en: "", ...f.r.description, [l]: e.target.value } })} />
          ))}
          <SelectField label={a("cuisine")} value={f.r.cuisine} onChange={(e) => setR({ cuisine: e.target.value as CatalogRecipe["cuisine"] })}>
            {CUISINES.map((c) => (
              <option key={c} value={c}>
                {t(cuisineLabelKey(c, "long"))}
              </option>
            ))}
          </SelectField>
          <SelectField label={a("category")} value={f.r.category} onChange={(e) => setR({ category: e.target.value as CatalogRecipe["category"] })}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`category.${c}`)}
              </option>
            ))}
          </SelectField>
          <TextField label={a("servings")} inputMode="numeric" value={f.r.servings} onChange={(e) => setR({ servings: int(e.target.value) })} />
          <TextField label={a("prepMin")} inputMode="numeric" value={f.r.prepMinutes} onChange={(e) => setR({ prepMinutes: int(e.target.value) })} />
          <TextField label={a("cookMin")} inputMode="numeric" value={f.r.cookMinutes} onChange={(e) => setR({ cookMinutes: int(e.target.value) })} />
          <TextField label={a("waitMin")} inputMode="numeric" value={f.r.waitMinutes ?? ""} onChange={(e) => setR({ waitMinutes: int(e.target.value) || null })} />
          <TextField label={a("difficulty")} inputMode="numeric" value={f.r.difficulty} onChange={(e) => setR({ difficulty: int(e.target.value) as 1 })} />
          <TextField label={a("minServings")} inputMode="numeric" value={f.minServings} onChange={(e) => change({ minServings: e.target.value })} />
        </div>
        <fieldset className={s.block}>
          <legend className={s.h3}>{a("slots")}</legend>
          <div className={s.tags}>
            {MEAL_SLOTS.map((m) => (
              <label key={m}>
                <input type="checkbox" checked={f.r.mealSlots.includes(m)} onChange={(e) => setR({ mealSlots: MEAL_SLOTS.filter((x) => (x === m ? e.target.checked : f.r.mealSlots.includes(x))) })} />
                {a(m)}
              </label>
            ))}
          </div>
        </fieldset>
        <details>
          <summary>
            {a("tags")}: {f.r.tags.join(", ") || "—"}
          </summary>
          <div className={s.tags}>
            {[...new Set([...f.r.tags, ...TAG_VOCABULARY])].map((x) => (
              <label key={x}>
                <input type="checkbox" checked={f.r.tags.includes(x)} onChange={(e) => setR({ tags: e.target.checked ? [...f.r.tags, x] : f.r.tags.filter((y) => y !== x) })} />
                {x}
              </label>
            ))}
          </div>
        </details>
      </section>

      <section className={s.card} aria-labelledby="e-ing">
        <h2 id="e-ing" className={s.h2}>
          {a("ingredients")}
        </h2>
        <datalist id="pantry-keys">
          {INGREDIENT_CATALOG.map((c) => (
            <option key={c.key} value={c.key}>
              {c.name}
            </option>
          ))}
        </datalist>
        {f.ingredients.map(({ k, v, type }, i) => (
          <div key={k} className={s.block}>
            <div className={s.grid}>
              {(["tr", "en"] as const).map((l) => (
                <TextField key={l} label={a(l === "tr" ? "nameTr" : "nameEn")} value={v.name[l]} onChange={(e) => setIng(i, { name: { ...v.name, [l]: e.target.value } })} />
              ))}
              <Amount amount={v.amount} unit={v.unit} onChange={(p) => setIng(i, p)} />
              <TextField label={a("pantryKey")} list="pantry-keys" value={v.pantryKey} onChange={(e) => setIng(i, { pantryKey: e.target.value })} />
              {(["tr", "en"] as const).map((l) => (
                <TextField key={l} label={a(l === "tr" ? "noteTr" : "noteEn")} value={v.note?.[l] ?? ""} onChange={(e) => setIng(i, { note: { tr: "", en: "", ...v.note, [l]: e.target.value } })} />
              ))}
              <SelectField label={a("scaleType")} value={type} onChange={(e) => setIng(i, {}, e.target.value)}>
                <option value="">{a("scaleDefault")}</option>
                {SCALE_TYPES.map((x) => (
                  <option key={x} value={x}>
                    {a(x as AdminKey)}
                  </option>
                ))}
              </SelectField>
            </div>
            {v.substitute && (
              <div className={s.block}>
                <h3 className={s.h3}>{a("substitute")}</h3>
                <div className={s.grid}>
                  {(["tr", "en"] as const).map((l) => (
                    <TextField key={l} label={a(l === "tr" ? "nameTr" : "nameEn")} value={v.substitute!.name[l]} onChange={(e) => setIng(i, { substitute: { ...v.substitute!, name: { ...v.substitute!.name, [l]: e.target.value } } })} />
                  ))}
                  <Amount amount={v.substitute.amount} unit={v.substitute.unit} onChange={(p) => setIng(i, { substitute: { ...v.substitute!, ...p } })} />
                  <TextField label={a("pantryKey")} list="pantry-keys" value={v.substitute.pantryKey} onChange={(e) => setIng(i, { substitute: { ...v.substitute!, pantryKey: e.target.value } })} />
                  {(["tr", "en"] as const).map((l) => (
                    <TextField key={l} label={a(l === "tr" ? "noteTr" : "noteEn")} value={v.substitute!.note[l]} onChange={(e) => setIng(i, { substitute: { ...v.substitute!, note: { ...v.substitute!.note, [l]: e.target.value } } })} />
                  ))}
                </div>
              </div>
            )}
            <div className={s.actions}>
              <Button size="sm" variant="ghost" onClick={() =>
                  // Amount placeholders count ingredients by position: they don't survive a removal.
                  change({ ingredients: f.ingredients.filter((_, n) => n !== i), steps: f.steps.map((x) => ({ ...x, label: { ...x.label, text: undefined } })) })
                }>
                {a("remove")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setIng(i, { substitute: v.substitute ? null : { name: { tr: "", en: "" }, amount: null, unit: null, pantryKey: "", reason: "alcoholFree", note: { tr: "", en: "" } } })}
              >
                {v.substitute ? `${a("remove")}: ${a("substitute")}` : a("addSubstitute")}
              </Button>
            </div>
          </div>
        ))}
        <Button size="sm" variant="secondary" onClick={() => change({ ingredients: [...f.ingredients, { k: newId(), v: blankIngredient(), type: "" }] })}>
          {a("addIngredient")}
        </Button>
      </section>

      <section className={s.card} aria-labelledby="e-steps">
        <h2 id="e-steps" className={s.h2}>
          {a("steps")}
        </h2>
        {f.steps.map(({ k, v, label }, i) => (
          <div key={k} className={s.block}>
            {(["tr", "en"] as const).map((l) => (
              <TextArea key={l} rows={3} label={a(l === "tr" ? "stepTr" : "stepEn", { n: i + 1 })} value={v.text[l]} onChange={(e) => setStep(i, { text: { ...v.text, [l]: e.target.value } })} />
            ))}
            <div className={s.grid}>
              <TextField label={a("timer")} inputMode="numeric" value={v.timerSeconds ?? ""} onChange={(e) => setStep(i, { timerSeconds: int(e.target.value) || null })} />
              <SelectField label={a("timeType")} value={label.time ?? ""} onChange={(e) => setStep(i, {}, { ...label, time: (e.target.value || undefined) as StepScaling["time"] })}>
                <option value="">{a("timeNone")}</option>
                {(["fixed", "mass", "batch"] as const).map((x) => (
                  <option key={x} value={x}>
                    {a(`time_${x}`)}
                  </option>
                ))}
              </SelectField>
              {label.time === "batch" && <TextField label={a("perBatch")} inputMode="numeric" value={label.servingsPerBatch ?? ""} onChange={(e) => setStep(i, {}, { ...label, servingsPerBatch: int(e.target.value) || undefined })} />}
              {(["tr", "en"] as const).map((l) => (
                <TextField key={l} label={a(l === "tr" ? "cueTr" : "cueEn")} value={label.cue?.[l] ?? ""} onChange={(e) => setStep(i, {}, { ...label, cue: { tr: "", en: "", ...label.cue, [l]: e.target.value } })} />
              ))}
            </div>
            <div className={s.actions}>
              {i > 0 && (
                <Button size="sm" variant="ghost" onClick={() => change({ steps: f.steps.map((x, n) => (n === i - 1 ? f.steps[i] : n === i ? f.steps[i - 1] : x)) })}>
                  {a("up")}
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => change({ steps: f.steps.filter((_, n) => n !== i) })}>
                {a("remove")}
              </Button>
            </div>
          </div>
        ))}
        <Button size="sm" variant="secondary" onClick={() => change({ steps: [...f.steps, { k: newId(), v: blankStep(), label: {} }] })}>
          {a("addStep")}
        </Button>
      </section>

      <GuidanceFields value={f.guide} keys={f.steps.map((x) => x.k)} onChange={(guide) => change({ guide })} />

      <NutritionCheck recipe={fromForm(f).recipe} />

      <section className={s.card} aria-labelledby="e-publish">
        <h2 id="e-publish" className={s.h2}>
          {a("publish")}
        </h2>
        {result && (
          <div role={result.bad ? "alert" : "status"}>
            <p className={result.bad ? s.error : s.ok}>{result.text}</p>
            {result.problems.length > 0 && (
              <ul className={s.problems}>
                {result.problems.map((p) => (
                  <li key={p}>{p.replace(/Too small: expected string.*/, a("empty"))}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {status !== "live" && <TextField label={a("publishDay")} type="date" value={day} onChange={(e) => setDay(e.target.value)} />}
        <div className={s.actions}>
          {status === "live" ? (
            <Button disabled={busy} onClick={() => void save("now")}>
              {a("update")}
            </Button>
          ) : (
            <>
              <Button disabled={busy || !day} onClick={() => void save("schedule")}>
                {a("schedule")}
              </Button>
              <Button variant="outlineInk" disabled={busy} onClick={() => setAsking("now")}>
                {a("now")}
              </Button>
            </>
          )}
          <Button variant="secondary" disabled={busy} onClick={() => void save("draft")}>
            {a(status === "live" ? "unpublish" : "saveDraft")}
          </Button>
        </div>
        {asking === "now" && (
          <div className={s.actions}>
            <span className={s.note}>{a("nowSure")}</span>
            <Button size="sm" onClick={() => void save("now")}>
              {a("now")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAsking(null)}>
              {a("cancel")}
            </Button>
          </div>
        )}
      </section>
    </>
  );
}

function Amount({ amount, unit, onChange }: { amount: number | null | undefined; unit: Unit | null | undefined; onChange: (p: { amount?: number | null; unit?: Unit | null }) => void }) {
  // Typed text is kept as typed ("1," on the way to "1,5").
  const [text, setText] = useState(amount == null ? "" : String(amount));
  return (
    <>
      <TextField
        label={a("amount")}
        inputMode="decimal"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = num(e.target.value);
          onChange({ amount: n !== null && Number.isFinite(n) && n > 0 ? n : null });
        }}
      />
      <SelectField label={a("unit")} value={unit ?? ""} onChange={(e) => onChange({ unit: (e.target.value || null) as Unit | null })}>
        <option value="">{a("noUnit")}</option>
        {UNITS.map((u) => (
          <option key={u} value={u}>
            {u}
          </option>
        ))}
      </SelectField>
    </>
  );
}
