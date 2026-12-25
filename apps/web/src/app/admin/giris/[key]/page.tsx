import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { dbEnv } from "@/server/admin/db";
import { sameKey } from "@/server/admin/handler";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function AdminLoginPage({ params }: PageProps<"/admin/giris/[key]">) {
  const { key } = await params;
  const env = dbEnv();
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || !sameKey(key, env.ADMIN_LOGIN_KEY)) notFound();
  return <AdminLogin loginKey={key} />;
}
