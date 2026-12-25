import { ImportDb, importDbEnv } from "@/server/video/db";
import { handleOptions } from "@/server/video/handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Which paid ways are switched on. All off until the owner turns them on in the panel. */
export const GET = () => handleOptions(ImportDb.from(importDbEnv(), fetch));
