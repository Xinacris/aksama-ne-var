import { a } from "./strings";

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  body: T;
  /** A sentence for the screen when the request itself failed; null when `body` says more. */
  message: string | null;
}

/** Requests of the owner's panel. Never throws: what was typed stays on screen whatever happens. */
export async function adminApi<T>(method: "GET" | "POST" | "DELETE", path: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`/admin/api/${path}`, { method, headers: { "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const json = (await res.json().catch(() => ({}))) as T;
    const message = res.ok ? null : res.status === 404 ? a("signedOut") : res.status === 429 ? a("limited") : res.status >= 500 ? a("unavailable") : null;
    return { ok: res.ok, status: res.status, body: json, message };
  } catch {
    return { ok: false, status: 0, body: {} as T, message: a("unavailable") };
  }
}
