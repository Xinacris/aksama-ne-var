import { dbEnv } from "@/server/admin/db";
import { createCatalogHandler } from "@/server/public/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = createCatalogHandler({ env: dbEnv, fetch, now: Date.now });
