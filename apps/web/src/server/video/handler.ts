import { createHash } from "node:crypto";
import { ALL_OFF, extractVideoRecipe, flowOn, isSocial, markMissingAmounts, MAX_VIDEO_SECONDS, usableRecipe, videoCostCeiling, videoRequestSchema, type FailReason, type ImportRights, type VideoAnswer, type VideoSwitches } from "@anv/core/domain/import/videoImport";
import { videoIdOf } from "@anv/core/domain/import/detect";
import { SourceUnavailableError } from "@anv/core/domain/import/adapters";
import { youtubeFacts, type VideoFacts } from "@anv/core/domain/import/adapters/youtube";
import { runImport, type ImportOutcome } from "@anv/core/domain/import/pipeline";
import type { ImportedRecipe, ImportResult } from "@anv/core/domain/import/types";
import { i18n } from "@anv/core/i18n";
import { importFetch, providersFromEnv, requestLocale, type HandlerDeps, type ImportEnv } from "@/server/import/handler";
import type { DailyLimiter } from "@/server/import/rateLimit";
import { structureRecipe } from "@/server/llm";
import { GEMINI_DEFAULT_MODEL, GEMINI_MAX_TOKENS, geminiProvider } from "@/server/llm/gemini";
import { validateDraft } from "@/server/llm/validate";
import type { AiKind, ImportDb } from "./db";
import type { AiUsage } from "@anv/core/domain/import/videoImport";

/** Caption, then the video: Gemini needs 10–30 s for a few minutes of video. */
export const VIDEO_TIMEOUT_MS = 80_000;
const LOOK_TIMEOUT_MS = 12_000;
const CAPTION_TIMEOUT_MS = 25_000;

export interface VideoEnv extends ImportEnv {
  /**
   * Gemini key of a project with billing. Google may use free-tier content to improve its products, so a
   * video is only read with this key, and this flow's captions prefer it.
   */
  GEMINI_PAID_API_KEY?: string;
  /** Model for videos; the cheapest Flash-Lite open to new projects by default. */
  GEMINI_VIDEO_MODEL?: string;
}

export interface VideoDeps extends Pick<HandlerDeps, "fetch" | "webFetch" | "anthropic" | "geminiFetch"> {
  env: VideoEnv;
  db: ImportDb | null;
  /** Per installation and per address, a day. */
  perInstall: DailyLimiter;
  perAddress: DailyLimiter;
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

/** GET /api/import/options. No database, no answer, anything odd: off. */
export async function handleOptions(db: ImportDb | null): Promise<Response> {
  let s: VideoSwitches = ALL_OFF;
  try {
    if (db) s = await db.switches();
  } catch {
    // off
  }
  return json(s);
}

type Tr = (key: string, o?: Record<string, unknown>) => string;
const FAIL_TEXT: Record<FailReason, string> = { no_recipe: "video.fail.noRecipe", error: "video.fail.error", limit: "video.fail.limit", budget: "video.fail.budget", unsuitable: "video.fail.unsuitable" };

/** POST /api/import/video: { op: status | check | extract }. The one door for paid imports, whoever the client is. */
export async function handleVideo(req: Request, deps: VideoDeps): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  const parsed = videoRequestSchema.safeParse(body);
  const tr: Tr = i18n.getFixedT(parsed.success ? parsed.data.locale : requestLocale(req));
  if (!parsed.success) return json({ state: "paste", result: null, message: tr("import.msg.badRequest") } satisfies VideoAnswer, 400);
  const { op, install, request, url, locale, ai } = parsed.data;
  const db = deps.db;
  const answer = (a: VideoAnswer, status = 200) => json(a, status);
  let switches = ALL_OFF;
  try {
    if (db) switches = await db.switches();
  } catch {
    // off
  }
  if (!db || !flowOn(switches)) return answer({ state: "off" });

