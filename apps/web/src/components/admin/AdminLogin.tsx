"use client";

import { useState } from "react";
import { Button } from "../ui/Button";
import { TextField } from "../ui/Field";
import s from "./admin.module.css";
import { adminApi } from "./api";
import { a } from "./strings";

export function AdminLogin({ loginKey }: { loginKey: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <main className={`${s.page} ${s.login}`}>
      <h1 className={s.title}>{a("title")}</h1>
      <form
        className={s.card}
        method="post"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const r = await adminApi("POST", "login", { key: loginKey, email: email.trim(), password });
          if (r.ok) return window.location.replace("/admin");
          setBusy(false);
          setError(r.status === 401 || r.status === 404 ? a("wrong") : (r.message ?? a("wrong")));
        }}
      >
        <TextField label={a("email")} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField label={a("password")} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && (
          <p className={s.error} role="alert">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" block disabled={busy}>
          {a("signIn")}
        </Button>
      </form>
    </main>
  );
}
