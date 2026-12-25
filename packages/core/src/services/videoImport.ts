import type { KeyValueStore } from "../data/storage";
import { ALL_OFF, effectiveSwitches, flowOn, type ImportRights, type VideoAnswer, type VideoRequest, type VideoSwitches } from "../domain/import/videoImport";
import type { FetchLike } from "./translate";

/**
 * The phone's side of "recipe from a video": what is switched on, checking a link, waiting for the credit
 * and getting the recipe. Decides nothing about money: the server does.
 */
const KEY = "anv.videoImport";
const OPTIONS_TIMEOUT_MS = 2_500;
/** Longer than the server's own limit, so the server is the one that gives up. */
export const VIDEO_TIMEOUT_MS = 90_000;
const KEEP_REQUESTS = 30;

interface State {
  install: string | null;
  /** The number of each link asked for on this phone, newest last. */
  requests: { url: string; id: string }[];
  /** Paid for or started, not finished: offered again after the app was closed. */
  open: string | null;
  /** This phone had a subscription once: the way to cancel stays in Ayarlar whatever is switched off. */
  subscribed?: boolean;
}

export type ClientAnswer = VideoAnswer | { state: "offline" };

export interface VideoImportClient {
  options(): Promise<VideoSwitches>;
  status(): Promise<ImportRights | null>;
  check(url: string, opts: { locale: "tr" | "en"; ai: boolean }): Promise<ClientAnswer>;
  extract(url: string, opts: { locale: "tr" | "en"; ai: boolean }): Promise<ClientAnswer>;
  /** Asks a few times until `ok`: the ad network's or the store's message can take some seconds. */
  waitFor(ok: (r: ImportRights) => boolean): Promise<ImportRights | null>;
  open(): string | null;
  setOpen(url: string | null): void;
  wasSubscribed(): boolean;
}

async function within<T>(ms: number, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const gaveUp = new AbortController();
  const timer = setTimeout(() => gaveUp.abort(), ms);
  try {
    return await run(gaveUp.signal);
  } finally {
    clearTimeout(timer);
  }
}

/** The server's three switches. No answer in time, an error, nonsense: off. */
export async function readVideoSwitches(fetch: FetchLike, baseUrl = ""): Promise<VideoSwitches> {
  try {
    return await within(OPTIONS_TIMEOUT_MS, async (signal) => {
      const r = await fetch(`${baseUrl}/api/import/options`, { method: "GET", headers: { accept: "application/json" }, signal });
      return r.ok ? effectiveSwitches(await r.json()) : ALL_OFF;
    });
  } catch {
    return ALL_OFF;
  }
}

export function createVideoImportClient(opts: {
  store: Pick<KeyValueStore, "getItem" | "setItem">;
  fetch: FetchLike;
  baseUrl?: string;
  uuid: () => string;
  sleep?: (ms: number) => Promise<void>;
}): VideoImportClient {
  const base = opts.baseUrl ?? "";
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let memory: State | null = null;
  const read = (): State => {
    if (memory) return memory;
    try {
      memory = { install: null, requests: [], open: null, ...(JSON.parse(opts.store.getItem(KEY) ?? "{}") as Partial<State>) };
    } catch {
      memory = { install: null, requests: [], open: null };
    }
    return memory;
  };
  const write = (patch: Partial<State>) => {
    memory = { ...read(), ...patch };
    try {
      opts.store.setItem(KEY, JSON.stringify(memory));
    } catch {
      // storage unavailable: kept until the app closes
    }
  };
  const install = () => {
    if (!read().install) write({ install: opts.uuid() });
    return read().install!;
  };
  const requestId = (url: string) => {
    const known = read().requests.find((r) => r.url === url);
    if (known) return known.id;
    const id = opts.uuid();
    write({ requests: [...read().requests, { url, id }].slice(-KEEP_REQUESTS) });
    return id;
  };

  async function send(body: Omit<VideoRequest, "install">): Promise<ClientAnswer> {
    try {
      return await within(VIDEO_TIMEOUT_MS, async (signal) => {
        const r = await opts.fetch(`${base}/api/import/video`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, install: install() }), signal });
        const a = (await r.json()) as VideoAnswer;
        if (!a || typeof a.state !== "string") return { state: "offline" as const };
        if (a.rights?.subscribed && !read().subscribed) write({ subscribed: true });
        return a;
      });
    } catch {
      return { state: "offline" };
    }
  }

  const client: VideoImportClient = {
    options: () => readVideoSwitches(opts.fetch, base),
    async status() {
      const a = await send({ op: "status" });
      return "rights" in a && a.rights ? a.rights : null;
    },
    check: (url, o) => send({ op: "check", url, ...o }),
    async extract(url, o) {
      write({ open: url });
      const body = { op: "extract" as const, url, request: requestId(url), ...o };
      let a = await send(body);
      // The same request is still running on the server (the app was closed and opened again).
      for (let i = 0; a.state === "busy" && i < 12; i++) {
        await sleep(5_000);
        a = await send(body);
      }
      if (a.state === "done" || a.state === "free") write({ open: null });
      return a;
    },
    async waitFor(ok) {
      let last: ImportRights | null = null;
      for (const pause of [0, 1_000, 1_500, 2_000, 3_000, 4_000, 5_000, 6_000, 8_000]) {
        if (pause) await sleep(pause);
        last = (await client.status()) ?? last;
        if (last && ok(last)) return last;
      }
      return null;
    },
    open: () => read().open,
    setOpen: (url) => write({ open: url }),
    wasSubscribed: () => read().subscribed === true,
  };
  return client;
}

/** What this build can actually offer: the server's switch and a provider in the app, both. */
export function offersFor(s: VideoSwitches, has: { ads: boolean; purchases: boolean }): { ads: boolean; subscription: boolean; on: boolean } {
  const ads = s.rewardedAds && has.ads;
  const subscription = s.subscription && has.purchases;
  return { ads, subscription, on: flowOn(s) && (ads || subscription) };
}
