import { aiCostUsd, effectiveSwitches, RESERVE_ANSWERS, type AiUsage, type CachedRecipe, type ReserveAnswer, type VideoSwitches } from "@anv/core/domain/import/videoImport";
import { importedRecipeSchema } from "@anv/core/domain/import/types";
import { Db, type DbEnv } from "@/server/admin/db";

export interface ImportDbEnv extends DbEnv {
  /**
   * Sign-in of the database role `aksama_import`: it may call the import functions and nothing else.
   * Without it every switch counts as off.
   */
  IMPORT_DB_TOKEN?: string;
}
export const importDbEnv = (): ImportDbEnv => ({ SUPABASE_URL: process.env.SUPABASE_URL, SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY, IMPORT_DB_TOKEN: process.env.IMPORT_DB_TOKEN });

export interface AccountStatus {
  credits: number;
  subscribed: boolean;
  videosLeft: number;
  videoLimit: number;
  budgetOpen: boolean;
}
export interface PurchaseChange {
  id: string;
  at: string;
  account: string;
  periodStart: string | null;
  expiresAt: string;
  sandbox: boolean;
}

/** Credits, subscriptions, cache and cost: thin names over the functions in 20261226000100_video_import.sql. */
export class ImportDb {
  private constructor(
    private readonly db: Db,
    private readonly token: string,
  ) {}
  static from(env: ImportDbEnv, fetchFn: typeof fetch): ImportDb | null {
    const db = Db.from(env, fetchFn);
    return db && env.IMPORT_DB_TOKEN ? new ImportDb(db, env.IMPORT_DB_TOKEN) : null;
  }
  private call(name: string, args: Record<string, unknown>) {
    return this.db.rpc(name, args, this.token);
  }
  async switches(): Promise<VideoSwitches> {
    return effectiveSwitches(await this.call("import_options", {}));
  }
  async status(account: string, estimate: number): Promise<AccountStatus> {
    return (await this.call("import_status", { p_account: account, p_estimate: estimate })) as AccountStatus;
  }
  async reserve(account: string, request: string, video: boolean, estimate: number): Promise<ReserveAnswer> {
    const a = await this.call("import_reserve", { p_account: account, p_request: request, p_video: video, p_estimate: estimate });
    if (!RESERVE_ANSWERS.includes(a as ReserveAnswer)) throw new Error("reserve");
    return a as ReserveAnswer;
  }
  async finish(request: string, route: string | null, reason: string | null): Promise<void> {
    await this.call("import_finish", { p_request: request, p_route: route, p_reason: reason });
  }
  async cached(platform: string, videoId: string, locale: string): Promise<CachedRecipe | null> {
    const r = (await this.call("video_recipe_get", { p_platform: platform, p_video: videoId, p_locale: locale })) as { route: "caption" | "video"; recipe: unknown } | null;
    if (!r) return null;
    if (r.recipe === null) return { route: r.route, recipe: null };
    // Read again with today's rules; an entry that no longer fits is simply made anew.
    const p = importedRecipeSchema.safeParse(r.recipe);
    return p.success ? { route: r.route, recipe: p.data } : null;
  }
  async cache(platform: string, videoId: string, locale: string, e: CachedRecipe): Promise<void> {
    await this.call("video_recipe_put", { p_platform: platform, p_video: videoId, p_locale: locale, p_route: e.route, p_recipe: e.recipe });
  }
  async credit(transaction: string, account: string): Promise<boolean> {
    return (await this.call("grant_ad_credit", { p_transaction: transaction, p_account: account })) === true;
  }
  async purchase(c: PurchaseChange): Promise<boolean> {
    return (await this.call("apply_purchase_event", { p_id: c.id, p_at: c.at, p_account: c.account, p_period_start: c.periodStart, p_expires_at: c.expiresAt, p_sandbox: c.sandbox })) === true;
  }
  async transfer(id: string, at: string, from: string[], to: string): Promise<boolean> {
    return (await this.call("transfer_purchase", { p_id: id, p_at: at, p_from: from, p_to: to })) === true;
  }
  async usage(kind: AiKind, u: AiUsage): Promise<void> {
    await this.call("record_ai_usage", { p_kind: kind, p_model: u.model, p_input: u.inputTokens, p_audio: u.audioTokens, p_output: u.outputTokens, p_cost: aiCostUsd(u) });
  }
}

export type AiKind = "caption" | "video" | "translate" | "draft";

/** Notes what an AI call cost, without waiting for it and without ever failing the request it belongs to. */
export function usageRecorder(kind: AiKind): (u: AiUsage) => void {
  const db = ImportDb.from(importDbEnv(), fetch);
  return (u) => void db?.usage(kind, u).catch(() => console.warn("[ai-usage] not recorded"));
}
