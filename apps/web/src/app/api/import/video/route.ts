import Anthropic from "@anthropic-ai/sdk";
import { guardedFetch } from "@/server/import/guardedFetch";
import { DailyLimiter } from "@/server/import/rateLimit";
import { ImportDb, importDbEnv } from "@/server/video/db";
import { handleVideo } from "@/server/video/handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 90;

const perInstall = new DailyLimiter(80);
const perAddress = new DailyLimiter(300);

export function POST(req: Request) {
  const { AI_PROVIDER, GEMINI_API_KEY, GEMINI_MODEL, ANTHROPIC_API_KEY, YOUTUBE_API_KEY, GEMINI_PAID_API_KEY, GEMINI_VIDEO_MODEL } = process.env;
  return handleVideo(req, {
    fetch,
    webFetch: guardedFetch(fetch),
    env: { AI_PROVIDER, GEMINI_API_KEY, GEMINI_MODEL, ANTHROPIC_API_KEY, YOUTUBE_API_KEY, GEMINI_PAID_API_KEY, GEMINI_VIDEO_MODEL },
    anthropic: (apiKey) => new Anthropic({ apiKey }),
    db: ImportDb.from(importDbEnv(), fetch),
    perInstall,
    perAddress,
  });
}