  const account = sha256(`anv-install|${install}`);
  const model = deps.env.GEMINI_VIDEO_MODEL?.trim() || GEMINI_DEFAULT_MODEL;
  const ceiling = (seconds: number) => videoCostCeiling(model, seconds, GEMINI_MAX_TOKENS);
  const rights = async (): Promise<ImportRights & { budgetOpen: boolean }> => ({ account, ...(await db.status(account, ceiling(MAX_VIDEO_SECONDS))) });
  const shown = ({ account, credits, subscribed, videosLeft, videoLimit }: ImportRights): ImportRights => ({ account, credits, subscribed, videosLeft, videoLimit });

  try {
    if (op === "status") return answer({ state: "status", rights: shown(await rights()) });

    const address = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "anon";
    if (!deps.perAddress.take(address) || !deps.perInstall.take(account)) return answer({ state: "paste", result: null, message: tr("video.fail.rate") }, 429);

    const signal = AbortSignal.timeout(VIDEO_TIMEOUT_MS);
    const ctx = { fetch: importFetch(deps), env: { YOUTUBE_API_KEY: deps.env.YOUTUBE_API_KEY }, signal, t: tr };
    // Without AI: what the platform says about the link, and a linked written recipe if there is one.
    const seen: ImportOutcome = await runImport({ url }, { ...ctx, signal: AbortSignal.any([signal, AbortSignal.timeout(LOOK_TIMEOUT_MS)]) });
    const look = seen.result;
    const platform = look.source?.platform;
    // Websites, and videos that link their written recipe, stay free.
    if (!isSocial(platform) || (look.provider === "web" && look.draft)) return answer(look.draft && !look.needsPaste ? { state: "free", result: look } : { state: "paste", result: { ...look, draft: null }, message: look.message ?? tr("import.msg.failed") });
    const link = look.source!.url;
    const videoId = videoIdOf(link) ?? seen.videoId ?? null;
    // Nothing came back at all: deleted, private or not reachable. A cached recipe is not given out for it.
    const gone = !look.source!.hasText && !look.source!.title && look.source!.availability !== "public";
    const paste = (message: string | null): VideoAnswer => ({ state: "paste", result: { ...look, draft: null, needsPaste: true }, message: message ?? tr("import.msg.noIngredients") });
    if (gone || !videoId) return answer(paste(look.message));

    let known: { facts: VideoFacts | null } | null = null;
    const facts = async () => {
      known ??= { facts: await youtubeFacts(link, ctx).catch((e: unknown) => { if (e instanceof SourceUnavailableError) return null; throw e; }) };
      return known.facts;
    };
    /** Null when the video may be read; otherwise why not. */
    const videoProblem = async (): Promise<string | null> => {
      if (!switches.videoAnalysis || !deps.env.GEMINI_PAID_API_KEY || !ai) return look.message ?? tr("import.msg.noIngredients");
      if (platform !== "youtube") return look.message ?? tr("import.msg.noIngredients");
      const f = await facts();
      if (!f || !f.open) return tr("video.fail.closed");
      return f.seconds > MAX_VIDEO_SECONDS ? tr("video.fail.long", { n: MAX_VIDEO_SECONDS / 60 }) : null;
    };

    if (op === "check") {
      const [cached, mine] = await Promise.all([db.cached(platform, videoId, locale), rights()]);
      const cheap = usableRecipe(cached?.recipe) || !look.needsPaste;
      if (!cheap) {
        if (cached) return answer({ ...paste(tr("video.fail.noRecipe")), rights: shown(mine) });
        const problem = await videoProblem();
        if (problem) return answer({ ...paste(problem), rights: shown(mine) });
        if (!mine.budgetOpen) return answer({ ...paste(tr("video.fail.budget")), rights: shown(mine) });
      }
      const covered = mine.credits > 0 || (mine.subscribed && (cheap || mine.videosLeft > 0));
      const message = mine.subscribed && !covered ? tr("video.fail.limit", { n: mine.videoLimit }) : null;
      return answer({ state: covered ? "ready" : "choice", result: { ...look, draft: null, message: null }, rights: shown(mine), message });
    }

    if (!request) return answer(paste(tr("import.msg.badRequest")), 400);
    const ticket = sha256(`${account}|${request}|${platform}|${videoId}`);
    const record = (kind: AiKind) => (u: AiUsage) => db.usage(kind, u).catch(() => console.warn("[ai-usage] not recorded"));
    const writes: Promise<unknown>[] = [];
    const paidEnv: ImportEnv = deps.env.GEMINI_PAID_API_KEY ? { ...deps.env, GEMINI_API_KEY: deps.env.GEMINI_PAID_API_KEY } : deps.env;
    let captionResult: ImportResult | null = null;

    const out = await extractVideoRecipe({
      reserve: (video) => db.reserve(account, ticket, video, video ? ceiling(known?.facts?.seconds ?? MAX_VIDEO_SECONDS) : 0),
      async finish(o) {
        // The cost is written before the reservation closes, so the day's budget never has a gap.
        await Promise.all(writes);
        await db.finish(ticket, "route" in o ? o.route : null, "reason" in o ? o.reason : null);
      },
      cacheGet: () => db.cached(platform, videoId, locale),
      // Not being able to share it is no reason to lose it.
      cachePut: (e) => db.cache(platform, videoId, locale, e).catch(() => console.warn("[video] not cached")),
      async caption() {
        if (look.needsPaste) return { draft: null, cacheable: false };
        const providers = ai ? providersFromEnv(paidEnv, { ...deps, onUsage: (u) => void writes.push(record("caption")(u)) }) : [];
        const deadline = Date.now() + CAPTION_TIMEOUT_MS;
        const within = AbortSignal.any([signal, AbortSignal.timeout(CAPTION_TIMEOUT_MS)]);
        const { result } = await runImport({ url: link }, { ...ctx, ...(providers.length ? { structure: (t, meta) => structureRecipe(t, { ...meta, locale, guarded: true }, { providers, signal: within, deadline }) } : {}) });
        captionResult = result;
        return { draft: result.draft, cacheable: result.path === "llm" };
      },
      async video() {
        if (await videoProblem()) return null;
        const gemini = geminiProvider({ apiKey: deps.env.GEMINI_PAID_API_KEY!, model, fetch: deps.geminiFetch ?? deps.fetch, onUsage: (u) => void writes.push(record("video")(u)) });
        return async (): Promise<ImportedRecipe | null> => {
          const before = writes.length;
          let raw: unknown;
          try {
            raw = await gemini.video(link, locale, signal);
          } catch (e) {
            // Cut off half way: Google may still bill it, so count the most it can have cost.
            if (writes.length === before && signal.aborted) writes.push(record("video")({ model, inputTokens: 3000 + known!.facts!.seconds * 80, audioTokens: known!.facts!.seconds * 32, outputTokens: 0 }));
            throw e;
          }
          return validateDraft(raw);
        };
      },
    });

    if (out.state === "busy") return answer({ state: "busy" });
    const mine = shown(await rights().catch(() => ({ account, credits: 0, subscribed: false, videosLeft: 0, videoLimit: 0, budgetOpen: false })));
    if (out.state === "none") return answer({ state: "choice", result: { ...look, draft: null, message: null }, rights: mine });
    if (out.state === "failed") return answer({ state: "failed", reason: out.reason, result: { ...look, draft: null, needsPaste: true }, message: tr(FAIL_TEXT[out.reason], { n: mine.videoLimit }), rights: mine });
    const base: ImportResult = out.route === "caption" && captionResult ? captionResult : { ...look, path: "llm", provider: "gemini", sourceText: null, sourceLang: out.recipe.sourceLang ?? null };
    return answer({ state: "done", route: out.route, rights: mine, result: { ...base, draft: markMissingAmounts(out.recipe, tr("video.noAmount")), needsPaste: false, message: null } });
  } catch (e) {
    console.error("[video] failed:", e instanceof Error ? e.name : "unknown");
    return answer({ state: "failed", reason: "error", result: null, message: tr("video.fail.error") }, 503);
  }
}
