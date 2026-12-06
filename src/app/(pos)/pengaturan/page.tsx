import React from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { getStoreSettings } from "@/lib/queries";
import { SettingsForm } from "@/components/pengaturan/SettingsForm";

export const dynamic = "force-dynamic";

export default async function PengaturanPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (session.role !== "OWNER") redirect("/kasir");

  const settings = await getStoreSettings();
  return <SettingsForm initialSettings={settings} />;
}
