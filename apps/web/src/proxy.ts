import { NextResponse, type NextRequest } from "next/server";
import { Db, dbEnv } from "@/server/admin/db";
import { ACCESS_COOKIE, accessMaxAge, COOKIE, REFRESH_COOKIE, REFRESH_MAX_AGE } from "@/server/admin/session";

export const config = { matcher: ["/admin", "/admin/:path*"] };

/**
 * Only for /admin: keeps the owner signed in, and answers everyone without a sign-in exactly like an
 * address that doesn't exist. This is not the protection: every page and request checks the owner itself.
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hidden = (res: NextResponse) => {
    res.headers.set("x-robots-tag", "noindex, nofollow");
    return res;
  };
  const signingIn = pathname.startsWith("/admin/giris/") || pathname === "/admin/api/login";
  if (signingIn || req.cookies.get(ACCESS_COOKIE)?.value) return hidden(NextResponse.next());

  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  const db = Db.from(dbEnv(), fetch);
  if (refresh && db) {
    try {
      const t = await db.signIn({ refresh_token: refresh });
      req.cookies.set(ACCESS_COOKIE, t.access);
      req.cookies.set(REFRESH_COOKIE, t.refresh);
      const res = NextResponse.next({ request: { headers: new Headers(req.headers) } });
      res.cookies.set(ACCESS_COOKIE, t.access, { ...COOKIE, maxAge: accessMaxAge(t) });
      res.cookies.set(REFRESH_COOKIE, t.refresh, { ...COOKIE, maxAge: REFRESH_MAX_AGE });
      return hidden(res);
    } catch {
      // expired or withdrawn: like anyone else
    }
  }
  return hidden(NextResponse.rewrite(new URL("/_yok", req.url)));
}
