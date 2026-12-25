import { useSyncExternalStore } from "react";
import { readAiConsent, writeAiConsent, type AiConsent } from "@anv/core/lib/devicePrefs";
import { useMobileData } from "@/boot";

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

/** "Tarifi yapay zekâ okusun mu?" (device-level; null = not asked yet). */
export function useAiConsent(): [AiConsent, (allowed: boolean) => void] {
  const store = useMobileData()?.store ?? memoryStore;
  const value = useSyncExternalStore(subscribe, () => readAiConsent(store));
  const set = (allowed: boolean) => {
    writeAiConsent(store, allowed);
    listeners.forEach((l) => l());
  };
  return [value, set];
}
