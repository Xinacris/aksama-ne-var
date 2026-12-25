import { t } from "../i18n";
/**
 * Durations in recipe text. Turkish: "20 dakika", "yarım saat", "10-15 dk"
 * (upper bound), "1 saat 15 dakika", "bir buçuk saat", "45 saniye".
 * Used by the cooking mode timers and the import parser.
 */

const ONES: Record<string, number> = { bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9 };
const TENS: Record<string, number> = { on: 10, yirmi: 20, otuz: 30, kırk: 40, elli: 50, altmış: 60, yetmiş: 70, seksen: 80, doksan: 90 };
const FRACTIONS: Record<string, number> = { yarım: 0.5, çeyrek: 0.25 };

const WORD = `(?:(?:${Object.keys(TENS).join("|")})(?:\\s+(?:${Object.keys(ONES).join("|")}))?|${Object.keys(ONES).join("|")}|${Object.keys(FRACTIONS).join("|")})`;
const NUM = `(?:\\d+(?:[.,]\\d+)?|${WORD})`;
const RANGE = `\\s*(?:-|–|—|ila|ile|ya\\s+da|veya|\\/)\\s*`;
const UNIT = `(saat\\p{L}*|sa\\.?(?!\\p{L})|dakika\\p{L}*|dk\\.?(?!\\p{L})|saniye\\p{L}*|sn\\.?(?!\\p{L}))`;
const PATTERN = new RegExp(`(?<![\\p{L}\\d])(${NUM})(?:${RANGE}(${NUM}))?(\\s*buçuk)?\\s*${UNIT}`, "giu");
const TAIL = new RegExp(`^\\s*(?:ve\\s+)?(${NUM})\\s*(dakika\\p{L}*|dk\\.?(?!\\p{L}))`, "iu");

export function wordNumber(raw: string): number | null {
  const t = raw.trim().toLocaleLowerCase("tr").replace(/\s+/g, " ");
  if (/^\d+(?:[.,]\d+)?$/.test(t)) return Number(t.replace(",", "."));
  if (t in FRACTIONS) return FRACTIONS[t];
  if (t in ONES) return ONES[t];
  const [a, b] = t.split(" ");
  if (a in TENS) return TENS[a] + (b ? ONES[b] ?? NaN : 0) || null;
  return null;
}

function unitSeconds(unit: string): number {
  const u = unit.toLocaleLowerCase("tr");
  if (u.startsWith("sa") && !u.startsWith("san")) return 3600;
  if (u.startsWith("san") || u.startsWith("sn")) return 1;
  return 60;
}

export interface FoundDuration {
  /** Seconds; ranges use the upper bound. */
  seconds: number;
  /** The words as written, e.g. "10-15 dk". */
  text: string;
  index: number;
}

const EN_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, "forty-five": 45, fifty: 50, sixty: 60, ninety: 90, "half an": 0.5, "half a": 0.5, "a quarter of an": 0.25, "a couple of": 2 };
const EN_NUM = `(?:\\d+(?:\\.\\d+)?|${Object.keys(EN_WORDS)
  .sort((a, b) => b.length - a.length)
  .join("|")})`;
const EN_UNIT = `(hours?|hrs?|h|minutes?|mins?|seconds?|secs?)(?![\\p{L}])\\.?`;
const EN_PATTERN = new RegExp(
  `(?<![\\p{L}\\d.])(${EN_NUM})(?:\\s*(?:-|–|—|to|or)\\s*(${EN_NUM}))?(\\s+and a half)?(?:\\s+(?:more|extra|further))?\\s*-?\\s*${EN_UNIT}(?:\\s*(?:and\\s+)?(${EN_NUM})\\s*(?:minutes?|mins?|min)(?!\\p{L}))?`,
  "giu",
);
const enNumber = (raw: string): number => EN_WORDS[raw.toLowerCase()] ?? Number(raw);

/** "10-15 minutes", "1 h 15 min", "half an hour", "one and a half hours". */
function findEnglish(text: string): FoundDuration[] {
  const out: FoundDuration[] = [];
  for (const m of text.matchAll(EN_PATTERN)) {
    const [all, a, b, half, unit, tail] = m;
    const u = unit.toLowerCase();
    const per = u.startsWith("h") ? 3600 : u.startsWith("s") ? 1 : 60;
    // "a minute" is a figure of speech more often than a time to set, unless something is done "for a minute".
    if (/^an?$/i.test(a) && per !== 3600 && !/\bfor\s+$/i.test(text.slice(0, m.index))) continue;
    let seconds = Math.round((Math.max(enNumber(a), b ? enNumber(b) : 0) + (half ? 0.5 : 0)) * per);
    if (tail && per === 3600) seconds += Math.round(enNumber(tail) * 60);
    if (seconds > 0 && seconds <= 12 * 3600) out.push({ seconds, text: all.trim(), index: m.index });
  }
  return out;
}

/** Every duration mentioned in a step (Turkish or English), in order. Longer than 12 hours ("bir gece") is ignored. */
export function findDurations(text: string): FoundDuration[] {
  const out = findTurkish(text);
  return out.length ? out : findEnglish(text);
}

function findTurkish(text: string): FoundDuration[] {
  const out: FoundDuration[] = [];
  PATTERN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = PATTERN.exec(text))) {
    const [, a, b, half, unit] = m;
    const lo = wordNumber(a);
    const hi = b ? wordNumber(b) : null;
    let value = Math.max(lo ?? 0, hi ?? 0);
    if (!value) continue;
    if (half) value += 0.5;
    let seconds = Math.round(value * unitSeconds(unit));
    let end = m.index + m[0].length;
    if (unitSeconds(unit) === 3600) {
      const tail = TAIL.exec(text.slice(end));
      const extra = tail ? wordNumber(tail[1]) : null;
      if (tail && extra) {
        seconds += Math.round(extra * 60);
        end += tail[0].length;
        PATTERN.lastIndex = end;
      }
    }
    if (seconds <= 0 || seconds > 12 * 3600) continue;
    out.push({ seconds, text: text.slice(m.index, end).trim(), index: m.index });
  }
  return out;
}

/** First duration in minutes (rounded up), or null. */
export function parseDurationMinutes(text: string): number | null {
  const d = findDurations(text)[0];
  return d ? Math.max(1, Math.ceil(d.seconds / 60)) : null;
}

/** "12:05" / "1:02:30" for a countdown. */
export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${String(sec).padStart(2, "0")}`;
}

/** "20 dk", "1 sa 15 dk", "45 sn" for timer buttons. */
export function formatTimerLength(seconds: number): string {
  if (seconds < 60) return t("time.sec", { s: seconds });
  const min = Math.round(seconds / 60);
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return t("time.min", { m });
  return m ? t("time.hourMin", { h, m }) : t("time.hour", { h });
}
