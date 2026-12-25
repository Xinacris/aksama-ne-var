import type { Tokens } from "./db";

export const ACCESS_COOKIE = "anv_admin";
export const REFRESH_COOKIE = "anv_admin_r";
/** Sent only to /admin, never readable by scripts, never sent along from another site. */
export const COOKIE = { path: "/admin", httpOnly: true, secure: true, sameSite: "strict" } as const;
export const REFRESH_MAX_AGE = 60 * 60 * 24 * 14;
/** Dropped a minute early, so the proxy renews it before the database would refuse it. */
export const accessMaxAge = (t: Tokens) => Math.max(30, t.expiresIn - 60);

const serialize = (name: string, value: string, maxAge: number) => `${name}=${encodeURIComponent(value)}; Path=${COOKIE.path}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;

export function sessionCookies(t: Tokens | null): string[] {
  return t
    ? [serialize(ACCESS_COOKIE, t.access, accessMaxAge(t)), serialize(REFRESH_COOKIE, t.refresh, REFRESH_MAX_AGE)]
    : [serialize(ACCESS_COOKIE, "", 0), serialize(REFRESH_COOKIE, "", 0)];
}

export function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.headers.get("cookie") ?? "").split(/;\s*/)) {
    const at = part.indexOf("=");
    if (part.slice(0, at) === name) {
      try {
        return decodeURIComponent(part.slice(at + 1)) || undefined;
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

/** A state-changing request must come from our own pages. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? new URL(req.url).host;
  try {
    return !!origin && new URL(origin).host === host;
  } catch {
    return false;
  }
}
