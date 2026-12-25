import { AdMobKeys, adUnitNumbers, handleAdMob } from "@/server/video/admob";
import { ImportDb, importDbEnv } from "@/server/video/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const keys = new AdMobKeys(fetch);

/** AdMob's server-side verification. Missing (404) until ADMOB_REWARDED_AD_UNITS names our ad units. */
export function GET(req: Request) {
  const db = ImportDb.from(importDbEnv(), fetch);
  return handleAdMob(req, { adUnits: adUnitNumbers(process.env.ADMOB_REWARDED_AD_UNITS), keys, credit: db && ((t, a) => db.credit(t, a)) });
}
