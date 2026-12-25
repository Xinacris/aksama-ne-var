import { z } from "zod";
import { UNITS, type Recipe } from "../data/models";
import type { KeyValueStore } from "../data/storage";
import { catalogRecipes } from "../recipes/catalog";
import { normalizeDishName } from "../recipes/schema";
import type { FetchLike } from "./translate";

/**
 * "Bu tarifi Akşama Ne Var? kataloğu için önermemize izin verir misin?" — with permission, a recipe
 * someone wrote or imported is sent to the owner as a suggestion. Asked once, on the first own recipe.
 * What goes: the recipe itself. What never goes: name, email, household, notes, photos, free-text source.
 */

export const suggestionRecipeSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    lang: z.enum(["tr", "en"]),
    course: z.enum(["corba", "ana", "yaninda", "salata", "kahvalti", "tatli"]),
    servings: z.number().int().min(1).max(50),
    prepMinutes: z.number().int().min(0).max(1440),
    cookMinutes: z.number().int().min(0).max(1440),
    ingredients: z.array(z.object({ name: z.string().trim().min(1).max(80), quantity: z.number().positive().nullable(), unit: z.enum(UNITS).nullable() }).strict()).min(1).max(60),
    steps: z.array(z.string().trim().min(1).max(1500)).max(40),
  })
  .strict();
export type SuggestionRecipe = z.infer<typeof suggestionRecipeSchema>;

export const suggestionRequestSchema = z.object({ token: z.string().uuid(), recipe: suggestionRecipeSchema, sourceUrl: z.string().url().max(500).nullable() }).strict();
export type SuggestionRequest = z.infer<typeof suggestionRequestSchema>;

/** A page address without the parts that can say who shared it (igsh, utm_…, #…). */
export function cleanSourceUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const v = /(^|\.)youtube\.com$/.test(u.hostname) ? u.searchParams.get("v") : null;
    return `${u.origin}${u.pathname}${v ? `?v=${encodeURIComponent(v)}` : ""}`.slice(0, 500);
  } catch {
    return null;
  }
}

const builtinNames = () => new Set(catalogRecipes.flatMap((r) => [r.name, r.translations?.en?.name ?? ""]).map(normalizeDishName));
let known: Set<string> | null = null;

/** The part of a recipe that may be suggested; null when there is nothing to suggest (a copy of ours, no ingredients). */
export function suggestionOf(r: Recipe): Omit<SuggestionRequest, "token"> | null {
  if (r.householdId === null || r.stub || !r.ingredients.length || !r.steps.length) return null;
  if ((known ??= builtinNames()).has(normalizeDishName(r.name))) return null;
  const parsed = suggestionRecipeSchema.safeParse({
    name: r.name,
    lang: r.lang ?? "tr",
    course: r.course,
    servings: r.servings,
    prepMinutes: r.prepMinutes,
    cookMinutes: r.cookMinutes,
    ingredients: r.ingredients.map((i) => ({ name: i.name, quantity: i.quantity || null, unit: i.unit })),
    steps: r.steps,
  });
  return parsed.success ? { recipe: parsed.data, sourceUrl: cleanSourceUrl(r.sourceUrl) } : null;
}

// ───────────────────────── on the device ─────────────────────────

const KEY = "anv.suggestions";
export type SuggestConsent = "yes" | "no" | null;
interface State {
  consent: SuggestConsent;
  /** Random number this installation made up, only so it can withdraw. Made when permission is given. */
  token: string | null;
  /** Not sent yet (offline): tried again on the next start or save. */
  queue: Omit<SuggestionRequest, "token">[];
  /** Permission was withdrawn while offline: this token still has to be withdrawn on the server. */
  withdraw: string[];
}
const EMPTY: State = { consent: null, token: null, queue: [], withdraw: [] };

export interface SuggestionClient {
  getConsent(): SuggestConsent;
  /** The first own recipe, waiting for an answer to the question. */
  isAsking(): boolean;
  /** After an own recipe was saved. Never blocks or fails the save. */
  recipeSaved(r: Recipe): Promise<void>;
  setConsent(allowed: boolean): Promise<void>;
  flush(): Promise<void>;
}

export function createSuggestionClient(opts: { store: Pick<KeyValueStore, "getItem" | "setItem">; fetch: FetchLike; baseUrl?: string; uuid: () => string }): SuggestionClient {
  const url = `${opts.baseUrl ?? ""}/api/suggestions`;
  const headers = { "content-type": "application/json" };
  let asking: Omit<SuggestionRequest, "token"> | null = null;
  let flushing: Promise<void> | null = null;
  let memory: State | null = null;
  const read = (): State => {
    if (memory) return memory;
    try {
      memory = { ...EMPTY, ...(JSON.parse(opts.store.getItem(KEY) ?? "{}") as Partial<State>) };
    } catch {
      memory = { ...EMPTY };
    }
    return memory;
  };
  const write = (patch: Partial<State>) => {
    memory = { ...read(), ...patch };
    try {
      opts.store.setItem(KEY, JSON.stringify(memory));
    } catch {
      // storage unavailable: kept until reload
    }
  };

  async function available(): Promise<boolean> {
    try {
      const r = await opts.fetch(url, { method: "GET", headers: { accept: "application/json" } });
      return r.ok && !!((await r.json()) as { available?: boolean }).available;
    } catch {
      return false;
    }
  }

  async function run() {
    for (const token of [...read().withdraw]) {
      const r = await opts.fetch(url, { method: "DELETE", headers, body: JSON.stringify({ token }) });
      if (!r.ok) return;
      write({ withdraw: read().withdraw.filter((t) => t !== token) });
    }
    while (read().consent === "yes" && read().token && read().queue.length) {
      const [first] = read().queue;
      const token = read().token!;
      const r = await opts.fetch(url, { method: "POST", headers, body: JSON.stringify({ token, ...first }) });
      // Refused for good (400): drop it. Anything else: later.
      if (!r.ok && r.status !== 400) return;
      // Withdrawn while this was on its way: what just arrived has to go too.
      if (read().token !== token) {
        write({ withdraw: [...new Set([...read().withdraw, token])] });
        return run();
      }
      write({ queue: read().queue.slice(1) });
    }
  }

  const client: SuggestionClient = {
    getConsent: () => read().consent,
    isAsking: () => asking !== null,
    async recipeSaved(r) {
      const s = suggestionOf(r);
      const { consent, queue } = read();
      if (!s || consent === "no") return;
      if (consent === "yes") {
        write({ queue: [...queue, s].slice(-50) });
        return client.flush();
      }
      // Ask only where the answer can lead somewhere.
      if (asking || !(await available()) || read().consent !== null) return;
      asking = s;
      notify();
    },
    async setConsent(allowed) {
      const s = read();
      const pending = asking;
      asking = null;
      if (allowed) write({ consent: "yes", token: s.token ?? opts.uuid(), queue: pending ? [...s.queue, pending] : s.queue });
      else write({ consent: "no", token: null, queue: [], withdraw: s.token ? [...new Set([...s.withdraw, s.token])] : s.withdraw });
      notify();
      await client.flush();
    },
    flush() {
      flushing ??= run()
        .catch(() => {})
        .finally(() => {
          flushing = null;
        });
      return flushing;
    },
  };
  return client;
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
/** Consent or the open question changed (also when the client arrives after a screen). */
export function subscribeSuggestions(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** The app's client; none in tests and before boot. */
let current: SuggestionClient | null = null;
export function configureSuggestions(c: SuggestionClient | null) {
  current = c;
  notify();
}
export function suggestions(): SuggestionClient | null {
  return current;
}
