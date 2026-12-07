import React from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { getStoreSettings } from "@/lib/queries";
import { SettingsForm } from "@/components/pengaturan/SettingsForm";
import { AccountManagement } from "@/components/pengaturan/AccountManagement";
import { AccountProfile } from "@/components/pengaturan/AccountProfile";

export const dynamic = "force-dynamic";

export default async function PengaturanPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (session.role === "KASIR") {
    return <AccountProfile user={session} />;
  }

  const settings = await getStoreSettings();
  return (
    <>
      <SettingsForm initialSettings={settings} />
      <AccountManagement />
    </>
  );
}
