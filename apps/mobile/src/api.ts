import { getLocale } from "@anv/core/i18n";

/** The web app hosts /api/import and /api/translate; phones call it over HTTPS. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "https://aksama-ne-var.mustafalieren.tr").replace(
  /\/$/,
  "",
);

/** The server gives up after 25 s; a dead connection must not leave the button spinning. */
const TIMEOUT_MS = 32_000;

export async function postJson<T>(
  path: string,
  body: unknown,
): Promise<{ ok: boolean; status: number; body: T }> {
  const gaveUp = new AbortController();
  const timer = setTimeout(() => gaveUp.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", "accept-language": getLocale() },
      body: JSON.stringify(body),
      signal: gaveUp.signal,
    });
    let json: T;
    try {
      json = (await res.json()) as T;
    } catch {
      json = {} as T;
    }
    return { ok: res.ok, status: res.status, body: json };
  } finally {
    clearTimeout(timer);
  }
}
