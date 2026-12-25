import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Linking, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { Recipe } from "@anv/core/data/models";
import { touchTarget } from "@anv/core/design/tokens";
import { glossaryParts, HEAT_GUIDE } from "@anv/core/domain/glossary";
import { renderGuidance, type GuidanceText } from "@anv/core/domain/guidance";
import { SAFETY_SOURCE, safetyFor } from "@anv/core/domain/safety";
import type { ScaledRecipe, StepView } from "@anv/core/domain/scaling";
import { recipeLabel } from "@anv/core/domain/shopping";
import { getLocale } from "@anv/core/i18n";
import { readDetailed, writeDetailed } from "@anv/core/lib/devicePrefs";
import { loadGuidance } from "@anv/core/recipes/guidance";
import { useMobileData } from "@/boot";
import { useTheme } from "@/theme";
import { Button, Card, Chip, Icon, Row, Sheet, Text } from "@/ui";

/** Until the device store is booted (and in tests), the choice lives in memory for the session. */
const memory = new Map<string, string>();
const memoryStore = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) };
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

/** "Detaylı anlatım / Kısa anlatım" (device-level, default detailed). */
export function useDetailed(): [boolean, (detailed: boolean) => void] {
  const store = useMobileData()?.store ?? memoryStore;
  const on = useSyncExternalStore(subscribe, () => readDetailed(store));
  const set = (v: boolean) => {
    writeDetailed(store, v);
    listeners.forEach((l) => l());
  };
  return [on, set];
}

const EMPTY = new Map<string, GuidanceText>();

/** Guidance of the dishes being cooked, in the current language: part of the app, so it is there offline. `raw`: untranslated recipes. */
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

export function GuidanceSwitch() {
  const { t } = useTranslation();
  const [detailed, setDetailed] = useDetailed();
  return (
    <Row>
      <Chip label={t("guidance.detailed")} selected={detailed} onPress={() => setDetailed(true)} />
      <Chip label={t("guidance.short")} selected={!detailed} onPress={() => setDetailed(false)} />
    </Row>
  );
}

type Term = { term: string; text: string };

/** Text with its cooking words underlined; a tap opens what they mean. */
function useTerms(): { line: (text: string, seen: Set<string>) => ReactNode; sheet: ReactNode } {
  const { t } = useTranslation();
  const locale = getLocale();
  const [term, setTerm] = useState<Term | null>(null);
  const [open, setOpen] = useState(false);
  return {
    line: (text, seen) =>
      glossaryParts(text, locale, seen).map((p, i) =>
        p.term ? (
          <Text
            key={i}
            accessibilityRole="link"
            onPress={() => {
              setTerm(p.term![locale]);
              setOpen(true);
            }}
            style={{ fontSize: undefined, lineHeight: undefined, textDecorationLine: "underline", textDecorationStyle: "dotted" }}
          >
            {p.text}
          </Text>
        ) : (
          p.text
        ),
      ),
    sheet: (
      <Sheet visible={open} onClose={() => setOpen(false)} title={term?.term ?? ""} closeLabel={t("common.close")}>
        <Text style={BIG}>{term?.text}</Text>
      </Sheet>
    ),
  };
}

/** Readable from a step back; grows with the phone's text size. */
const BIG = { fontSize: 19, lineHeight: 28 };

function HeatGuide() {
  const { t } = useTranslation();
  const locale = getLocale();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Row>
        <Button title={t("guidance.heat")} variant="ghost" size="sm" onPress={() => setOpen(true)} />
      </Row>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t("guidance.heat")} closeLabel={t("common.close")}>
        {HEAT_GUIDE.map((h) => (
          <View key={h.id} style={{ gap: 4 }}>
            <Text variant="h3">{h[locale].term}</Text>
            <Text>{h[locale].text}</Text>
          </View>
        ))}
        <Text variant="small">{t("guidance.heatNote")}</Text>
      </Sheet>
    </>
  );
}

