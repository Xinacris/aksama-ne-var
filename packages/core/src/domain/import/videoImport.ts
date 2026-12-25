import { z } from "zod";
import type { SourcePlatform } from "../../data/models";
import type { ImportedRecipe, ImportResult } from "./types";

/**
 * Recipe from a social video, paid with a rewarded ad or a subscription. Everything here is decided by
 * three server switches that start off; while they are off nothing in the apps uses this file's flow.
 */
export interface VideoSwitches {
  videoAnalysis: boolean;
  rewardedAds: boolean;
  subscription: boolean;
}
export const ALL_OFF: VideoSwitches = { videoAnalysis: false, rewardedAds: false, subscription: false };

/** What the switches mean for users: video reading needs a way to pay for it. Anything unreadable is off. */
export function effectiveSwitches(raw: unknown): VideoSwitches {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rewardedAds = s.rewardedAds === true;
  const subscription = s.subscription === true;
  return { rewardedAds, subscription, videoAnalysis: s.videoAnalysis === true && (rewardedAds || subscription) };
}

/** Is there an ad or a subscription at all? If not, link import is the free one it always was. */
export const flowOn = (s: VideoSwitches) => s.rewardedAds || s.subscription;

export const isSocial = (p: SourcePlatform | null | undefined): p is Exclude<SourcePlatform, "web"> => p === "youtube" || p === "instagram" || p === "tiktok";

/** Longer videos are not read. */
export const MAX_VIDEO_SECONDS = 180;

/** At least two ingredients and one step; anything less isn't a recipe worth a credit. */
export function usableRecipe(r: ImportedRecipe | null | undefined): r is ImportedRecipe {
  return !!r && r.ingredients.length >= 2 && r.steps.length >= 1;
}

/** An amount nobody stated stays empty and says so. */
export function markMissingAmounts(r: ImportedRecipe, label: string): ImportedRecipe {
  return {
    ...r,
    ingredients: r.ingredients.map((i) => {
      if (i.amount !== null || i.note?.includes(label)) return i;
      const note = i.note ? `${i.note}, ${label}` : label;
      return { ...i, note: note.length <= 80 ? note : label };
    }),
  };
}

// ───────────────────────── the order: cache, caption, video ─────────────────────────

/** The answer of the one entitlement check (`aksama.import_reserve`). */
export const RESERVE_ANSWERS = ["credit", "subscription", "none", "done", "limit", "busy", "budget"] as const;
export type ReserveAnswer = (typeof RESERVE_ANSWERS)[number];
export type ImportRoute = "cache" | "caption" | "video";
export type FailReason = "no_recipe" | "error" | "limit" | "budget" | "unsuitable";

export interface CachedRecipe {
  route: "caption" | "video";
  /** Null: the video was read before and has no recipe in it. */
  recipe: ImportedRecipe | null;
}

export interface CaptionAnswer {
  draft: ImportedRecipe | null;
  /** Read by an AI provider: worth sharing. The rule parser's rough drafts are not cached. */
  cacheable: boolean;
}

export interface ExtractDeps {
  reserve(video: boolean): Promise<ReserveAnswer>;
  /** With a route: delivered, the credit is spent. With a reason: not delivered, everything goes back. */
  finish(out: { route: ImportRoute } | { reason: FailReason }): Promise<void>;
  cacheGet(): Promise<CachedRecipe | null>;
  cachePut(entry: CachedRecipe): Promise<void>;
  caption(): Promise<CaptionAnswer>;
  /** Null when this video can't be read (platform, length, private, switched off, no permission). Checked only when needed. */
  video(): Promise<(() => Promise<ImportedRecipe | null>) | null>;
}

export type ExtractOutcome =
  | { state: "done"; recipe: ImportedRecipe; route: ImportRoute }
  | { state: "none" }
  | { state: "busy" }
  | { state: "failed"; reason: FailReason };

/**
 * Cheapest first: a recipe someone already got, then the caption, then the video itself. The credit is
 * reserved before anything is read and spent only when a recipe comes out.
 */
