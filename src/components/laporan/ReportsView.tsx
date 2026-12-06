"use client";

import React, { useState } from "react";
import { SalesBarChart } from "@/components/ui/SalesBarChart";
import { formatDateIndo, formatRupiah } from "@/lib/format";
import type { ReportSummary } from "@/types/pos";

interface ReportsViewProps {
  initialReport: ReportSummary;
  taxRate: number;
}

const PERIOD_TABS: { id: "today" | "7d" | "month"; label: string }[] = [
  { id: "today", label: "Hari ini" },
  { id: "7d", label: "7 hari terakhir" },
  { id: "month", label: "Bulan ini" },
];

export function ReportsView({ initialReport, taxRate }: ReportsViewProps) {
  const [report, setReport] = useState<ReportSummary>(initialReport);
  const [period, setPeriod] = useState<"today" | "7d" | "month">(
    initialReport.period
  );
  const [loading, setLoading] = useState(false);

  async function handleSelectPeriod(nextPeriod: "today" | "7d" | "month") {
    setPeriod(nextPeriod);
    setLoading(true);
    try {
      const res = await fetch(`/api/reports?period=${nextPeriod}`);
      if (res.ok) {
        const json = (await res.json()) as ReportSummary;
        setReport(json);
      }
    } finally {
      setLoading(false);
    }
  }

  const qrisMethod = report.paymentBreakdown.find((m) => m.method === "QRIS");
  const tunaiMethod = report.paymentBreakdown.find((m) => m.method === "TUNAI");
  const qrisPercent = qrisMethod?.percentage ?? 0;

  const dominantMethod =
    (qrisMethod?.count ?? 0) >= (tunaiMethod?.count ?? 0) ? "QRIS" : "Tunai";

  return (
    <div className="flex w-full flex-col gap-[24px] p-[20px] lg:p-[28px]">
      {/* Judul halaman */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-[4px]">
          <h1 className="text-[26px] font-bold leading-tight text-[#1c2738]">
            Laporan
          </h1>
          <p className="text-[13px] text-[#768192]">
            Ringkasan penjualan yang mudah dipahami.
          </p>
        </div>

        <div className="inline-flex h-[44px] items-center gap-[8px] rounded-[8px] border border-[#e7ebf1] bg-white px-[16px] text-[13px] font-semibold text-[#536174]">
          <img
            src="/assets/icons/calendar-days.svg"
            alt=""
            className="h-[18px] w-[18px]"
          />
          <span>{formatDateIndo(new Date())}</span>
        </div>
      </div>

      {/* Pilihan periode */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-[8px]">
          {PERIOD_TABS.map((tab) => {
            const active = period === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectPeriod(tab.id)}
                className={`cursor-pointer rounded-[8px] border px-[18px] py-[11px] text-[13px] font-medium transition ${
                  active
                    ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-white"
                    : "border-[#e7ebf1] bg-white text-[#536174] hover:bg-[#f6f8fb]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <p className="text-[12px] text-[#768192]">
          {loading ? "Memuat data..." : "Data dari transaksi selesai"}
        </p>
      </div>

      {/* 3 KPI cards */}
      <div className="grid grid-cols-1 gap-[20px] md:grid-cols-3">
        <div className="flex flex-col gap-[12px] rounded-[14px] border border-[#e7ebf1] bg-white p-[20px]">
          <div className="flex items-center justify-between">
            <p className="text-[13px] text-[#536174]">Total penjualan</p>
            <div className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-[#edf3ff]">
              <img
                src="/assets/icons/wallet-blue.svg"
                alt=""
                className="h-[18px] w-[18px]"
              />
            </div>
          </div>
          <p className="text-[28px] font-bold leading-tight text-[#1c2738]">
            {formatRupiah(report.totalSales)}
          </p>
          <p className="text-[12px] text-[#768192]">
            Termasuk pajak {taxRate}%
          </p>
        </div>

        <div className="flex flex-col gap-[12px] rounded-[14px] border border-[#e7ebf1] bg-white p-[20px]">
          <div className="flex items-center justify-between">
            <p className="text-[13px] text-[#536174]">Jumlah transaksi</p>
            <div className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-[#edf3ff]">
              <img
                src="/assets/icons/receipt-text.svg"
                alt=""
                className="h-[18px] w-[18px]"
              />
            </div>
          </div>
          <p className="text-[28px] font-bold leading-tight text-[#1c2738]">
            {report.totalTransactions} transaksi
          </p>
          <p className="text-[12px] text-[#768192]">
            {report.totalItemsSold} item terjual pada periode ini
          </p>
        </div>

        <div className="flex flex-col gap-[12px] rounded-[14px] border border-[#e7ebf1] bg-white p-[20px]">
          <div className="flex items-center justify-between">
            <p className="text-[13px] text-[#536174]">Rata-rata transaksi</p>
            <div className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-[#edf3ff]">
              <img
                src="/assets/icons/chart-active.svg"
                alt=""
                className="h-[18px] w-[18px]"
              />
            </div>
          </div>
          <p className="text-[28px] font-bold leading-tight text-[#1c2738]">
            {formatRupiah(report.averageTransaction)}
          </p>
          <p className="text-[12px] text-[#768192]">
            Total penjualan ÷ jumlah transaksi
          </p>
        </div>
      </div>

      {/* Grafik penjualan & Metode pembayaran */}
      <div className="grid grid-cols-1 gap-[24px] xl:grid-cols-[1fr_404px]">
        <div className="flex flex-col gap-[20px] rounded-[14px] border border-[#e7ebf1] bg-white p-[24px]">
          <div className="flex items-start justify-between">
            <h2 className="text-[18px] font-semibold text-[#1c2738]">
              {report.chartTitle}
            </h2>
            <p className="text-[12px] text-[#768192]">{report.chartSubtitle}</p>
          </div>

          <SalesBarChart points={report.chartPoints} />

          <p className="text-[12px] text-[#768192]">
            Penjualan tertinggi {period === "today" ? "pukul " : ""}
            {report.peakLabel}: {formatRupiah(report.peakAmount)}
          </p>
        </div>

        <div className="flex flex-col gap-[20px] rounded-[14px] border border-[#e7ebf1] bg-white p-[24px]">
          <h2 className="text-[18px] font-semibold text-[#1c2738]">
            Metode pembayaran
          </h2>
          <p className="text-[13px] text-[#768192]">
            Total {report.totalTransactions} transaksi selesai
          </p>

          {/* Proportion bar */}
          <div className="flex h-[14px] w-full overflow-hidden rounded-[7px] bg-[#afc8ff]">
            <div
              className="h-full bg-[var(--app-primary)] transition-all duration-300"
              style={{ width: `${qrisPercent}%` }}
            />
          </div>

          <div className="flex items-center gap-[12px] border-b border-[#e7ebf1] py-[12px]">
            <img
              src="/assets/icons/qr-code.svg"
              alt=""
              className="h-[20px] w-[20px]"
            />
            <div className="flex-1">
              <p className="text-[13px] font-medium text-[#1c2738]">
                QRIS & Digital
              </p>
              <p className="text-[12px] text-[#768192]">
                {qrisMethod?.count ?? 0} transaksi
              </p>
            </div>
            <p className="text-[14px] font-semibold text-[#1c2738]">
              {formatRupiah(qrisMethod?.amount ?? 0)}
            </p>
          </div>

          <div className="flex items-center gap-[12px] border-b border-[#e7ebf1] py-[12px]">
            <img
              src="/assets/icons/banknote.svg"
              alt=""
              className="h-[20px] w-[20px]"
            />
            <div className="flex-1">
              <p className="text-[13px] font-medium text-[#1c2738]">Tunai</p>
              <p className="text-[12px] text-[#768192]">
                {tunaiMethod?.count ?? 0} transaksi
              </p>
            </div>
            <p className="text-[14px] font-semibold text-[#1c2738]">
              {formatRupiah(tunaiMethod?.amount ?? 0)}
            </p>
          </div>

          <p className="text-[12px] text-[#768192]">
            {dominantMethod} paling sering digunakan pada periode ini.
          </p>
        </div>
      </div>

      {/* Produk terlaris */}
      <div className="flex flex-col gap-[20px] rounded-[14px] border border-[#e7ebf1] bg-white p-[24px]">
        <div className="flex items-start justify-between">
          <h2 className="text-[18px] font-semibold text-[#1c2738]">
            Produk terlaris
          </h2>
          <p className="text-[12px] text-[#768192]">
            {PERIOD_TABS.find((t) => t.id === period)?.label} · berdasarkan jumlah
            terjual
          </p>
        </div>

        <div className="grid grid-cols-1 gap-[24px] lg:grid-cols-2 lg:gap-[32px]">
          <div className="flex flex-col gap-[16px]">
            {report.topProducts.slice(0, 3).map((prod) => (
              <div key={prod.productId} className="flex items-center gap-[12px]">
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
            ))}
          </div>

          <div className="flex flex-col gap-[18px] border-t border-[#e7ebf1] pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-[24px]">
            {report.topProducts.slice(3, 5).map((prod) => (
              <div
                key={prod.productId}
                className="flex h-[44px] items-center justify-between text-[13px]"
              >
                <span className="text-[#536174]">{prod.name}</span>
                <span className="font-semibold text-[#1c2738]">
                  {prod.quantitySold} item
                </span>
              </div>
            ))}
            <div className="flex h-[44px] items-center justify-between text-[13px]">
              <span className="text-[#536174]">Produk lainnya</span>
              <span className="font-semibold text-[#1c2738]">
                {report.otherProductsSold} item
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Ringkasan footer */}
      <p className="text-[12px] text-[#768192]">
        Ringkasan pembayaran: subtotal {formatRupiah(report.subtotalSum)} ·
        diskon {formatRupiah(report.discountSum)} · pajak{" "}
        {formatRupiah(report.taxSum)}
      </p>
    </div>
  );
}
