import type { KeyValueStore } from "./storage";
import { STORAGE_PREFIX } from "./sync";

export const META_KEY = `${STORAGE_PREFIX}meta`;
export const CURRENT_SCHEMA_VERSION = 12;

export interface Migration {
  version: number;
  description: string;
  up(store: KeyValueStore): void;
}

function readJsonArray(store: KeyValueStore, key: string): Record<string, unknown>[] | null {
  const raw = store.getItem(key);
  if (raw === null) return null;
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

type Row = Record<string, unknown>;

/**
 * Rewrite every row of a stored table. Missing or unreadable tables are left
 * alone (the table layer quarantines corrupt data on read).
 */
export function mapRows(store: KeyValueStore, table: string, fn: (row: Row) => Row): void {
  const key = `${STORAGE_PREFIX}t:${table}`;
  const rows = readJsonArray(store, key);
  if (!rows) return;
  store.setItem(key, JSON.stringify(rows.map((r) => (r && typeof r === "object" ? fn(r) : r))));
}

/** Platform of a recipe link, frozen here so later detector changes never rewrite history. */
function platformOf(url: string): "instagram" | "youtube" | "tiktok" | "web" {
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "").replace(/^m\./, "");
  } catch {
    return "web";
  }
  if (host === "instagram.com" || host === "instagr.am") return "instagram";
  if (host === "youtube.com" || host === "youtu.be" || host === "music.youtube.com") return "youtube";
  if (host.endsWith("tiktok.com")) return "tiktok";
  return "web";
}

/**
 * Ordered list of schema migrations. Version 1 is the initial layout;
 * version 2 adds `dinnerTime` to households (default 19:30, as in the design);
 * version 3 moves link-shaped recipe `source` text into `sourceUrl` + `sourcePlatform`;
 * version 4 makes leftovers a choice (recipe policy, household lunch setting, per-evening choice);
 * version 5 adds the cooking sessions table (new table: nothing to convert);
 * version 6 records which provider made an import draft (`path` → `provider`);
 * version 7 resets built-in recipes to "Artmaz" (leftovers are never guessed);
 * version 8 lets recipes carry `waitMinutes` and `sourceThumbnailUrl` (optional: nothing to convert);
 * version 9 adds the "web" import provider and `writtenRecipeUrl` (old rows stay valid as they are);
 * version 10 makes recipes bilingual: `lang` (source language, "tr" for every existing recipe) and `translations`;
 * version 11 (Round 3.5) adds the pantry's "az kaldı" status and check time (optional) and the `pantryAnswers`
 * table, and the `tatli` plan slot: nothing to convert, every stored plan and pantry row stays valid;
 * version 12 (Round 3.7) gives households a `householdSize`, starting from their member count. Planned
 * evenings gain optional `eaters`, plan items `leftoverPortions`, sessions `portions`: old rows stay valid.
 */
