import { useSyncExternalStore } from "react";
import { randomUUID } from "expo-crypto";
import type { AiConsent } from "@anv/core/lib/devicePrefs";
import { readAiVideoConsent, writeAiVideoConsent } from "@anv/core/lib/devicePrefs";
import { createVideoImportClient, offersFor, type VideoImportClient } from "@anv/core/services/videoImport";
import { API_URL } from "@/api";
import { useMobileData } from "@/boot";
import { useAiConsent } from "@/import/aiConsent";
import { adProvider, purchaseProvider } from "@/monetization/providers";

type Store = NonNullable<ReturnType<typeof useMobileData>>["store"];
const memory = new Map<string, string>();
const memoryStore = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) } as unknown as Store;
const clients = new WeakMap<object, VideoImportClient>();

/** One client per device store: it holds this installation's number and the link that was left open. */
export function useVideoClient(): VideoImportClient {
  const store = useMobileData()?.store ?? memoryStore;
  let c = clients.get(store);
  if (!c) clients.set(store, (c = createVideoImportClient({ store, fetch: (url, init) => fetch(url, init), baseUrl: API_URL, uuid: randomUUID })));
  return c;
}

/** Does this build contain a way to pay at all? If not, the server isn't even asked. */
export const canOffer = () => !!adProvider || !!purchaseProvider;

export async function currentOffers(client: VideoImportClient) {
  if (!canOffer()) return { ads: false, subscription: false, on: false };
  return offersFor(await client.options(), { ads: !!adProvider, purchases: !!purchaseProvider });
}

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

/** May the AI read a video? A question of its own; "no" to AI reading in Ayarlar covers videos too. */
export function useAiVideoConsent(): [AiConsent, (allowed: boolean) => void] {
  const store = useMobileData()?.store ?? memoryStore;
  const [general, setGeneral] = useAiConsent();
  const own = useSyncExternalStore(subscribe, () => readAiVideoConsent(store));
  const set = (allowed: boolean) => {
    writeAiVideoConsent(store, allowed);
    if (allowed) setGeneral(true);
    listeners.forEach((l) => l());
  };
  return [general === "no" ? "no" : own, set];
}
