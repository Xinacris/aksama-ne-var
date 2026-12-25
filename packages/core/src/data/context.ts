import { KeyValueAdapter } from "./adapters/keyValue";
import type { Repos } from "./repos";
import type { Recipe } from "./models";
import { readAdditions } from "../recipes/additions";
import { catalogRecipes } from "../recipes/catalog";
import { SessionStore } from "./session";
import { memoryStore, type KeyValueStore } from "./storage";
import { createLocalBus, type SyncBus } from "./sync";

export interface DataContext {
  repos: Repos;
  bus: SyncBus;
  session: SessionStore;
  /** Recipes published after this version was built; false when nothing changed. */
  setCatalogAdditions(recipes: Recipe[]): boolean;
}

/**
 * Build a data context over any key-value stores. `tab` holds the per-tab
 * session (sessionStorage on the web); a phone passes the same store twice.
 */
export function createDataContext(opts: {
  store: KeyValueStore;
  tab?: KeyValueStore;
  bus?: SyncBus;
  onCorrupt?: (table: string) => void;
}): DataContext {
  const bus = opts.bus ?? createLocalBus();
  // The bundled catalog plus the additions this device last fetched (works offline).
  const builtinRecipes = [...catalogRecipes, ...readAdditions(opts.store)];
  return {
    repos: new KeyValueAdapter({ store: opts.store, bus, builtinRecipes, onCorrupt: opts.onCorrupt }),
    bus,
    session: new SessionStore(opts.tab ?? opts.store, opts.store),
    setCatalogAdditions(recipes) {
      if (JSON.stringify(builtinRecipes.slice(catalogRecipes.length)) === JSON.stringify(recipes)) return false;
      builtinRecipes.splice(catalogRecipes.length, Infinity, ...recipes);
      return true;
    },
  };
}

/** Test helper: an isolated context over in-memory stores. */
export function createMemoryData(): DataContext {
  return createDataContext({ store: memoryStore(), tab: memoryStore() });
}
