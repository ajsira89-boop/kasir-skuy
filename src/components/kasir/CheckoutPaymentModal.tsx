"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Badge, getPaymentStatusTone } from "@/components/ui/Badge";
import {
  formatPaymentMethodLabel,
  formatPaymentStatusLabel,
  formatRupiah,
} from "@/lib/format";
import type {
  CartItem,
  OrderType,
  PaymentMethodType,
  TransactionDTO,
} from "@/types/pos";

interface CheckoutPaymentModalProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  customerName: string;
  orderType: OrderType;
  note: string;
  discount: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  onCompleted: (tx: TransactionDTO) => void;
}

type VaBank = "bca" | "bni" | "bri" | "mandiri" | "permata";
type EwalletType = "gopay" | "shopeepay";

/**
 * Deterministic visual QR matrix derived from a string payload so QRIS displays cleanly offline.
 */
function PseudoQrSvg({ payload }: { payload: string }) {
  const cells = useMemo(() => {
    const size = 21;
    const grid: boolean[] = [];
    let hash = 2166136261;
    for (let i = 0; i < payload.length; i++) {
      hash ^= payload.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    const isFinder = (r: number, c: number) => {
      const topLeft = r < 7 && c < 7;
      const topRight = r < 7 && c >= size - 7;
      const bottomLeft = r >= size - 7 && c < 7;
      return topLeft || topRight || bottomLeft;
    };

    const finderPixel = (r: number, c: number, br: number, bc: number) => {
      const lr = r - br;
      const lc = c - bc;
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
      return false;
    };

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (r < 7 && c < 7) {
          grid.push(finderPixel(r, c, 0, 0));
        } else if (r < 7 && c >= size - 7) {
          grid.push(finderPixel(r, c, 0, size - 7));
        } else if (r >= size - 7 && c < 7) {
          grid.push(finderPixel(r, c, size - 7, 0));
        } else if (isFinder(r, c)) {
          grid.push(false);
        } else {
          hash ^= (r * 31 + c * 17) & 0xff;
          hash = Math.imul(hash, 16777619);
          grid.push((hash >>> 0) % 2 === 0);
        }
      }
    }
    return { size, grid };
  }, [payload]);

  return (
    <svg
      viewBox={`0 0 ${cells.size} ${cells.size}`}
      className="h-[180px] w-[180px] rounded-[10px] border border-[#e7ebf1] bg-white p-3"
      aria-label="QRIS Payment Code"
    >
      {cells.grid.map((filled, idx) => {
        if (!filled) return null;
        const x = idx % cells.size;
        const y = Math.floor(idx / cells.size);
        return <rect key={idx} x={x} y={y} width={1} height={1} fill="#1c2738" />;
      })}
    </svg>
  );
}

const PAYMENT_OPTIONS: {
  id: PaymentMethodType;
  label: string;
  desc: string;
}[] = [
  {
    id: "QRIS",
    label: "QRIS (Midtrans)",
    desc: "Scan QRIS GoPay, OVO, DANA, ShopeePay, m-Banking",
  },
  {
    id: "MIDTRANS_SNAP",
    label: "Midtrans Snap",
    desc: "Halaman pembayaran lengkap (Kartu, VA, E-Wallet)",
  },
  {
    id: "VIRTUAL_ACCOUNT",
    label: "Virtual Account",
    desc: "Transfer bank otomatis BCA, BNI, BRI, Mandiri",
  },
  {
    id: "EWALLET",
    label: "E-Wallet",
    desc: "GoPay atau ShopeePay langsung via Midtrans",
  },
  {
    id: "TUNAI",
    label: "Tunai",
    desc: "Pembayaran uang tunai di meja kasir",
  },
];