export async function extractVideoRecipe(d: ExtractDeps): Promise<ExtractOutcome> {
  const right = await d.reserve(false);
  if (right === "none") return { state: "none" };
  if (right === "busy") return { state: "busy" };
  // Delivered before (the app was closed, or the same link again): once more, for nothing.
  const again = right === "done";
  const finish = async (out: Parameters<ExtractDeps["finish"]>[0]) => {
    if (!again) await d.finish(out);
  };
  // The recipe is there: a database that just went away must not keep it from the person.
  const delivered = (route: ImportRoute) => finish({ route }).catch(() => {});
  const fail = async (reason: FailReason): Promise<ExtractOutcome> => {
    await finish({ reason });
    return { state: "failed", reason };
  };
  try {
    const known = await d.cacheGet();
    if (usableRecipe(known?.recipe)) {
      await delivered("cache");
      return { state: "done", recipe: known.recipe, route: "cache" };
    }
    const caption = await d.caption();
    if (usableRecipe(caption.draft)) {
      if (caption.cacheable) await d.cachePut({ route: "caption", recipe: caption.draft });
      await delivered("caption");
      return { state: "done", recipe: caption.draft, route: "caption" };
    }
    if (known || again) return fail("no_recipe");
    const watch = await d.video();
    if (!watch) return fail("unsuitable");
    const paid = await d.reserve(true);
    if (paid === "limit" || paid === "budget") return fail(paid);
    if (paid !== "credit" && paid !== "subscription") return fail("error");
    const recipe = await watch();
    if (!usableRecipe(recipe)) {
      await d.cachePut({ route: "video", recipe: null });
      return fail("no_recipe");
    }
    await d.cachePut({ route: "video", recipe });
    await delivered("video");
    return { state: "done", recipe, route: "video" };
  } catch {
    // The reservation runs out by itself if this can't be written either.
    await finish({ reason: "error" }).catch(() => {});
    return { state: "failed", reason: "error" };
  }
}

// ───────────────────────── AI cost ─────────────────────────

/** List prices in USD per million tokens (ai.google.dev/gemini-api/docs/pricing, docs/IMPORT.md; 2026-12-25). */
export const AI_PRICES: Record<string, { input: number; audio: number; output: number }> = {
  "gemini-3.1-flash-lite": { input: 0.25, audio: 0.5, output: 1.5 },
  "gemini-3.5-flash-lite": { input: 0.3, audio: 0.3, output: 2.5 },
  "gemini-2.5-flash-lite": { input: 0.1, audio: 0.3, output: 0.4 },
  "claude-haiku-5-5": { input: 0.1, audio: 0.1, output: 0.5 },
};
/** A model without a price here counts as a dear one, so the budget is never passed unnoticed. */
const UNKNOWN_PRICE = { input: 2, audio: 2, output: 12 };

export interface AiUsage {
  model: string;
  /** Text, image and video tokens. */
  inputTokens: number;
  audioTokens: number;
  /** Thinking included. */
  outputTokens: number;
}

export function aiCostUsd(u: AiUsage): number {
  const p = AI_PRICES[u.model] ?? UNKNOWN_PRICE;
  return Math.ceil(u.inputTokens * p.input + u.audioTokens * p.audio + u.outputTokens * p.output) / 1_000_000;
}

/** The most a video of this length can cost: a frame a second at low resolution, its sound, a full answer. */
export function videoCostCeiling(model: string, seconds: number, maxOutputTokens: number): number {
  const s = Math.min(Math.max(seconds, 1), MAX_VIDEO_SECONDS);
  return aiCostUsd({ model, inputTokens: 3000 + s * 80, audioTokens: s * 32, outputTokens: maxOutputTokens });
}

// ───────────────────────── request and answers ─────────────────────────

export const videoRequestSchema = z
  .object({
    op: z.enum(["status", "check", "extract"]),
    /** Random number this installation made up. The server keeps only its hash. */
    install: z.string().uuid(),
    /** Random number of this link on this phone: the same link again is never paid twice. */
    request: z.string().uuid().optional(),
    url: z.string().trim().max(2048).optional().default(""),
    locale: z.enum(["tr", "en"]).optional().default("tr"),
    /** The person allowed the named AI services to read the caption and, for YouTube, the video. */
    ai: z.boolean().optional().default(false),
  })
  .strict();
export type VideoRequest = z.input<typeof videoRequestSchema>;

export interface ImportRights {
  /** Hash of the installation number: what the ad network and the purchase service get to see. */
  account: string;
  credits: number;
  subscribed: boolean;
  videosLeft: number;
  videoLimit: number;
}

export type VideoAnswer = { rights?: ImportRights; message?: string | null } & (
  | { state: "off" | "status" | "busy" }
  /** The link leads to a written recipe on a website: free as always. */
  | { state: "free"; result: ImportResult }
  /** Nothing to pay for: paste the text. */
  | { state: "paste"; result: ImportResult | null; message: string }
  | { state: "choice" | "ready"; result: ImportResult }
  | { state: "done"; result: ImportResult; route: ImportRoute }
  /** The credit (or the subscription's video) was not used. */
  | { state: "failed"; result: ImportResult | null; reason: FailReason; message: string }
);
