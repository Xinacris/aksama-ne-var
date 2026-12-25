import { t } from "@anv/core/i18n";
import type tr from "@anv/core/i18n/tr.json";

export type AdminKey = keyof (typeof tr)["admin"];

/** Text of the owner's panel (`admin.*` in the catalogs). */
export function a(key: AdminKey, vars: Record<string, string | number> = {}): string {
  return t(`admin.${key}`, vars);
}
