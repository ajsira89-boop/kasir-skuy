"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, getPaymentStatusTone } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { ReceiptModal } from "@/components/kasir/ReceiptModal";
import {
  formatDateIndo,
  formatDateTimeShort,
  formatPaymentMethodLabel,
  formatPaymentStatusLabel,
  formatRupiah,
} from "@/lib/format";
import type { StoreSettingsDTO, TransactionDTO } from "@/types/pos";

interface TransactionHistoryProps {
  settings: StoreSettingsDTO;
}

interface HistoryApiResponse {
  transactions: TransactionDTO[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
  summary: {
    settledCount: number;
    totalSales: number;
    methodsLabel: string;
  };
}

export function TransactionHistory({ settings }: TransactionHistoryProps) {
  const [data, setData] = useState<HistoryApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [scope, setScope] = useState<"today" | "all">("today");
  const [page, setPage] = useState(1);

  const [selectedTx, setSelectedTx] = useState<TransactionDTO | null>(null);
  const [receiptTx, setReceiptTx] = useState<TransactionDTO | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q: search,
        paymentMethod,
        status: statusFilter,
        scope,
        page: String(page),
        pageSize: "10",
      });
      const res = await fetch(`/api/transactions?${params.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as HistoryApiResponse;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [search, paymentMethod, statusFilter, scope, page]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  async function handleTxAction(
    txId: string,
    action: "simulate_settlement" | "sync_midtrans" | "cancel"
  ) {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/transactions/${txId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        const json = (await res.json()) as { transaction: TransactionDTO };
        setSelectedTx(json.transaction);
        await fetchTransactions();
      }
    } finally {
      setActionLoading(false);
    }
  }

  const totalCount = data?.pagination.totalCount ?? 0;
  const totalPages = data?.pagination.totalPages ?? 1;
  const startIndex = totalCount === 0 ? 0 : (page - 1) * 10 + 1;
  const endIndex = Math.min(totalCount, page * 10);

  return (
    <div className="flex w-full flex-col gap-[24px] p-[20px] lg:p-[28px]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-[4px]">
          <h1 className="text-[26px] font-bold leading-tight text-[#1c2738]">
            Riwayat
          </h1>
          <p className="text-[13px] text-[#768192]">
            Lihat kembali transaksi dan pembayaran tokomu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setScope((prev) => (prev === "today" ? "all" : "today"));
            setPage(1);
          }}
          className="inline-flex h-[44px] cursor-pointer items-center gap-[8px] rounded-[8px] border border-[#e7ebf1] bg-white px-[16px] text-[13px] font-semibold text-[#536174] transition hover:bg-[#f6f8fb]"
        >
          <img
            src="/assets/icons/calendar-days.svg"
            alt=""
            className="h-[18px] w-[18px]"
          />
          <span>
            {scope === "today"
              ? `Hari ini · ${formatDateIndo(new Date())}`
              : "Semua tanggal"}
          </span>
        </button>
      </div>

      {/* Ringkasan transaksi */}
      <div className="flex flex-wrap items-center gap-[24px] rounded-[14px] border border-[#e7ebf1] bg-white p-[20px] lg:gap-[32px]">
        <div className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[12px] bg-[#edf3ff]">
          <img
            src="/assets/icons/history-active.svg"
            alt=""
            className="h-[20px] w-[20px]"
          />
        </div>
        <div className="min-w-[160px] flex-1">
          <p className="text-[12px] text-[#768192]">Transaksi selesai hari ini</p>
          <p className="mt-1 text-[22px] font-bold text-[#1c2738]">
            {data?.summary.settledCount ?? 0} transaksi
          </p>
        </div>
        <div className="min-w-[160px] flex-1">
          <p className="text-[12px] text-[#768192]">Total pembayaran</p>
          <p className="mt-1 text-[22px] font-bold text-[#1c2738]">
            {formatRupiah(data?.summary.totalSales ?? 0)}
          </p>
        </div>
        <div className="min-w-[160px] flex-1">
          <p className="text-[12px] text-[#768192]">Metode pembayaran</p>
          <p className="mt-1 text-[14px] font-medium text-[#1c2738]">
            {data?.summary.methodsLabel ?? "QRIS & Tunai"}
          </p>
        </div>
      </div>

      {/* Filter transaksi */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex h-[44px] w-full items-center gap-[10px] rounded-[12px] border border-[#e7ebf1] bg-white px-[14px] focus-within:border-[var(--app-primary)] sm:w-[360px]">
          <img
            src="/assets/icons/search.svg"
            alt=""
            className="h-[19px] w-[19px] shrink-0"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nomor transaksi..."
            className="w-full bg-transparent text-[13px] text-[#1c2738] placeholder:text-[#768192] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-[12px]">
          <select
            value={paymentMethod}
            onChange={(e) => {
              setPaymentMethod(e.target.value);
              setPage(1);
            }}
            className="h-[44px] cursor-pointer rounded-[8px] border border-[#e7ebf1] bg-white px-[14px] text-[13px] font-semibold text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
          >
            <option value="ALL">Semua pembayaran</option>
            <option value="QRIS">QRIS</option>
            <option value="TUNAI">Tunai</option>
            <option value="MIDTRANS_SNAP">Midtrans Snap</option>
            <option value="VIRTUAL_ACCOUNT">Virtual Account</option>
            <option value="EWALLET">E-Wallet</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-[44px] cursor-pointer rounded-[8px] border border-[#e7ebf1] bg-white px-[14px] text-[13px] font-semibold text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
          >
            <option value="ALL">Semua status</option>
            <option value="SETTLEMENT">Selesai</option>
            <option value="PENDING">Menunggu</option>
            <option value="EXPIRED">Kedaluwarsa</option>
            <option value="CANCELLED">Dibatalkan</option>
            <option value="FAILED">Gagal</option>
          </select>
        </div>
      </div>

      {/* Daftar transaksi */}
      <div className="overflow-hidden rounded-[14px] border border-[#e7ebf1] bg-white">
        <div className="flex items-center justify-between px-[24px] py-[20px]">
          <h2 className="text-[18px] font-semibold text-[#1c2738]">
            Daftar transaksi
          </h2>
          <p className="text-[12px] text-[#768192]">Terbaru lebih dulu</p>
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
              {loading && !data ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-[20px] py-10 text-center text-[13px] text-[#768192]"
                  >
                    Memuat transaksi...
                  </td>
                </tr>
              ) : !data || data.transactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-[20px] py-10 text-center text-[13px] text-[#768192]"
                  >
                    Belum ada transaksi pada filter ini.
                  </td>
                </tr>
              ) : (
                data.transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => setSelectedTx(tx)}
                    className="h-[58px] cursor-pointer border-b border-[#e7ebf1] transition last:border-b-0 hover:bg-[#f6f8fb]"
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

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#e7ebf1] px-[24px] py-[16px]">
          <p className="text-[12px] text-[#768192]">
            Menampilkan {startIndex}–{endIndex} dari {totalCount} transaksi
          </p>

          <div className="flex items-center gap-[6px]">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex h-[32px] w-[32px] cursor-pointer items-center justify-center rounded-[6px] border border-[#e7ebf1] bg-white text-[12px] text-[#536174] disabled:cursor-not-allowed disabled:opacity-40"
            >
              ‹
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
              <button
                key={pNum}
                type="button"
                onClick={() => setPage(pNum)}
                className={`flex h-[32px] w-[32px] cursor-pointer items-center justify-center rounded-[6px] border text-[12px] ${
                  page === pNum
                    ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-white"
                    : "border-[#e7ebf1] bg-white text-[#536174] hover:bg-[#f6f8fb]"
                }`}
              >
                {pNum}
              </button>
            ))}
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="flex h-[32px] w-[32px] cursor-pointer items-center justify-center rounded-[6px] border border-[#e7ebf1] bg-white text-[12px] text-[#536174] disabled:cursor-not-allowed disabled:opacity-40"
            >
              ›
            </button>
          </div>
        </div>
      </div>

      {/* Transaction Detail + Midtrans Logs Modal */}
      <Modal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title={`Detail ${selectedTx?.invoiceNumber || ""}`}
        subtitle={
          selectedTx
            ? `${formatDateTimeShort(selectedTx.createdAt)} · ${selectedTx.customerName}`
            : undefined
        }
        maxWidthClass="max-w-[560px]"
      >
        {selectedTx && (
          <div className="space-y-4 text-[13px]">
            <div className="flex items-center justify-between rounded-[12px] bg-[#f6f8fb] p-4">
              <div>
                <p className="text-[12px] text-[#768192]">
                  {formatPaymentMethodLabel(selectedTx.paymentMethod)}
                  {selectedTx.midtransOrderId
                    ? ` · ${selectedTx.midtransOrderId}`
                    : ""}
                </p>
                <p className="mt-0.5 text-[20px] font-bold text-[#1c2738]">
                  {formatRupiah(selectedTx.total)}
                </p>
              </div>
              <Badge tone={getPaymentStatusTone(selectedTx.paymentStatus)}>
                {formatPaymentStatusLabel(selectedTx.paymentStatus)}
              </Badge>
            </div>

            <div className="space-y-2 rounded-[12px] border border-[#e7ebf1] p-4">
              <p className="text-[12px] font-semibold text-[#1c2738]">
                Item Pesanan
              </p>
              {selectedTx.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between text-[12px]"
                >
                  <span className="text-[#536174]">
                    {item.quantity}× {item.productName} ({item.variant})
                  </span>
                  <span className="font-semibold text-[#1c2738]">
                    {formatRupiah(item.totalPrice)}
                  </span>
                </div>
              ))}
            </div>

            {selectedTx.paymentLogs && selectedTx.paymentLogs.length > 0 && (
              <div className="space-y-2 rounded-[12px] border border-[#e7ebf1] p-4">
                <p className="text-[12px] font-semibold text-[#1c2738]">
                  Log Payment Gateway ({selectedTx.paymentLogs.length})
                </p>
                <div className="max-h-[150px] space-y-2 overflow-y-auto">
                  {selectedTx.paymentLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-[8px] bg-[#f6f8fb] px-3 py-2 text-[11px]"
                    >
                      <div className="flex items-center justify-between font-semibold text-[#1c2738]">
                        <span>
                          {log.provider} · {log.event}
                        </span>
                        <span className="text-[#768192]">
                          {log.externalStatus}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 pt-2">
              {selectedTx.paymentStatus === "PENDING" && (
                <>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleTxAction(selectedTx.id, "sync_midtrans")}
                    className="cursor-pointer rounded-[8px] border border-[#e7ebf1] px-4 py-2.5 text-[13px] font-semibold text-[#1c2738]"
                  >
                    Cek Status Midtrans
                  </button>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() =>
                      handleTxAction(selectedTx.id, "simulate_settlement")
                    }
                    className="cursor-pointer rounded-[8px] bg-[var(--app-primary)] px-4 py-2.5 text-[13px] font-semibold text-white"
                  >
                    Simulasikan Lunas
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  const tx = selectedTx;
                  setSelectedTx(null);
                  setReceiptTx(tx);
                }}
                className="ml-auto cursor-pointer rounded-[8px] border border-[#bed2ff] bg-[#edf3ff] px-4 py-2.5 text-[13px] font-semibold text-[var(--app-primary)]"
              >
                Lihat & Cetak Struk
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ReceiptModal
        open={Boolean(receiptTx)}
        onClose={() => setReceiptTx(null)}
        transaction={receiptTx}
        settings={settings}
      />
    </div>
  );
}
