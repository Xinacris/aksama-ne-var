import type { KeyValueStore } from "../data/storage";
import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings } from "../domain/pantryReminders";

/** Device-level preferences next to the theme (`anv.theme`): not synced across household members. */
export const TIMER_SOUND_KEY = "anv.timerSound";
/** Set once the "notifications are off" hint has been shown. */
export const ALARM_HINT_KEY = "anv.alarmHintShown";
/** "Zamanlayıcı türü": the app's notification, or the phone's own alarm (AlarmKit) where there is one. */
export const TIMER_KIND_KEY = "anv.timerKind";
/** Finishes handed to the phone's Clock app on this device (`id@endsAt`), so the app doesn't ring them too. */
export const TIMER_HANDOFF_KEY = "anv.timerHandoffs";

export type TimerKind = "notification" | "phoneClock";

/** Timer sound is on unless turned off. */
export function readTimerSound(store: Pick<KeyValueStore, "getItem"> | null | undefined): boolean {
  try {
    return store?.getItem(TIMER_SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function writeTimerSound(store: Pick<KeyValueStore, "setItem"> | null | undefined, on: boolean): void {
  try {
    store?.setItem(TIMER_SOUND_KEY, on ? "on" : "off");
  } catch {
    // storage unavailable: the choice applies until reload
  }
}

/** "Besin değerlerini göster": on unless turned off. */
export const NUTRITION_KEY = "anv.nutrition";

export function readShowNutrition(store: Pick<KeyValueStore, "getItem"> | null | undefined): boolean {
  try {
    return store?.getItem(NUTRITION_KEY) !== "off";
  } catch {
    return true;
  }
}

export function writeShowNutrition(store: Pick<KeyValueStore, "setItem"> | null | undefined, on: boolean): void {
  try {
    store?.setItem(NUTRITION_KEY, on ? "on" : "off");
  } catch {
    // storage unavailable: the choice applies until reload
  }
}

/** True the first time only: show the "notifications are off" hint once per device. */
export function takeAlarmHint(store: Pick<KeyValueStore, "getItem" | "setItem"> | null | undefined): boolean {
  try {
    if (!store || store.getItem(ALARM_HINT_KEY)) return false;
    store.setItem(ALARM_HINT_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

/** Defaults to the phone clock where this device has one (`phoneClockAvailable`). */
export function readTimerKind(store: Pick<KeyValueStore, "getItem"> | null | undefined, phoneClockAvailable: boolean): TimerKind {
  if (!phoneClockAvailable) return "notification";
  try {
    return store?.getItem(TIMER_KIND_KEY) === "notification" ? "notification" : "phoneClock";
  } catch {
    return "phoneClock";
  }
}

export function writeTimerKind(store: Pick<KeyValueStore, "setItem"> | null | undefined, kind: TimerKind): void {
  try {
    store?.setItem(TIMER_KIND_KEY, kind);
  } catch {
    // storage unavailable: the choice applies until reload
  }
}

export function readHandoffs(store: Pick<KeyValueStore, "getItem"> | null | undefined): string[] {
  try {
    const v: unknown = JSON.parse(store?.getItem(TIMER_HANDOFF_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function writeHandoffs(store: Pick<KeyValueStore, "setItem"> | null | undefined, keys: string[]): void {
  try {
    store?.setItem(TIMER_HANDOFF_KEY, JSON.stringify(keys));
  } catch {
    // storage unavailable: the hand-off is remembered until the app closes
  }
}

/** "Evde ne var" reminders on this device (Ayarlar). On by default. */
export const PANTRY_REMINDERS_KEY = "anv.pantryReminders";
/** Reminder ids this device's banner was closed for ("Sonra"). */
export const PANTRY_DISMISSED_KEY = "anv.pantryDismissed";
/** Web: reminder ids already shown as a browser notification. */
export const PANTRY_NOTIFIED_KEY = "anv.pantryNotified";

export function readReminderSettings(store: Pick<KeyValueStore, "getItem"> | null | undefined): ReminderSettings {
  try {
    const v: unknown = JSON.parse(store?.getItem(PANTRY_REMINDERS_KEY) ?? "null");
    if (!v || typeof v !== "object") return DEFAULT_REMINDER_SETTINGS;
    const o = v as Partial<Record<keyof ReminderSettings, unknown>>;
    const pick = (k: keyof ReminderSettings) => (typeof o[k] === "boolean" ? (o[k] as boolean) : DEFAULT_REMINDER_SETTINGS[k]);
    return { enabled: pick("enabled"), weekStart: pick("weekStart"), pantryDays: pick("pantryDays") };
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

export function writeReminderSettings(store: Pick<KeyValueStore, "setItem"> | null | undefined, settings: ReminderSettings): void {
  try {
    store?.setItem(PANTRY_REMINDERS_KEY, JSON.stringify(settings));
  } catch {
    // storage unavailable: the choice applies until reload
  }
}

/** A small set of ids kept on the device (dismissed / notified reminders); the newest 60 are enough. */
export function readIdSet(store: Pick<KeyValueStore, "getItem"> | null | undefined, key: string): string[] {
  try {
    const v: unknown = JSON.parse(store?.getItem(key) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function addToIdSet(store: Pick<KeyValueStore, "getItem" | "setItem"> | null | undefined, key: string, id: string): string[] {
  const next = [...readIdSet(store, key).filter((x) => x !== id), id].slice(-60);
  try {
    store?.setItem(key, JSON.stringify(next));
  } catch {
    // storage unavailable: remembered until reload
  }
  return next;
}

/** "Detaylı anlatım / Kısa anlatım" while cooking (Round 3.9): detailed unless someone chose short. */
export const GUIDANCE_KEY = "anv.guidance";

export function readDetailed(store: Pick<KeyValueStore, "getItem"> | null | undefined): boolean {
  try {
    return store?.getItem(GUIDANCE_KEY) !== "short";
  } catch {
    return true;
  }
}

export function writeDetailed(store: Pick<KeyValueStore, "setItem"> | null | undefined, detailed: boolean): void {
  try {
    store?.setItem(GUIDANCE_KEY, detailed ? "detailed" : "short");
  } catch {
    // storage unavailable: this visit only
  }
}

/**
 * May recipe text go to an AI service? Asked before the first time (null = not asked yet);
 * changeable in Ayarlar. Without it, imports use the rule parser only.
 */
export const AI_CONSENT_KEY = "anv.aiConsent";
/** Named in the question and the privacy page. Keep in step with the server's providers (apps/web/src/server/llm). */
export const AI_PROVIDER_NAMES = "Google (Gemini), Anthropic (Claude)";
export type AiConsent = "yes" | "no" | null;

/** The same question for videos (Round 3.8): the caption, and for YouTube the video itself. Asked on its own. */
export const AI_VIDEO_CONSENT_KEY = "anv.aiVideoConsent";

export const readAiVideoConsent = (store: Pick<KeyValueStore, "getItem"> | null | undefined) => readConsent(store, AI_VIDEO_CONSENT_KEY);
export const writeAiVideoConsent = (store: Pick<KeyValueStore, "setItem"> | null | undefined, allowed: boolean) => writeConsent(store, AI_VIDEO_CONSENT_KEY, allowed);
export const readAiConsent = (store: Pick<KeyValueStore, "getItem"> | null | undefined) => readConsent(store, AI_CONSENT_KEY);
export const writeAiConsent = (store: Pick<KeyValueStore, "setItem"> | null | undefined, allowed: boolean) => writeConsent(store, AI_CONSENT_KEY, allowed);

function readConsent(store: Pick<KeyValueStore, "getItem"> | null | undefined, key: string): AiConsent {
  try {
    const v = store?.getItem(key);
    return v === "yes" || v === "no" ? v : null;
  } catch {
    return null;
  }
}

function writeConsent(store: Pick<KeyValueStore, "setItem"> | null | undefined, key: string, allowed: boolean): void {
  try {
    store?.setItem(key, allowed ? "yes" : "no");
  } catch {
    // storage unavailable: asked again next time
  }
}