/** "Başlamadan önce": what is needed and what to wash, peel and cut, to tick off. Then what keeps it safe. */
export function GuidancePrep({ dishes, raw, guidance }: { dishes: readonly ScaledRecipe[]; raw: ReadonlyMap<string, Recipe>; guidance: ReadonlyMap<string, GuidanceText> }) {
  const { t } = useTranslation();
  const { line, sheet } = useTerms();
  const locale = getLocale();
  const mine = dishes.filter((d) => guidance.has(d.id));
  const equipment = [...new Set(mine.flatMap((d) => guidance.get(d.id)!.equipment))];
  const notes = safetyFor(mine.map((d) => raw.get(d.id)!));
  const seen = new Set<string>();
  return (
    <>
      <Checklist title={t("guidance.equipment")} items={equipment.map((e) => ({ id: e, label: e, text: e }))} />
      {mine.map((d) => {
        const lines = guidance.get(d.id)!.prep.map((p) => renderGuidance(p, raw.get(d.id)!, d.servings));
        return lines.length ? (
          <Checklist
            key={d.id}
            title={dishes.length > 1 ? t("guidance.prepFor", { dish: recipeLabel(d) }) : t("guidance.prep")}
            items={lines.map((p, i) => ({ id: String(i), label: p, text: line(p, seen) }))}
          />
        ) : null;
      })}
      {notes.length > 0 && (
        <Card>
          <Text variant="h3">{t("guidance.safety")}</Text>
          {notes.map(({ note, limit }) => (
            <Text key={note.id}>
              {note[locale].text}
              {limit && note[locale].limit ? ` ${note[locale].limit}` : ""}
            </Text>
          ))}
          <Row>
            <Button title={t("guidance.safetySource", { name: SAFETY_SOURCE.name })} variant="ghost" size="sm" onPress={() => void Linking.openURL(SAFETY_SOURCE.url)} />
          </Row>
        </Card>
      )}
      <HeatGuide />
      {sheet}
    </>
  );
}

function Checklist({ title, items }: { title: string; items: { id: string; label: string; text: ReactNode }[] }) {
  const { colors } = useTheme();
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) => {
    const next = new Set(ticked);
    if (!next.delete(id)) next.add(id);
    setTicked(next);
  };
  return (
    <Card>
      <Text variant="h3">{title}</Text>
      {items.map((it) => {
        const on = ticked.has(it.id);
        return (
          <View key={it.id} style={{ flexDirection: "row", alignItems: "flex-start" }}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={it.label}
              onPress={() => toggle(it.id)}
              style={{ minWidth: touchTarget, minHeight: touchTarget, justifyContent: "center" }}
            >
              <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: on ? 0 : 2, borderColor: colors.ink2, backgroundColor: on ? colors.ink : undefined, alignItems: "center", justifyContent: "center" }}>
                {on && <Icon name="check" size={18} color={colors.bg} />}
              </View>
            </Pressable>
            <Text style={{ flex: 1, paddingTop: 10, paddingBottom: 6, textDecorationLine: on ? "line-through" : "none" }} color={on ? colors.ink2 : undefined}>
              {it.text}
            </Text>
          </View>
        );
      })}
    </Card>
  );
}

/** Label cues are half sentences ("suyu berrak akınca"). */
const sentence = (x: string) => `${x.charAt(0).toLocaleUpperCase(getLocale())}${x.slice(1)}.`;

/** Under the recipe's own step: how to do it, how to tell, what to do when it goes wrong. */
export function GuidanceStep({ raw, text, step, view }: { raw: Recipe; text: GuidanceText; step: number; /** The step as scaled: its people, and the cue every recipe already has. */ view: StepView | null }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { line, sheet } = useTerms();
  const g = text.steps[step];
  const seen = new Set<string>();
  const show = (x: string) => line(renderGuidance(x, raw, view?.servings ?? raw.servings), seen);
  const cue = g.cue ?? (view?.cue ? sentence(view.cue) : null);
  return (
    <View style={{ gap: 16, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 16 }}>
      <View style={{ gap: 10 }}>
        <Text variant="h3" accessibilityRole="header">{t("guidance.how")}</Text>
        {g.how.map((x, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 10 }}>
            <Text weight="bold" color={colors.ink2} style={BIG}>
              {i + 1}.
            </Text>
            <Text style={[BIG, { flex: 1 }]}>{show(x)}</Text>
          </View>
        ))}
      </View>
      {cue && (
        <View style={{ gap: 4 }}>
          <Text variant="h3" accessibilityRole="header">{t("guidance.cue")}</Text>
          <Text style={BIG}>{show(cue)}</Text>
        </View>
      )}
      {g.rescue && (
        <View style={{ gap: 4 }}>
          <Text variant="h3" accessibilityRole="header">{t("guidance.rescue")}</Text>
          <Text style={BIG}>{show(g.rescue)}</Text>
        </View>
      )}
      {sheet}
    </View>
  );
}
