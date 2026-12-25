"use client";

import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { CookingMode } from "@/components/cooking/CookingMode";
import { cookingExtras, useWakeLock } from "@/components/cooking/extras";
import { Guard, Loading } from "@/components/Guard";

/**
 * Cooking mode: `/pisir/<YYYY-MM-DD>` for an evening's menu, `/pisir/<recipe id>`
 * for a single recipe. Full screen, outside the app shell (no tab bar);
 * the screen stays on while it is open.
 */
export default function PisirPage() {
  useWakeLock();
  return (
    <Guard need="household">
      <Suspense fallback={<Loading />}>
        <Cooking />
      </Suspense>
    </Guard>
  );
}

function Cooking() {
  const { id } = useParams<{ id: string }>();
  const people = Number(useSearchParams().get("kisi"));
  return <CookingMode id={id} eaters={Number.isInteger(people) && people > 0 ? people : undefined} extras={cookingExtras} />;
}
