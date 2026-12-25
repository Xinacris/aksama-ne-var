import { GLOSSARY, HEAT_GUIDE, type GlossaryTerm } from "../../data/guidance/glossary";
import type { Locale } from "../i18n";

/** Words of the guidance someone new to cooking may not know, found in a line and explained on a tap. */
export { HEAT_GUIDE, type GlossaryTerm };

export interface TextPart {
  text: string;
  term?: GlossaryTerm;
}

const patterns = new Map<Locale, { term: GlossaryTerm; re: RegExp }[]>();
function patternsOf(locale: Locale) {
  let list = patterns.get(locale);
  if (!list) patterns.set(locale, (list = GLOSSARY.map((term) => ({ term, re: new RegExp(`(?<![\\p{L}\\d])(?:${term[locale].match})\\p{L}*`, "u") }))));
  return list;
}

/**
 * A line cut into plain text and glossary words. Each word is linked once per `seen` (one screen), so a
 * step doesn't turn into a list of links.
 */
export function glossaryParts(text: string, locale: Locale, seen: Set<string> = new Set()): TextPart[] {
  // Lower-casing keeps every position in Turkish and English (İ → i, I → ı).
  const low = text.toLocaleLowerCase(locale);
  if (low.length !== text.length) return [{ text }];
  const hits: { at: number; end: number; term: GlossaryTerm }[] = [];
  for (const { term, re } of patternsOf(locale)) {
    if (seen.has(term.id)) continue;
    const m = re.exec(low);
    if (m) hits.push({ at: m.index, end: m.index + m[0].length, term });
  }
  // Longer words win where two overlap.
  hits.sort((a, b) => a.at - b.at || b.end - a.end);
  const out: TextPart[] = [];
  let at = 0;
  for (const h of hits) {
    if (h.at < at) continue;
    if (h.at > at) out.push({ text: text.slice(at, h.at) });
    out.push({ text: text.slice(h.at, h.end), term: h.term });
    seen.add(h.term.id);
    at = h.end;
  }
  if (at < text.length || !out.length) out.push({ text: text.slice(at) });
  return out;
}
