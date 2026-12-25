import { dbEnv } from "@/server/admin/db";
import { DailyLimiter } from "@/server/import/rateLimit";
import { handleSuggestions } from "@/server/public/suggestions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const perAddress = new DailyLimiter(60);
const total = new DailyLimiter(2000);
const handle = (req: Request) => handleSuggestions(req, { env: dbEnv(), fetch, perAddress, total });

export { handle as GET, handle as POST, handle as DELETE };
