import type { DataContext } from "../data/context";
import type { KeyValueStore } from "../data/storage";
import { fetchAdditions } from "../recipes/additions";
import { configureSuggestions, createSuggestionClient } from "./suggestions";
import type { FetchLike } from "./translate";

const REFRESH_MS = 6 * 60 * 60 * 1000;

/**
 * What the apps exchange with the server besides import and translation: newly published recipes in,
 * permitted recipe suggestions out. Everything here may fail or be offline without anyone noticing.
 */
export function startRemote(opts: {
  ctx: DataContext;
  store: KeyValueStore;
  fetch: FetchLike;
  baseUrl?: string;
  uuid: () => string;
  /** The catalog changed: reload what is on screen. */
  onCatalog: () => void;
}): () => void {
  const client = createSuggestionClient({ store: opts.store, fetch: opts.fetch, baseUrl: opts.baseUrl, uuid: opts.uuid });
  configureSuggestions(client);
  const tick = async () => {
    void client.flush();
    const recipes = await fetchAdditions(opts.store, opts.fetch, opts.baseUrl);
    if (recipes && opts.ctx.setCatalogAdditions(recipes)) opts.onCatalog();
  };
  void tick();
  const timer: unknown = setInterval(() => void tick(), REFRESH_MS);
  // Under Node (tests) the timer must not keep the process alive.
  (timer as { unref?: () => void }).unref?.();
  return () => {
    clearInterval(timer as ReturnType<typeof setInterval>);
    configureSuggestions(null);
  };
}
