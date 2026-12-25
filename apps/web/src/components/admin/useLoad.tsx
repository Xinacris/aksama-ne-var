"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "../ui/Button";
import s from "./admin.module.css";
import { adminApi } from "./api";
import { a } from "./strings";

/** One GET, with its error and a way to try again. */
export function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await adminApi<T>("GET", path);
    if (r.ok) setData(r.body);
    setError(r.ok ? null : (r.message ?? a("unavailable")));
  }, [path]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the state is set after the request, not in the effect
    void load();
  }, [load]);
  const state = error ? (
    <div className={s.actions} role="alert">
      <p className={s.error}>{error}</p>
      <Button size="sm" variant="secondary" onClick={() => void load()}>
        {a("retry")}
      </Button>
    </div>
  ) : data ? null : (
    <p className={s.note}>{a("loading")}</p>
  );
  return { data, load, state };
}
