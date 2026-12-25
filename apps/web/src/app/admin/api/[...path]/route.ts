import Anthropic from "@anthropic-ai/sdk";
import { dbEnv } from "@/server/admin/db";
import { handleAdmin } from "@/server/admin/handler";
import { providersFromEnv } from "@/server/import/handler";
import { DailyLimiter } from "@/server/import/rateLimit";
import { usageRecorder } from "@/server/video/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Sign-in attempts per hour, from anywhere (the address of the page is secret as well). */
const attempts = new DailyLimiter(20, () => new Date().toISOString().slice(0, 13));

async function handle(req: Request, ctx: RouteContext<"/admin/api/[...path]">) {
  const { path } = await ctx.params;
  const env = { AI_PROVIDER: process.env.AI_PROVIDER, GEMINI_API_KEY: process.env.GEMINI_API_KEY, GEMINI_MODEL: process.env.GEMINI_MODEL, ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY };
  return handleAdmin(req, path, {
    env: dbEnv(),
    fetch,
    providers: providersFromEnv(env, { fetch, anthropic: (apiKey) => new Anthropic({ apiKey }), onUsage: usageRecorder("draft") }),
    attempts,
    now: () => new Date(),
    uuid: () => crypto.randomUUID(),
    setup: {
      importDb: !!process.env.IMPORT_DB_TOKEN,
      youtubeKey: !!process.env.YOUTUBE_API_KEY,
      paidGemini: !!process.env.GEMINI_PAID_API_KEY,
      ads: !!process.env.ADMOB_REWARDED_AD_UNITS,
      purchases: !!process.env.REVENUECAT_WEBHOOK_SECRET && !!process.env.SUBSCRIPTION_PRODUCT_IDS,
    },
  });
}

export { handle as GET, handle as POST, handle as DELETE };