export function CheckoutPaymentModal({
  open,
  onClose,
  items,
  customerName,
  orderType,
  note,
  discount,
  total,
  onCompleted,
}: CheckoutPaymentModalProps) {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodType>("QRIS");
  const [vaBank, setVaBank] = useState<VaBank>("bca");
  const [ewalletType, setEwalletType] = useState<EwalletType>("gopay");
  const [cashReceived, setCashReceived] = useState<number>(total);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingTx, setPendingTx] = useState<TransactionDTO | null>(null);
  const [gatewayMode, setGatewayMode] = useState<string | null>(null);
  const [copiedVa, setCopiedVa] = useState(false);

  useEffect(() => {
    if (open) {
      setCashReceived(total);
      setError(null);
      setPendingTx(null);
      setGatewayMode(null);
      setCopiedVa(false);
    }
  }, [open, total]);

  // Poll Midtrans status automatically while pending
  useEffect(() => {
    if (!open || !pendingTx || pendingTx.paymentStatus !== "PENDING") return;
    if (!pendingTx.midtransOrderId) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/payments/midtrans/status?orderId=${encodeURIComponent(
            pendingTx.midtransOrderId!
          )}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { transaction?: TransactionDTO };
        if (data.transaction) {
          setPendingTx(data.transaction);
          if (data.transaction.paymentStatus === "SETTLEMENT") {
            onCompleted(data.transaction);
          }
        }
      } catch {
        // silent retry on polling
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [open, pendingTx, onCompleted]);

  const cashSuggestions = useMemo(() => {
    const rounded50 = Math.ceil(total / 50000) * 50000;
    const rounded100 = Math.ceil(total / 100000) * 100000;
    return Array.from(new Set([total, rounded50, rounded100, 200000])).filter(
      (v) => v >= total
    );
  }, [total]);

  async function handleCreatePayment() {
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          orderType,
          note: note || null,
          discount,
          paymentMethod: selectedMethod,
          vaBank: selectedMethod === "VIRTUAL_ACCOUNT" ? vaBank : undefined,
          ewalletType: selectedMethod === "EWALLET" ? ewalletType : undefined,
          cashReceived: selectedMethod === "TUNAI" ? cashReceived : undefined,
          items: items.map((i) => ({
            productId: i.productId,
            variant: i.variant,
            quantity: i.quantity,
          })),
        }),
      });

      const data = (await res.json()) as {
        transaction?: TransactionDTO;
        gatewayMode?: string;
        error?: string;
      };

      if (!res.ok || !data.transaction) {
        setError(data.error || "Gagal memproses pembayaran");
        return;
      }

      if (data.transaction.paymentStatus === "SETTLEMENT") {
        onCompleted(data.transaction);
        return;
      }

      setPendingTx(data.transaction);
      setGatewayMode(data.gatewayMode ?? "LOCAL_SIMULATOR");
    } catch {
      setError("Koneksi gagal saat menghubungi server pembayaran");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTransactionAction(
    action: "simulate_settlement" | "sync_midtrans" | "cancel"
  ) {
    if (!pendingTx) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/transactions/${pendingTx.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as {
        transaction?: TransactionDTO;
        error?: string;
      };
      if (!res.ok || !data.transaction) {
        setError(data.error || "Gagal memperbarui status");
        return;
      }
      setPendingTx(data.transaction);
      if (data.transaction.paymentStatus === "SETTLEMENT") {
        onCompleted(data.transaction);
      } else if (action === "cancel") {
        onClose();
      }
    } catch {
      setError("Gagal menghubungi server");
    } finally {
      setSubmitting(false);
    }
  }

  const changeAmount = Math.max(0, cashReceived - total);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={pendingTx ? "Menunggu Pembayaran Midtrans" : "Pilih Metode Pembayaran"}
      subtitle={
        pendingTx
          ? `${pendingTx.invoiceNumber} · Order ID: ${pendingTx.midtransOrderId}`
          : `Total tagihan: ${formatRupiah(total)}`
      }
      maxWidthClass="max-w-[540px]"
    >
      {!pendingTx ? (
        <div className="space-y-5">
          {/* Payment Methods */}
          <div className="space-y-2.5">
            {PAYMENT_OPTIONS.map((opt) => {
              const active = selectedMethod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedMethod(opt.id)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-[12px] border p-[14px] text-left transition ${
                    active
                      ? "border-[var(--app-primary)] bg-[#edf3ff]"
                      : "border-[#e7ebf1] bg-white hover:bg-[#f6f8fb]"
                  }`}
                >
                  <div>
                    <p
                      className={`text-[14px] font-semibold ${
                        active ? "text-[var(--app-primary)]" : "text-[#1c2738]"
                      }`}
                    >
                      {opt.label}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#768192]">
                      {opt.desc}
                    </p>
                  </div>
                  <div
                    className={`flex h-[20px] w-[20px] items-center justify-center rounded-full border ${
                      active
                        ? "border-[var(--app-primary)] bg-[var(--app-primary)]"
                        : "border-[#cbd5e1] bg-white"
                    }`}
                  >
                    {active && <span className="h-2 w-2 rounded-full bg-white" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Sub-options for VA */}
          {selectedMethod === "VIRTUAL_ACCOUNT" && (
            <div className="rounded-[12px] border border-[#e7ebf1] bg-[#f6f8fb] p-4">
              <p className="mb-2.5 text-[12px] font-semibold text-[#1c2738]">
                Pilih Bank Virtual Account
              </p>
              <div className="grid grid-cols-5 gap-2">
                {(["bca", "bni", "bri", "mandiri", "permata"] as VaBank[]).map(
                  (bank) => (
                    <button
                      key={bank}
                      type="button"
                      onClick={() => setVaBank(bank)}
                      className={`cursor-pointer rounded-[8px] border py-2 text-[12px] font-semibold uppercase transition ${
                        vaBank === bank
                          ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-white"
                          : "border-[#e7ebf1] bg-white text-[#536174]"
                      }`}
                    >
                      {bank}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {/* Sub-options for E-Wallet */}
          {selectedMethod === "EWALLET" && (
            <div className="rounded-[12px] border border-[#e7ebf1] bg-[#f6f8fb] p-4">
              <p className="mb-2.5 text-[12px] font-semibold text-[#1c2738]">
                Pilih E-Wallet
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { id: "gopay", label: "GoPay" },
                    { id: "shopeepay", label: "ShopeePay" },
                  ] as { id: EwalletType; label: string }[]
                ).map((ew) => (
                  <button
                    key={ew.id}
                    type="button"
                    onClick={() => setEwalletType(ew.id)}
                    className={`cursor-pointer rounded-[8px] border py-2.5 text-[13px] font-semibold transition ${
                      ewalletType === ew.id
                        ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-white"
                        : "border-[#e7ebf1] bg-white text-[#536174]"
                    }`}
                  >
                    {ew.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Cash input */}
          {selectedMethod === "TUNAI" && (
            <div className="space-y-3 rounded-[12px] border border-[#e7ebf1] bg-[#f6f8fb] p-4">
              <label className="block text-[12px] font-semibold text-[#1c2738]">
                Uang Tunai Diterima
              </label>
              <input
                type="number"
                min={0}
                value={cashReceived}
                onChange={(e) =>
                  setCashReceived(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full rounded-[8px] border border-[#e7ebf1] bg-white px-3.5 py-2.5 text-[15px] font-semibold text-[#1c2738] focus:border-[var(--app-primary)] focus:outline-none"
              />
              <div className="flex flex-wrap gap-2">
                {cashSuggestions.map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setCashReceived(amount)}
                    className="cursor-pointer rounded-[7px] border border-[#e7ebf1] bg-white px-3 py-1.5 text-[12px] font-medium text-[#536174] hover:border-[var(--app-primary)] hover:text-[var(--app-primary)]"
                  >
                    {amount === total ? "Uang Pas" : formatRupiah(amount)}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-[#e7ebf1] pt-2.5 text-[13px]">
                <span className="text-[#536174]">Kembalian</span>
                <span className="font-bold text-[#238362]">
                  {cashReceived >= total
                    ? formatRupiah(changeAmount)
                    : "Uang kurang"}
                </span>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-[10px] border border-[#fecaca] bg-[#fef2f2] p-3 text-[13px] text-[#dc2626]">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 cursor-pointer rounded-[10px] border border-[#e7ebf1] bg-white py-3 text-[13px] font-semibold text-[#536174] hover:bg-[#f6f8fb]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={
                submitting ||
                (selectedMethod === "TUNAI" && cashReceived < total)
              }
              onClick={handleCreatePayment}
              className="flex-[1.5] cursor-pointer rounded-[10px] bg-[var(--app-primary)] py-3 text-[13px] font-semibold text-white transition hover:bg-[var(--app-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? "Memproses..."
                : selectedMethod === "TUNAI"
                ? `Selesaikan Tunai · ${formatRupiah(total)}`
                : `Buat Tagihan Midtrans · ${formatRupiah(total)}`}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Status summary */}
          <div className="flex items-center justify-between rounded-[12px] border border-[#e7ebf1] bg-[#f6f8fb] p-4">
            <div>
              <p className="text-[12px] text-[#768192]">
                {formatPaymentMethodLabel(pendingTx.paymentMethod)}
                {pendingTx.vaBank ? ` (${pendingTx.vaBank})` : ""}
              </p>
              <p className="text-[20px] font-bold text-[#1c2738]">
                {formatRupiah(pendingTx.total)}
              </p>
            </div>
            <Badge tone={getPaymentStatusTone(pendingTx.paymentStatus)}>
              {formatPaymentStatusLabel(pendingTx.paymentStatus)}
            </Badge>
          </div>

          {/* QRIS Display */}
          {(pendingTx.paymentMethod === "QRIS" ||
            pendingTx.paymentMethod === "EWALLET") && (
            <div className="flex flex-col items-center gap-3 rounded-[14px] border border-[#e7ebf1] bg-white p-5">
              {pendingTx.qrisUrl ? (
                <img
                  src={pendingTx.qrisUrl}
                  alt="QRIS Midtrans"
                  className="h-[190px] w-[190px] rounded-[10px] border border-[#e7ebf1] object-contain p-2"
                />
              ) : (
                <PseudoQrSvg
                  payload={pendingTx.qrisString || pendingTx.midtransOrderId || pendingTx.id}
                />
              )}
              <p className="text-center text-[12px] text-[#536174]">
                Minta pelanggan memindai kode QRIS di atas melalui aplikasi
                e-wallet atau mobile banking.
              </p>
              {pendingTx.snapRedirectUrl && (
                <a
                  href={pendingTx.snapRedirectUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[12px] font-semibold text-[var(--app-primary)] hover:underline"
                >
                  Buka tautan pembayaran →
                </a>
              )}
            </div>
          )}

          {/* Virtual Account Display */}
          {pendingTx.paymentMethod === "VIRTUAL_ACCOUNT" && (
            <div className="rounded-[14px] border border-[#e7ebf1] bg-white p-5">
              <p className="text-[12px] text-[#768192]">
                Nomor Virtual Account ({pendingTx.vaBank || "BCA"})
              </p>
              <div className="mt-2 flex items-center justify-between gap-3 rounded-[10px] bg-[#f6f8fb] px-4 py-3">
                <span className="font-mono text-[18px] font-bold tracking-wider text-[#1c2738]">
                  {pendingTx.vaNumber || "-"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (pendingTx.vaNumber) {
                      navigator.clipboard?.writeText(pendingTx.vaNumber);
                      setCopiedVa(true);
                      setTimeout(() => setCopiedVa(false), 2000);
                    }
                  }}
                  className="cursor-pointer rounded-[8px] border border-[#e7ebf1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[var(--app-primary)]"
                >
                  {copiedVa ? "Tersalin" : "Salin"}
                </button>
              </div>
            </div>
          )}

          {/* Snap Display */}
          {pendingTx.paymentMethod === "MIDTRANS_SNAP" && (
            <div className="space-y-3 rounded-[14px] border border-[#e7ebf1] bg-white p-5">
              <p className="text-[13px] font-semibold text-[#1c2738]">
                Snap Checkout Siap
              </p>
              <p className="text-[12px] text-[#768192]">
                Snap Token:{" "}
                <code className="rounded bg-[#f6f8fb] px-1.5 py-0.5 text-[#1c2738]">
                  {pendingTx.snapToken}
                </code>
              </p>
              {pendingTx.snapRedirectUrl && (
                <a
                  href={pendingTx.snapRedirectUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full items-center justify-center rounded-[10px] border border-[#bed2ff] bg-[#edf3ff] py-2.5 text-[13px] font-semibold text-[var(--app-primary)] hover:bg-[#e0ebff]"
                >
                  Buka Halaman Midtrans Snap ↗
                </a>
              )}
            </div>
          )}

          {gatewayMode === "LOCAL_SIMULATOR" && (
            <div className="rounded-[10px] border border-[#bed2ff] bg-[#edf3ff] p-3 text-[12px] text-[#1c2738]">
              <span className="font-semibold text-[var(--app-primary)]">
                Mode Sandbox Simulator:
              </span>{" "}
              Kunci Midtrans belum dikonfigurasi, sehingga Anda dapat
              menguji settlement melalui tombol simulasi di bawah.
            </div>
          )}

          {error && (
            <div className="rounded-[10px] border border-[#fecaca] bg-[#fef2f2] p-3 text-[13px] text-[#dc2626]">
              {error}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleTransactionAction("cancel")}
              className="cursor-pointer rounded-[10px] border border-[#e7ebf1] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#536174] hover:bg-[#f6f8fb]"
            >
              Batalkan
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleTransactionAction("sync_midtrans")}
              className="cursor-pointer rounded-[10px] border border-[#e7ebf1] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#1c2738] hover:bg-[#f6f8fb]"
            >
              Cek Status
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleTransactionAction("simulate_settlement")}
              className="flex-1 cursor-pointer rounded-[10px] bg-[var(--app-primary)] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[var(--app-primary-hover)]"
            >
              {submitting ? "Memproses..." : "Simulasikan Bayar Lunas"}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
