import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { getDashboardSummary, getStoreSettings } from "@/lib/queries";
import {
  formatDateIndo,
  formatDateTimeShort,
  formatPaymentMethodLabel,
  formatPaymentStatusLabel,
  formatRupiah,
} from "@/lib/format";
import { Badge, getPaymentStatusTone } from "@/components/ui/Badge";
import { SalesBarChart } from "@/components/ui/SalesBarChart";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (session.role !== "OWNER") redirect("/kasir");

  const [summary, settings] = await Promise.all([
    getDashboardSummary(),
    getStoreSettings(),
  ]);
  const todayLabel = formatDateIndo(new Date());

  return (
    <div className="flex w-full flex-col gap-[24px] p-[20px] lg:p-[28px]">
      {/* Judul halaman */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-[4px]">
          <h1 className="text-[26px] font-bold leading-tight text-[#1c2738]">
            {settings.dashboardTitle}
          </h1>
          <p className="text-[13px] text-[#768192]">
            {settings.dashboardDescription.replaceAll("{nama}", session.name)}
          </p>
        </div>

        <Link
          href="/kasir"
          style={{ backgroundColor: settings.primaryColor, borderColor: settings.primaryColor }}
          className="inline-flex h-[44px] items-center gap-[8px] rounded-[8px] border border-[var(--app-primary)] bg-[var(--app-primary)] px-[16px] text-[13px] font-semibold text-white transition hover:bg-[var(--app-primary-hover)]"
        >
          <img
            src="/assets/icons/store-white.svg"
            alt=""
            className="h-[18px] w-[18px]"
          />
          <span>Buka kasir</span>
        </Link>
      </div>

      {/* Ringkasan hari ini (3 KPI cards) */}
      <div className="grid grid-cols-1 gap-[20px] md:grid-cols-3">
        <div className="flex flex-col gap-[12px] rounded-[14px] border border-[#e7ebf1] bg-white p-[20px]">
          <div className="flex items-center justify-between">
            <p className="text-[13px] text-[#536174]">Penjualan hari ini</p>
            <div className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-[#edf3ff]">
              <img
                src="/assets/icons/wallet-blue.svg"
                alt=""
                className="h-[18px] w-[18px]"
              />
            </div>
          </div>
          <p className="text-[28px] font-bold leading-tight text-[#1c2738]">
            {formatRupiah(summary.todaySales)}
          </p>
          <p className="text-[12px] text-[#768192]">
            Total pembayaran dari transaksi selesai
          </p>
        </div>

        <div className="flex flex-col gap-[12px] rounded-[14px] border border-[#e7ebf1] bg-white p-[20px]">
          <div className="flex items-center justify-between">
            <p className="text-[13px] text-[#536174]">Transaksi hari ini</p>
            <div className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-[#edf3ff]">
              <img
                src="/assets/icons/receipt-text.svg"
                alt=""
                className="h-[18px] w-[18px]"
              />
            </div>
          </div>
          <p className="text-[28px] font-bold leading-tight text-[#1c2738]">
            {summary.todayTransactionsCount} transaksi
          </p>
          <p className="text-[12px] text-[#768192]">
            Semua transaksi sudah dibayar
          </p>
        </div>

        <div className="flex flex-col gap-[12px] rounded-[14px] border border-[#e7ebf1] bg-white p-[20px]">
          <div className="flex items-center justify-between">
            <p className="text-[13px] text-[#536174]">Produk terjual</p>
            <div className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-[#edf3ff]">
              <img
                src="/assets/icons/package-blue.svg"
                alt=""
                className="h-[18px] w-[18px]"
              />
            </div>
          </div>
          <p className="text-[28px] font-bold leading-tight text-[#1c2738]">
            {summary.todayItemsSold} item
          </p>
          <p className="text-[12px] text-[#768192]">
            Dari {summary.totalCatalogProducts} produk dalam katalog
          </p>
        </div>
      </div>

      {/* Penjualan hari ini & Produk terlaris */}
      <div className="grid grid-cols-1 gap-[24px] xl:grid-cols-[1fr_404px]">
        <div className="flex flex-col gap-[20px] rounded-[14px] border border-[#e7ebf1] bg-white p-[24px]">
          <div className="flex items-center justify-between">
            <h2 className="text-[18px] font-semibold text-[#1c2738]">
              Penjualan hari ini
            </h2>
            <p className="text-[12px] text-[#768192]">{todayLabel}</p>
          </div>

          <SalesBarChart points={summary.hourlySales} />

          <p className="text-[12px] text-[#768192]">
            Penjualan tertinggi: {summary.peakHourLabel} ·{" "}
            {formatRupiah(summary.peakHourAmount)}
          </p>
        </div>

        <div className="flex flex-col gap-[20px] rounded-[14px] border border-[#e7ebf1] bg-white p-[24px]">
          <div className="flex items-start justify-between">
            <h2 className="text-[18px] font-semibold text-[#1c2738]">
              Produk terlaris
            </h2>
            <p className="text-[12px] text-[#768192]">Hari ini</p>
          </div>

          <div className="flex flex-1 flex-col gap-[16px]">
            {summary.topProducts.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-[#768192]">
                Belum ada penjualan hari ini.
              </p>
            ) : (
              summary.topProducts.map((prod) => (
                <div
                  key={prod.productId}
                  className="flex items-center gap-[12px]"
                >
                  <img
                    src={prod.imageUrl}
                    alt={prod.name}
                    className="h-[48px] w-[48px] shrink-0 rounded-[8px] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-[#1c2738]">
                      {prod.name}
                    </p>
                    <p className="text-[12px] text-[#768192]">
                      {prod.category} · {formatRupiah(prod.price)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[14px] font-semibold text-[#1c2738]">
                      {prod.quantitySold}
                    </p>
                    <p className="text-[11px] text-[#768192]">terjual</p>
                  </div>
                </div>
              ))
            )}
          </div>

          <Link
            href="/laporan"
            className="text-[12px] font-medium text-[var(--app-primary)] hover:underline"
          >
            Lihat laporan →
          </Link>
        </div>
      </div>

      {/* Transaksi terakhir */}
      <div className="overflow-hidden rounded-[14px] border border-[#e7ebf1] bg-white">
        <div className="flex items-center justify-between px-[24px] pt-[22px] pb-[18px]">
          <div className="flex flex-col gap-[4px]">
            <h2 className="text-[18px] font-semibold text-[#1c2738]">
              Transaksi terakhir
            </h2>
            <p className="text-[12px] text-[#768192]">
              5 transaksi terbaru hari ini
            </p>
          </div>
          <Link
            href="/riwayat"
            className="text-[13px] font-medium text-[var(--app-primary)] hover:underline"
          >
            Lihat riwayat →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="h-[42px] bg-[#f6f8fb] text-[12px] font-medium text-[#768192]">
                <th className="px-[20px] font-medium">Nomor transaksi</th>
                <th className="px-[20px] font-medium">Tanggal & waktu</th>
                <th className="px-[20px] font-medium">Total</th>
                <th className="px-[20px] font-medium">Pembayaran</th>
                <th className="px-[20px] font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {summary.recentTransactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-[20px] py-8 text-center text-[13px] text-[#768192]"
                  >
                    Belum ada transaksi hari ini.
                  </td>
                </tr>
              ) : (
                summary.recentTransactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="h-[58px] border-b border-[#e7ebf1] last:border-b-0"
                  >
                    <td className="px-[20px] text-[13px] font-semibold text-[#1c2738]">
                      {tx.invoiceNumber}
                    </td>
                    <td className="px-[20px] text-[12px] text-[#536174]">
                      {formatDateTimeShort(tx.createdAt)}
                    </td>
                    <td className="px-[20px] text-[13px] font-semibold text-[#1c2738]">
                      {formatRupiah(tx.total)}
                    </td>
                    <td className="px-[20px] text-[13px] text-[#536174]">
                      {formatPaymentMethodLabel(tx.paymentMethod)}
                    </td>
                    <td className="px-[20px]">
                      <Badge tone={getPaymentStatusTone(tx.paymentStatus)}>
                        {formatPaymentStatusLabel(tx.paymentStatus)}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
