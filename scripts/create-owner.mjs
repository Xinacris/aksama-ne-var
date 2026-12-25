#!/usr/bin/env node
/**
 * Creates the owner's sign-in for the admin panel. You run it; it asks for your own e-mail and password:
 *
 *   node scripts/create-owner.mjs
 *
 * Reads the database address and service key from .secrets/self-host.env (never committed). The password goes
 * only to your own database; nothing is printed or saved. Running it again for the same e-mail sets a new password.
 */
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";

const env = {};
try {
  for (const line of readFileSync(new URL("../.secrets/self-host.env", import.meta.url), "utf8").split("\n")) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m) env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  }
} catch {
  fail("Couldn't read .secrets/self-host.env. Run this on the computer that has it.");
}
const url = env.SUPABASE_URL?.replace(/\/$/, "");
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) fail("SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing in .secrets/self-host.env.");
if (!process.stdin.isTTY) fail("Run this in a terminal: it asks for your e-mail and password.");

function fail(text) {
  console.error(text);
  process.exit(1);
}

function ask(question, hidden = false) {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  if (hidden) rl._writeToOutput = (s) => rl.output.write(s.includes(question) ? question : "");
  return new Promise((resolve) => {
    rl.on("SIGINT", () => process.exit(130));
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function api(method, path, body, extra = {}) {
  const res = await fetch(url + path, { method, headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json", ...extra }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // not JSON
  }
  return { ok: res.ok, status: res.status, json };
}

const email = (await ask("E-mail: ")).trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("That isn't an e-mail address.");
const password = await ask("Password (12 characters or more): ", true);
if (password.length < 12) fail("Too short: use 12 characters or more.");
if ((await ask("Password again: ", true)) !== password) fail("The passwords differ.");

let created = await api("POST", "/auth/v1/admin/users", { email, password, email_confirm: true });
let id = created.json?.id;
if (!created.ok) {
  // Already there: find it and set the new password.
  for (let page = 1; !id && page <= 50; page++) {
    const list = await api("GET", `/auth/v1/admin/users?page=${page}&per_page=100`);
    if (!list.ok) fail(`The database refused (${created.status}). Nothing was changed.`);
    id = list.json.users.find((u) => u.email === email)?.id;
    if (list.json.users.length < 100) break;
  }
  if (!id) fail(`The account couldn't be created (${created.status}${created.json?.msg ? `: ${created.json.msg}` : ""}).`);
  const updated = await api("PUT", `/auth/v1/admin/users/${id}`, { password, email_confirm: true });
  if (!updated.ok) fail(`The password couldn't be set (${updated.status}).`);
}
const owner = await api("POST", "/rest/v1/app_owners?on_conflict=user_id", { user_id: id }, { "content-profile": "aksama", prefer: "resolution=ignore-duplicates" });
if (!owner.ok) fail(`The account exists, but couldn't be made the owner (${owner.status}). Run this again.`);
console.log(`Done. Sign in at ${env.ADMIN_LOGIN_URL ?? "https://aksama-ne-var.mustafalieren.tr/admin/giris/<ADMIN_LOGIN_KEY>"}`);
