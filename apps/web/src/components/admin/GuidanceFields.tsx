import { guidanceHash, type Guidance, type GuidanceText } from "@anv/core/domain/guidance";
import { pantryEntry } from "@anv/core/data/seed/ingredients";
import { catalogToRecipe } from "@anv/core/recipes/load";
import type { CatalogRecipe } from "@anv/core/recipes/schema";
import { TextArea, TextField } from "../ui/Field";
import s from "./admin.module.css";
import { a } from "./strings";

type Step = { how: string; cue: string; rescue: string };
type Side = { equipment: string; prep: string; steps: Record<string, Step> };
/** As typed: one item per line. */
export type GuideForm = Record<"tr" | "en", Side>;

const LANGS = ["tr", "en"] as const;
const BLANK: Step = { how: "", cue: "", rescue: "" };
const lines = (x: string) => x.split("\n").map((l) => l.trim()).filter(Boolean);

export function guideForm(g: Guidance | null, keys: string[]): GuideForm {
  const side = (t?: GuidanceText): Side => ({
    equipment: t?.equipment.join("\n") ?? "",
    prep: t?.prep.join("\n") ?? "",
    steps: Object.fromEntries(keys.map((k, i) => [k, { how: t?.steps[i]?.how.join("\n") ?? "", cue: t?.steps[i]?.cue ?? "", rescue: t?.steps[i]?.rescue ?? "" }])),
  });
  return { tr: side(g?.tr), en: side(g?.en) };
}

/** null when every field is empty. Half-filled guidance is kept; saving lists what is missing. */
export function guidanceOf(f: GuideForm, keys: string[], recipe: CatalogRecipe): Guidance | null {
  const text = (x: Side): GuidanceText => ({
    equipment: lines(x.equipment),
    prep: lines(x.prep),
    steps: keys.map((k) => {
      const v = x.steps[k] ?? BLANK;
      return { how: lines(v.how), ...(v.cue.trim() ? { cue: v.cue.trim() } : {}), ...(v.rescue.trim() ? { rescue: v.rescue.trim() } : {}) };
    }),
  });
  const g = { tr: text(f.tr), en: text(f.en) };
  const written = LANGS.some((l) => g[l].equipment.length || g[l].prep.length || g[l].steps.some((x) => x.how.length || x.cue || x.rescue));
  if (!written) return null;
  // An ingredient the app doesn't know yet has no fingerprint; saving lists that problem first.
  const known = recipe.ingredients.every((i) => pantryEntry(i.pantryKey) && (!i.substitute || pantryEntry(i.substitute.pantryKey)));
  return { hash: known ? guidanceHash(catalogToRecipe(recipe)) : "0".repeat(16), ...g };
}

/** "Detaylı anlatım", written by hand. No AI here. */
export function GuidanceFields({ value, keys, onChange }: { value: GuideForm; keys: string[]; onChange: (v: GuideForm) => void }) {
  const lang = (l: "tr" | "en") => ` (${l.toUpperCase()})`;
  const set = (l: "tr" | "en", patch: Partial<Side>) => onChange({ ...value, [l]: { ...value[l], ...patch } });
  const setStep = (l: "tr" | "en", k: string, patch: Partial<Step>) => set(l, { steps: { ...value[l].steps, [k]: { ...(value[l].steps[k] ?? BLANK), ...patch } } });
  return (
    <details className={s.card}>
      <summary>{a("guidance")}</summary>
      <p className={s.note}>{a("guidanceNote", { ornek: "{{0}}" })}</p>
      <div className={s.block}>
        {LANGS.map((l) => (
          <TextArea key={l} rows={3} label={a("guideEquipment") + lang(l)} value={value[l].equipment} onChange={(e) => set(l, { equipment: e.target.value })} />
        ))}
        {LANGS.map((l) => (
          <TextArea key={l} rows={4} label={a("guidePrep") + lang(l)} value={value[l].prep} onChange={(e) => set(l, { prep: e.target.value })} />
        ))}
      </div>
      {keys.map((k, i) => (
        <div key={k} className={s.block}>
          {LANGS.map((l) => {
            const v = value[l].steps[k] ?? BLANK;
            return (
              <div key={l} className={s.block}>
                <TextArea rows={3} label={a("guideHow", { n: i + 1 }) + lang(l)} value={v.how} onChange={(e) => setStep(l, k, { how: e.target.value })} />
                <TextField label={a("guideCue", { n: i + 1 }) + lang(l)} value={v.cue} onChange={(e) => setStep(l, k, { cue: e.target.value })} />
                <TextField label={a("guideRescue", { n: i + 1 }) + lang(l)} value={v.rescue} onChange={(e) => setStep(l, k, { rescue: e.target.value })} />
              </div>
            );
          })}
        </div>
      ))}
    </details>
  );
}
