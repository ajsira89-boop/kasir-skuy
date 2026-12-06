import React from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { getStoreSettings } from "@/lib/queries";
import { TransactionHistory } from "@/components/riwayat/TransactionHistory";

export const dynamic = "force-dynamic";

export default async function RiwayatPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (session.role !== "OWNER") redirect("/kasir");

  const settings = await getStoreSettings();
  return <TransactionHistory settings={settings} />;
}
