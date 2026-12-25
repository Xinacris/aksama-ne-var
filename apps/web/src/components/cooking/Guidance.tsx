"use client";

import type { Recipe } from "@anv/core/data/models";
import { renderGuidance, type GuidanceText } from "@anv/core/domain/guidance";
import type { ScaledRecipe, StepView } from "@anv/core/domain/scaling";
import { recipeLabel } from "@anv/core/domain/shopping";
import { getLocale, t } from "@anv/core/i18n";
import { loadGuidance } from "@anv/core/recipes/guidance";
import { Fragment, useEffect, useId, useState, useSyncExternalStore, type ReactNode } from "react";
import settings from "@/app/(app)/ayarlar/page.module.css";
import { preferences } from "@/data/preferences";
import { DishChip } from "../ui/Chip";
import { Dialog } from "../ui/Dialog";
import s from "./Guidance.module.css";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
/** "Detaylı anlatım / Kısa anlatım" (device-level, default detailed). */
export const useDetailed = () => useSyncExternalStore(subscribe, () => preferences.getDetailed(), () => true);
const setDetailed = (v: boolean) => {
  preferences.setDetailed(v);
  listeners.forEach((l) => l());
};

/** Guidance of the dishes being cooked, in the current language. Empty until it is there, and for dishes without any. `raw`: untranslated recipes. */
export function useGuidance(raw: readonly (Recipe | undefined)[]): Map<string, GuidanceText> {
  const locale = getLocale();
  const recipes = raw.filter((r): r is Recipe => !!r);
  const key = `${locale}|${recipes.map((r) => `${r.id}@${r.updatedAt}`).join("|")}`;
  const [got, setGot] = useState<{ key: string; map: Map<string, GuidanceText> } | null>(null);
  useEffect(() => {
    let alive = true;
    void Promise.all(recipes.map(async (r) => [r.id, await loadGuidance(r, locale)] as const)).then((rows) => {
      if (alive) setGot({ key, map: new Map(rows.filter((x): x is readonly [string, GuidanceText] => !!x[1])) });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` names the recipes and the language
  }, [key]);
  return got?.key === key ? got.map : EMPTY;
}
const EMPTY = new Map<string, GuidanceText>();

type Glossary = typeof import("@anv/core/domain/glossary");
type Safety = typeof import("@anv/core/domain/safety");
let extras: { glossary: Glossary; safety: Safety } | null = null;
/** Glossary and safety notes: their own files, fetched with the first guidance. */
function useExtras() {
  const [x, setX] = useState(extras);
  useEffect(() => {
    if (x) return;
    let alive = true;
    void Promise.all([import("@anv/core/domain/glossary"), import("@anv/core/domain/safety")]).then(
      ([glossary, safety]) => {
        extras = { glossary, safety };
        if (alive) setX(extras);
      },
      () => {}, // offline: plain text
    );
    return () => {
      alive = false;
    };
  }, [x]);
  return x;
}

export function GuidanceSwitch() {
  const detailed = useDetailed();
  return (
    <div className={s.switch} role="group" aria-label={t("guidance.title")}>
      <DishChip selected={detailed} onClick={() => setDetailed(true)}>
        {t("guidance.detailed")}
      </DishChip>
      <DishChip selected={!detailed} onClick={() => setDetailed(false)}>
        {t("guidance.short")}
      </DishChip>
    </div>
  );
}

/** Ayarlar: the same choice. */
export function GuidanceSetting() {
  return (
    <section className={settings.card} aria-labelledby="a-anlatim">
      <h2 id="a-anlatim" className={settings.cardTitle}>
        {t("guidance.title")}
      </h2>
      <GuidanceSwitch />
      <p className={settings.note}>{t("guidance.settingNote")}</p>
    </section>
  );
}

type Term = { term: string; text: string };

/** Text with its cooking words underlined; a tap opens what they mean. */
function useTerms(): { line: (text: string, seen: Set<string>) => ReactNode; sheet: ReactNode } {
  const x = useExtras();
  const locale = getLocale();
  const [term, setTerm] = useState<Term | null>(null);
  const [open, setOpen] = useState(false);
  return {
    line: (text, seen) =>
      x
        ? x.glossary.glossaryParts(text, locale, seen).map((p, i) =>
            p.term ? (
              <button
                key={i}
                type="button"
                className={s.term}
                aria-haspopup="dialog"
                onClick={() => {
                  setTerm(p.term![locale]);
                  setOpen(true);
                }}
              >
                {p.text}
              </button>
            ) : (
              <Fragment key={i}>{p.text}</Fragment>
            ),
          )
        : text,
    sheet: (
      <Dialog open={open} onClose={() => setOpen(false)} readOnly title={term?.term ?? ""}>
        <p className={s.termText}>{term?.text}</p>
      </Dialog>
    ),
  };
}

export function HeatGuide() {
  const x = useExtras();
  const [open, setOpen] = useState(false);
  const locale = getLocale();
  if (!x) return null;
  return (
    <>
      <button type="button" className={s.link} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {t("guidance.heat")}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} readOnly title={t("guidance.heat")}>
        {x.glossary.HEAT_GUIDE.map((h) => (
          <div key={h.id} className={s.heat}>
            <h3 className={s.label}>{h[locale].term}</h3>
            <p className={s.termText}>{h[locale].text}</p>
          </div>
        ))}
        <p className={s.quiet}>{t("guidance.heatNote")}</p>
      </Dialog>
    </>
  );
}

/** "Başlamadan önce": what is needed and what to wash, peel and cut, to tick off. Then what keeps it safe. */
export function GuidancePrep({ dishes, raw, guidance }: { dishes: readonly ScaledRecipe[]; raw: ReadonlyMap<string, Recipe>; guidance: ReadonlyMap<string, GuidanceText> }) {
  const { line, sheet } = useTerms();
  const x = useExtras();
  const locale = getLocale();
  const mine = dishes.filter((d) => guidance.has(d.id));
  const equipment = [...new Set(mine.flatMap((d) => guidance.get(d.id)!.equipment))];
  const notes = x ? x.safety.safetyFor(mine.map((d) => raw.get(d.id)!)) : [];
  const seen = new Set<string>();
  return (
    <>
      <Checklist title={t("guidance.equipment")} items={equipment.map((e, i) => ({ id: String(i), text: e }))} />
      {mine.map((d) => {
        const r = raw.get(d.id)!;
        const prep = guidance.get(d.id)!.prep;
        return prep.length ? (
          <Checklist
            key={d.id}
            title={dishes.length > 1 ? t("guidance.prepFor", { dish: recipeLabel(d) }) : t("guidance.prep")}
            items={prep.map((p, i) => ({ id: String(i), text: line(renderGuidance(p, r, d.servings), seen) }))}
          />
        ) : null;
      })}
      {notes.length > 0 && (
        <section className={s.safety} aria-labelledby="pisir-guvenli">
          <h2 id="pisir-guvenli" className={s.label}>
            {t("guidance.safety")}
          </h2>
          <ul className={s.notes}>
            {notes.map(({ note, limit }) => (
              <li key={note.id}>
                {note[locale].text}
                {limit && note[locale].limit ? ` ${note[locale].limit}` : ""}
              </li>
            ))}
          </ul>
          <a className={s.source} href={x!.safety.SAFETY_SOURCE.url} target="_blank" rel="noopener noreferrer">
            {t("guidance.safetySource", { name: x!.safety.SAFETY_SOURCE.name })}
          </a>
        </section>
      )}
      <HeatGuide />
      {sheet}
    </>
  );
}

function Checklist({ title, items }: { title: string; items: { id: string; text: ReactNode }[] }) {
  const id = useId();
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className={s.label}>
        {title}
      </h2>
      <ul className={s.checks}>
        {items.map((it) => (
          <li key={it.id} className={s.check}>
            <label className={s.box}>
              <input
                type="checkbox"
                id={`${id}-${it.id}`}
                aria-labelledby={`${id}-${it.id}-t`}
                checked={ticked.has(it.id)}
                onChange={(e) => {
                  const next = new Set(ticked);
                  if (e.target.checked) next.add(it.id);
                  else next.delete(it.id);
                  setTicked(next);
                }}
              />
            </label>
            <span id={`${id}-${it.id}-t`} className={ticked.has(it.id) ? s.ticked : undefined}>
              {it.text}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Label cues are half sentences ("suyu berrak akınca"). */
const sentence = (x: string) => `${x.charAt(0).toLocaleUpperCase(getLocale())}${x.slice(1)}.`;

/** Under the recipe's own step: how to do it, how to tell, what to do when it goes wrong. */
export function GuidanceStep({ raw, text, step, view }: { raw: Recipe; text: GuidanceText; step: number; /** The step as scaled: its people, and the cue every recipe already has. */ view: StepView | null }) {
  const { line, sheet } = useTerms();
  const g = text.steps[step];
  const seen = new Set<string>();
  const show = (x: string) => line(renderGuidance(x, raw, view?.servings ?? raw.servings), seen);
  const cue = g.cue ?? (view?.cue ? sentence(view.cue) : null);
  return (
    <div className={s.step}>
      <h2 className={s.label}>{t("guidance.how")}</h2>
      <ol className={s.how}>
        {g.how.map((x, i) => (
          <li key={i}>{show(x)}</li>
        ))}
      </ol>
      {cue && (
        <div className={s.block}>
          <h2 className={s.label}>{t("guidance.cue")}</h2>
          <p>{show(cue)}</p>
        </div>
      )}
      {g.rescue && (
        <div className={s.block}>
          <h2 className={s.label}>{t("guidance.rescue")}</h2>
          <p>{show(g.rescue)}</p>
        </div>
      )}
      {sheet}
    </div>
  );
}
