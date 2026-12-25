import type { Metadata } from "next";
import { AdminPanel } from "@/components/admin/AdminPanel";
import { requireOwner } from "@/server/admin/owner";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminPage() {
  await requireOwner();
  return <AdminPanel />;
}
