import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const dir = "../../supabase/migrations/";
const FILES = ["20261114000100_aksama_schema.sql", "20261225000100_owner_admin.sql", "20261226000100_video_import.sql"];
export const OWNER = "00000000-0000-0000-0000-0000000000a1";
export const SOMEONE = "00000000-0000-0000-0000-0000000000a2";
export const IMPORT_TOKEN = "import-token";
export const TEST_ENV = { SUPABASE_URL: "https://db.test", SUPABASE_ANON_KEY: "anon", IMPORT_DB_TOKEN: IMPORT_TOKEN };

/** The real migrations in a real Postgres (in this process), behind just enough of PostgREST for our own client. */
export async function testDatabase() {
  const pg = new PGlite();
  await pg.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role authenticator nologin;
    create schema auth; create schema extensions; create publication supabase_realtime;
    create schema storage; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid, bucket_id text, name text, owner_id text); create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated, service_role;`);
  for (const f of FILES) await pg.exec(readFileSync(dir + f, "utf8"));
  await pg.exec(`insert into auth.users (id, email) values ('${OWNER}', 'owner@t'), ('${SOMEONE}', 'x@t'); insert into aksama.app_owners (user_id) values ('${OWNER}');`);

  const state = { down: false, calls: [] as string[] };
  const who = (token: string): [string, string] => (token === IMPORT_TOKEN ? ["aksama_import", ""] : token === "owner" ? ["authenticated", OWNER] : token === "user" ? ["authenticated", SOMEONE] : ["anon", ""]);
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (state.down) throw new Error("down");
    const url = new URL(String(input));
    const [role, uid] = who(String((init!.headers as Record<string, string>).authorization).replace("Bearer ", ""));
    const body = init!.body ? (JSON.parse(String(init!.body)) as Record<string, unknown>) : {};
    const name = url.pathname.split("/").pop()!;
    state.calls.push(name);
    try {
      const out = await pg.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
        await tx.exec(`set local role ${role}`);
        const val = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v);
        if (url.pathname.includes("/rpc/")) {
          const keys = Object.keys(body);
          const r = await tx.query<{ r: unknown }>(`select aksama.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`, keys.map((k) => val(body[k])));
          return r.rows[0]?.r ?? null;
        }
        const cols = url.searchParams.get("select")!;
        if (init!.method === "GET") return (await tx.query(`select ${cols} from aksama.${name}`)).rows;
        const keys = Object.keys(body);
        return (await tx.query(`update aksama.${name} set ${keys.map((k, i) => `${k} = $${i + 1}`).join(", ")} where id returning ${cols}`, Object.values(body))).rows;
      });
      return new Response(JSON.stringify(out), { status: 200 });
    } catch (e) {
      return new Response(JSON.stringify({ code: (e as { code?: string }).code }), { status: 403 });
    }
  }) as typeof fetch;

  const sql = async <T = Record<string, unknown>>(q: string, params: unknown[] = []) => (await pg.query<T>(q, params)).rows;
  return {
    pg,
    sql,
    fetch: fetchFn,
    state,
    switches: (video: boolean, ads: boolean, sub: boolean) => sql("update aksama.import_settings set video_analysis=$1, rewarded_ads=$2, subscription=$3, monthly_video_limit=100, daily_ai_budget_usd=1", [video, ads, sub]),
    async clean() {
      state.down = false;
      state.calls = [];
      await pg.exec("truncate aksama.ad_rewards, aksama.import_requests, aksama.import_subscriptions, aksama.purchase_events, aksama.ai_usage, aksama.import_stats, aksama.video_recipes, aksama.ledger_entries cascade; update aksama.import_settings set video_analysis=false, rewarded_ads=false, subscription=false, monthly_video_limit=100, daily_ai_budget_usd=1;");
    },
  };
}
export type TestDatabase = Awaited<ReturnType<typeof testDatabase>>;
