import { ImportDb, importDbEnv } from "@/server/video/db";
import { handleRevenueCat } from "@/server/video/revenuecat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** RevenueCat's subscription messages. Missing (404) until REVENUECAT_WEBHOOK_SECRET and SUBSCRIPTION_PRODUCT_IDS are set. */
export function POST(req: Request) {
  const db = ImportDb.from(importDbEnv(), fetch);
  return handleRevenueCat(req, {
    secret: process.env.REVENUECAT_WEBHOOK_SECRET,
    products: (process.env.SUBSCRIPTION_PRODUCT_IDS ?? "").split(",").map((x) => x.trim()).filter(Boolean),
    now: Date.now,
    apply: db && ((e) => (e.kind === "set" ? db.purchase(e.change) : db.transfer(e.id, e.at, e.from, e.to))),
  });
}
