import React from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { getReportSummary, getStoreSettings } from "@/lib/queries";
import { ReportsView } from "@/components/laporan/ReportsView";

export const dynamic = "force-dynamic";

export default async function LaporanPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (session.role !== "OWNER") redirect("/kasir");

  const [initialReport, settings] = await Promise.all([
    getReportSummary("today"),
    getStoreSettings(),
  ]);

  return (
    <ReportsView initialReport={initialReport} taxRate={settings.taxRate} />
  );
}
