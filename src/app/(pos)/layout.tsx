import React from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { getStoreSettings } from "@/lib/queries";
import { AppShell } from "@/components/layout/AppShell";

export default async function ProtectedPosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  const settings = await getStoreSettings();

  return (
    <AppShell user={session} settings={settings}>
      {children}
    </AppShell>
  );
}
