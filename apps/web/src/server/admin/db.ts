/**
 * The owner's Supabase over its REST API. The web app holds only the public (anon) key: every admin
 * query runs with the owner's own sign-in, so row level security decides, not this code.
 */
export interface DbEnv {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  /** Random secret in the address of the sign-in page (/admin/giris/<key>). */
  ADMIN_LOGIN_KEY?: string;
}
export const dbEnv = (): DbEnv => ({ SUPABASE_URL: process.env.SUPABASE_URL, SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY, ADMIN_LOGIN_KEY: process.env.ADMIN_LOGIN_KEY });

const TIMEOUT_MS = 8_000;

export class DbError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`db ${status} ${code}`);
    this.name = "DbError";
  }
}

export interface Tokens {
  access: string;
  refresh: string;
  expiresIn: number;
}

export class Db {
  private constructor(
    private readonly url: string,
    private readonly key: string,
    private readonly fetchFn: typeof fetch,
  ) {}

  static from(env: DbEnv, fetchFn: typeof fetch): Db | null {
    return env.SUPABASE_URL && env.SUPABASE_ANON_KEY ? new Db(env.SUPABASE_URL.replace(/\/$/, ""), env.SUPABASE_ANON_KEY, fetchFn) : null;
  }

  private async send(path: string, init: { method: string; token?: string; body?: unknown; headers?: Record<string, string> }): Promise<unknown> {
    let res: Response;
    try {
      res = await this.fetchFn(`${this.url}${path}`, {
        method: init.method,
        headers: { apikey: this.key, authorization: `Bearer ${init.token ?? this.key}`, "content-type": "application/json", ...init.headers },
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
    } catch {
      throw new DbError(503, "unreachable");
    }
    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      // an HTML error page from the proxy in front
    }
    if (!res.ok) throw new DbError(res.status, String((body as { code?: unknown } | null)?.code ?? "error"));
    return body;
  }

  /** A row query in the `aksama` schema. */
  rest(method: string, path: string, token: string, body?: unknown, prefer?: string): Promise<unknown> {
    return this.send(`/rest/v1/${path}`, { method, token, body, headers: { "accept-profile": "aksama", "content-profile": "aksama", ...(prefer ? { prefer } : {}) } });
  }

  /** Every row, past the server's page size. */
  async all(path: string, token: string): Promise<unknown[]> {
    const out: unknown[] = [];
    for (let offset = 0; offset < 50_000; offset += 500) {
      const page = (await this.rest("GET", `${path}&limit=500&offset=${offset}`, token)) as unknown[];
      out.push(...page);
      if (page.length < 500) break;
    }
    return out;
  }

  rpc(name: string, args: Record<string, unknown>, token?: string): Promise<unknown> {
    return this.send(`/rest/v1/rpc/${name}`, { method: "POST", token, body: args, headers: { "content-profile": "aksama" } });
  }

  async signIn(grant: { email: string; password: string } | { refresh_token: string }): Promise<Tokens> {
    const type = "refresh_token" in grant ? "refresh_token" : "password";
    const b = (await this.send(`/auth/v1/token?grant_type=${type}`, { method: "POST", body: grant })) as { access_token?: string; refresh_token?: string; expires_in?: number };
    if (!b?.access_token || !b.refresh_token) throw new DbError(502, "no_token");
    return { access: b.access_token, refresh: b.refresh_token, expiresIn: b.expires_in ?? 3600 };
  }

  async signOut(token: string): Promise<void> {
    await this.send("/auth/v1/logout?scope=local", { method: "POST", token });
  }

  /** The database's own answer for this sign-in; anything but a clear yes is a no. */
  async isOwner(token: string | undefined): Promise<boolean> {
    if (!token) return false;
    try {
      return (await this.rpc("is_app_owner", {}, token)) === true;
    } catch {
      return false;
    }
  }
}
