import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { PurchaseChange } from "./db";

const TOLERANCE_S = 300;
const MAX_BYTES = 200_000;

/** X-RevenueCat-Webhook-Signature: t=…,v1=… = HMAC-SHA256 over "t.<raw body>" (revenuecat.com/docs/integrations/webhooks). */
export function signedByRevenueCat(body: string, header: string | null, secret: string, nowMs: number): boolean {
  const t = header?.match(/(?:^|,)\s*t=(\d+)/)?.[1];
  const v1 = header?.match(/(?:^|,)\s*v1=([0-9a-f]{64})(?:,|$)/)?.[1];
  if (!t || !v1 || Math.abs(nowMs / 1000 - Number(t)) > TOLERANCE_S) return false;
  const mine = createHmac("sha256", secret).update(`${t}.${body}`).digest();
  return timingSafeEqual(mine, Buffer.from(v1, "hex"));
}

const ACCOUNT = /^[0-9a-f]{64}$/;
const ms = z.number().int().positive();
const eventSchema = z.object({
  type: z.string(),
  id: z.string().min(1).max(200),
  event_timestamp_ms: ms,
  app_user_id: z.string().optional(),
  purchased_at_ms: ms.nullish(),
  expiration_at_ms: ms.nullish(),
  grace_period_expiration_at_ms: ms.nullish(),
  cancel_reason: z.string().nullish(),
  product_id: z.string().nullish(),
  environment: z.string().nullish(),
  transferred_from: z.array(z.string()).nullish(),
  transferred_to: z.array(z.string()).nullish(),
});
export type StoreEvent = z.infer<typeof eventSchema>;

export type PurchaseEffect = { kind: "set"; change: PurchaseChange } | { kind: "move"; id: string; at: string; from: string[]; to: string } | null;

const iso = (n: number) => new Date(n).toISOString();

/** What a store event means for access. Cancelling only stops the renewal: the paid month stays. A refund ends it. */
export function purchaseEffect(e: StoreEvent, products: readonly string[]): PurchaseEffect {
  const at = iso(e.event_timestamp_ms);
  if (e.type === "TRANSFER") {
    const from = (e.transferred_from ?? []).filter((x) => ACCOUNT.test(x));
    const to = (e.transferred_to ?? []).find((x) => ACCOUNT.test(x));
    return from.length && to ? { kind: "move", id: e.id, at, from, to } : null;
  }
  if (!e.app_user_id || !ACCOUNT.test(e.app_user_id)) return null;
  // Google Play ids look like "aylik:ana-plan".
  if (!e.product_id || !products.includes(e.product_id.split(":")[0])) return null;
  const set = (expires: number | null | undefined): PurchaseEffect =>
    expires ? { kind: "set", change: { id: e.id, at, account: e.app_user_id!, periodStart: e.purchased_at_ms ? iso(e.purchased_at_ms) : null, expiresAt: iso(expires), sandbox: e.environment === "SANDBOX" } } : null;
  switch (e.type) {
    case "INITIAL_PURCHASE":
    case "RENEWAL":
    case "UNCANCELLATION":
    case "SUBSCRIPTION_EXTENDED":
    case "REFUND_REVERSED":
      return set(e.expiration_at_ms);
    case "BILLING_ISSUE":
      return set(Math.max(e.grace_period_expiration_at_ms ?? 0, e.expiration_at_ms ?? 0));
    case "CANCELLATION":
      return set(e.cancel_reason === "CUSTOMER_SUPPORT" ? Math.min(e.event_timestamp_ms, e.expiration_at_ms ?? Infinity) : e.expiration_at_ms);
    case "EXPIRATION":
      return set(Math.min(e.event_timestamp_ms, e.expiration_at_ms ?? Infinity));
    default:
      return null;
  }
}

export interface RevenueCatDeps {
  secret: string | undefined;
  products: string[];
  now: () => number;
  apply: ((e: NonNullable<PurchaseEffect>) => Promise<unknown>) | null;
}

/** POST /api/purchases/revenuecat. Only signed messages; the same event twice changes nothing. */
export async function handleRevenueCat(req: Request, deps: RevenueCatDeps): Promise<Response> {
  if (!deps.secret || !deps.apply || !deps.products.length) return new Response(null, { status: 404 });
  const body = await req.text();
  if (body.length > MAX_BYTES || !signedByRevenueCat(body, req.headers.get("x-revenuecat-webhook-signature"), deps.secret, deps.now())) return new Response(null, { status: 403 });
  let event: StoreEvent;
  try {
    event = eventSchema.parse((JSON.parse(body) as { event?: unknown }).event);
  } catch {
    // Signed but not something we know (their dashboard's test message among them): nothing to do, nothing to repeat.
    return new Response(null, { status: 200 });
  }
  const effect = purchaseEffect(event, deps.products);
  if (!effect) return new Response(null, { status: 200 });
  try {
    await deps.apply(effect);
    return new Response(null, { status: 200 });
  } catch {
    console.error(`[purchases] ${event.type} could not be stored; it will be sent again`);
    return new Response(null, { status: 503 });
  }
}
