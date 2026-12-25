import { createVerify } from "node:crypto";

/** Google's public keys for rewarded-ad messages (developers.google.com/admob/android/ssv). */
export const ADMOB_KEYS_URL = "https://www.gstatic.com/admob/reward/verifier-keys.json";
const KEYS_MAX_AGE_MS = 24 * 60 * 60 * 1000;
/** An unknown key id asks Google again, but not on every forged message. */
const KEYS_MIN_AGE_MS = 60_000;

export class AdMobKeys {
  private keys = new Map<string, string>();
  private at = -Infinity;
  constructor(
    private readonly fetchFn: typeof fetch,
    private readonly now: () => number = Date.now,
  ) {}
  /** Throws when Google can't be asked: the message is then answered with an error and sent again. */
  async pem(keyId: string): Promise<string | null> {
    const age = this.now() - this.at;
    if (age > KEYS_MAX_AGE_MS || (!this.keys.has(keyId) && age > KEYS_MIN_AGE_MS)) {
      const r = await this.fetchFn(ADMOB_KEYS_URL, { signal: AbortSignal.timeout(5_000), cache: "no-store" });
      if (!r.ok) throw new Error("admob keys");
      const body = (await r.json()) as { keys?: { keyId: number | string; pem: string }[] };
      this.keys = new Map((body.keys ?? []).map((k) => [String(k.keyId), k.pem]));
      this.at = this.now();
    }
    return this.keys.get(keyId) ?? null;
  }
}

/**
 * One rewarded-ad message. Signed over the raw query up to "&signature=". Google signs every publisher's
 * messages with the same keys, so the ad unit must be ours too: otherwise anyone with an AdMob account
 * could have credits signed for our users. "not ours": really from Google, but nobody gets anything
 * (another unit, or the trial message of AdMob's "Verify URL" button, which wants a 200).
 */
export async function verifyAdMob(rawUrl: string, keys: AdMobKeys, adUnits: readonly string[]): Promise<{ transaction: string; account: string } | "not ours" | null> {
  const query = rawUrl.slice(rawUrl.indexOf("?") + 1);
  const at = query.indexOf("&signature=");
  if (at < 0 || !adUnits.length) return null;
  const tail = query.slice(at + 1).match(/^signature=([\w-]+={0,2})&key_id=(\d+)$/);
  if (!tail) return null;
  const pem = await keys.pem(tail[2]);
  if (!pem) return null;
  const signed = query.slice(0, at);
  const check = (text: string) => {
    try {
      return createVerify("SHA256").update(text).verify(pem, Buffer.from(tail[1], "base64url"));
    } catch {
      return false;
    }
  };
  // Google's own verifier signs over the decoded query (java.net.URI.getQuery).
  if (!check(signed) && !check(decode(signed))) return null;
  const p = new URLSearchParams(signed);
  // The app's own custom text comes before user_id and transaction_id; it must not be able to add a second one.
  if (new Set(p.keys()).size !== [...p.keys()].length) return null;
  const account = p.get("user_id") ?? "";
  const transaction = p.get("transaction_id") ?? "";
  if (!adUnits.includes(p.get("ad_unit") ?? "") || !/^[0-9a-f]{64}$/.test(account) || !transaction || transaction.length > 200) return "not ours";
  return { transaction, account };
}

function decode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** "ca-app-pub-123/456, ca-app-pub-123/789" → the numbers the messages carry. */
export const adUnitNumbers = (raw: string | undefined): string[] => (raw ?? "").split(",").map((x) => x.trim().split("/").pop() ?? "").filter((x) => /^\d+$/.test(x));

export interface AdMobDeps {
  adUnits: string[];
  keys: AdMobKeys;
  credit: ((transaction: string, account: string) => Promise<boolean>) | null;
}

/** GET /api/ads/admob. Repeated messages answer the same and add nothing. */
export async function handleAdMob(req: Request, deps: AdMobDeps): Promise<Response> {
  if (!deps.credit || !deps.adUnits.length) return new Response(null, { status: 404 });
  try {
    const reward = await verifyAdMob(req.url, deps.keys, deps.adUnits);
    if (!reward) return new Response(null, { status: 403 });
    if (reward !== "not ours") await deps.credit(reward.transaction, reward.account);
    return new Response(null, { status: 200 });
  } catch {
    // Google sends it again.
    console.error("[ads] a verified message could not be handled");
    return new Response(null, { status: 503 });
  }
}
