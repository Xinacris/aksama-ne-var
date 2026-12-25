import "server-only";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Db, dbEnv } from "./db";
import { ACCESS_COOKIE } from "./session";

/** Every admin page starts with this: anyone who isn't the owner gets a plain 404. */
export async function requireOwner(): Promise<void> {
  const db = Db.from(dbEnv(), fetch);
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!db || !(await db.isOwner(token))) notFound();
}