export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    description: "Initial schema",
    up: () => {},
  },
  {
    version: 2,
    description: "Households get a dinner time (default 19:30)",
    up: (store) => {
      const key = `${STORAGE_PREFIX}t:households`;
      const rows = readJsonArray(store, key);
      if (!rows) return;
      store.setItem(key, JSON.stringify(rows.map((r) => ({ dinnerTime: "19:30", ...r }))));
    },
  },
  {
    version: 3,
    description: "Recipes keep their link, author and platform separately (recipe import)",
    up: (store) =>
      mapRows(store, "recipes", (r) => {
        const src = typeof r.source === "string" ? r.source.trim() : "";
        if (r.sourceUrl || !/^https?:\/\/\S+$/i.test(src)) return r;
        const { source: _old, ...rest } = r;
        void _old;
        return { ...rest, sourceUrl: src, sourcePlatform: platformOf(src) };
      }),
  },
  {
    version: 4,
    description: "Leftovers become a choice: recipe policy + days, household lunch setting, per-evening choice",
    up: (store) => {
      // Custom recipes: "ertesi güne artar" meant next-day lunch, exactly what `lunch` does now.
      mapRows(store, "recipes", (r) => {
        if (r.leftoverPolicy) return r;
        const { leftoverFriendly, ...rest } = r;
        return { ...rest, leftoverPolicy: leftoverFriendly === true ? "lunch" : "none", leftoverDays: 2 };
      });
      // Households: someone eats lunch at home every day (the old assumption).
      mapRows(store, "households", (h) => ({ lunchAtHome: "yes", lunchDays: [], ...h }));
      // Evenings keep exactly what they showed: true → next-day lunch, false → no leftover.
      mapRows(store, "planDays", (d) => {
        if ("leftoverChoice" in d) return d;
        const { leftovers, ...rest } = d;
        return { ...rest, leftoverChoice: leftovers === true ? "lunch" : "none", leftoverChoiceBy: null };
      });
    },
  },
  {
    version: 5,
    description: "Cooking sessions (new table, starts empty)",
    up: () => {},
  },
  {
    version: 6,
    description: "Import log: path (llm/rules) → provider (gemini/claude/rules)",
    up: (store) => {
      // Before Round 2.1 Claude was the only LLM, so every "llm" row was Claude.
      mapRows(store, "importLog", (r) => {
        if ("provider" in r) return r;
        const { path, ...rest } = r;
        return { ...rest, provider: path === "llm" ? "claude" : "rules" };
      });
    },
  },
  {
    version: 7,
    description: "Built-in recipes default to Artmaz; household recipes keep their choice",
    up: (store) => {
      // Built-ins (householdId null) can't be edited — a household edits its own copy — so any
      // stored built-in row still holds the old R5 guess. Household recipes are the user's own.
      mapRows(store, "recipes", (r) => (r.householdId === null && r.leftoverPolicy !== "none" ? { ...r, leftoverPolicy: "none" } : r));
    },
  },
  {
    version: 8,
    description: "Recipes: optional waitMinutes and sourceThumbnailUrl (old rows read as no waiting, no thumbnail)",
    up: () => {},
  },
  {
    version: 9,
    description: "Import log gains provider 'web'; recipes may carry writtenRecipeUrl (nothing to convert: old rows are valid)",
    up: () => {},
  },
  {
    version: 10,
    description: "Recipes gain lang + translations; every stored recipe was written in Turkish",
    up: (store) => {
      mapRows(store, "recipes", (r) => (typeof r.lang === "string" ? r : { ...r, lang: "tr" }));
    },
  },
  {
    version: 11,
    description: "Pantry gains status (have | low) and checkedAt; new pantryAnswers table; plan slot 'tatli' (nothing to convert)",
    up: () => {},
  },
  {
    version: 12,
    description: "Households get a size (people eating at home), starting from their member count",
    up: (store) => {
      const members = readJsonArray(store, `${STORAGE_PREFIX}t:members`) ?? [];
      mapRows(store, "households", (h) =>
        typeof h.householdSize === "number" ? h : { ...h, householdSize: Math.min(12, Math.max(1, members.filter((m) => m?.householdId === h.id).length)) },
      );
    },
  },
];

export interface MigrationResult {
  from: number;
  to: number;
  applied: number[];
}

export function readSchemaVersion(store: KeyValueStore): number {
  const raw = store.getItem(META_KEY);
  if (!raw) return 0;
  try {
    const v = JSON.parse(raw) as { schemaVersion?: unknown };
    return typeof v.schemaVersion === "number" ? v.schemaVersion : 0;
  } catch {
    return 0;
  }
}

export function runMigrations(store: KeyValueStore, migrations: Migration[] = MIGRATIONS): MigrationResult {
  const from = readSchemaVersion(store);
  const applied: number[] = [];
  const sorted = [...migrations].sort((a, b) => a.version - b.version);
  for (const m of sorted) {
    if (m.version <= from) continue;
    m.up(store);
    applied.push(m.version);
    store.setItem(META_KEY, JSON.stringify({ schemaVersion: m.version }));
  }
  const to = sorted.length ? Math.max(from, sorted[sorted.length - 1].version) : from;
  if (applied.length === 0 && from === 0 && to === 0) {
    store.setItem(META_KEY, JSON.stringify({ schemaVersion: 0 }));
  }
  return { from, to, applied };
}
