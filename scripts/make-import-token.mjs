#!/usr/bin/env node
/**
 * Makes IMPORT_DB_TOKEN: a sign-in for the database role `aksama_import`, which may only call the
 * functions of "recipe from video" (supabase/migrations/20261226000100_video_import.sql).
 * Reads JWT_SECRET from the environment or .secrets/self-host.env and writes the token to that file.
 * The token is never printed.
 */
import { createHmac } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const FILE = ".secrets/self-host.env";
const text = existsSync(FILE) ? readFileSync(FILE, "utf8") : "";
const secret = process.env.JWT_SECRET ?? text.match(/^JWT_SECRET=["']?([^"'\n]+)/m)?.[1];
if (!secret) {
  console.error(`JWT_SECRET is not in the environment or in ${FILE}.`);
  process.exit(1);
}
const part = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const head = `${part({ alg: "HS256", typ: "JWT" })}.${part({ role: "aksama_import", iss: "supabase", iat: now, exp: now + 10 * 365 * 24 * 3600 })}`;
const token = `${head}.${createHmac("sha256", secret).update(head).digest("base64url")}`;
const line = `IMPORT_DB_TOKEN=${token}`;
writeFileSync(FILE, /^IMPORT_DB_TOKEN=/m.test(text) ? text.replace(/^IMPORT_DB_TOKEN=.*$/m, line) : `${text.replace(/\n*$/, "\n")}${line}\n`, { mode: 0o600 });
chmodSync(FILE, 0o600);
console.log(`IMPORT_DB_TOKEN written to ${FILE}.`);
