"use client";

import React from "react";
import { Modal } from "@/components/ui/Modal";
import { Badge, getPaymentStatusTone } from "@/components/ui/Badge";
import {
  formatDateTimeShort,
  formatPaymentMethodLabel,
  formatPaymentStatusLabel,
  formatRupiah,
} from "@/lib/format";
import type { StoreSettingsDTO, TransactionDTO } from "@/types/pos";

interface ReceiptModalProps {
  open: boolean;
  onClose: () => void;
  transaction: TransactionDTO | null;
  settings: StoreSettingsDTO;
}

export function ReceiptModal({
  open,
  onClose,
  transaction,
  settings,
}: ReceiptModalProps) {
  if (!transaction) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Struk Transaksi"
      subtitle={`${transaction.invoiceNumber} · ${formatDateTimeShort(transaction.createdAt)}`}
      maxWidthClass="max-w-[440px]"
    >
      <div
        id="printable-receipt"
        className="rounded-[12px] border border-dashed border-[#dce3ee] bg-[#fbfcfe] p-[20px] text-[13px] text-[#1c2738]"
      >
        <div className="border-b border-dashed border-[#dce3ee] pb-[14px] text-center">
          <p className="text-[16px] font-bold text-[#1c2738]">
            {settings.storeName}
          </p>
          <p className="text-[12px] font-medium text-[#536174]">
            Cabang {settings.branchName}
          </p>
          <p className="mt-1 text-[11px] text-[#768192]">{settings.address}</p>
          <p className="text-[11px] text-[#768192]">Telp: {settings.phone}</p>
        </div>

        <div className="space-y-1 border-b border-dashed border-[#dce3ee] py-[12px] text-[12px]">
          <div className="flex justify-between">
            <span className="text-[#768192]">No. Transaksi</span>
            <span className="font-semibold">{transaction.invoiceNumber}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#768192]">Pelanggan</span>
            <span>{transaction.customerName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#768192]">Tipe Pesanan</span>
            <span>
              {transaction.orderType === "DINE_IN"
                ? "Beli di toko"
                : "Ambil nanti"}
            </span>
          </div>
          {transaction.cashierName && (
            <div className="flex justify-between">
              <span className="text-[#768192]">Kasir</span>
              <span>{transaction.cashierName}</span>
            </div>
          )}
          <div className="flex items-center justify-between pt-1">
            <span className="text-[#768192]">Status</span>
            <Badge tone={getPaymentStatusTone(transaction.paymentStatus)}>
              {formatPaymentStatusLabel(transaction.paymentStatus)}
            </Badge>
          </div>
        </div>

        <div className="space-y-2 border-b border-dashed border-[#dce3ee] py-[12px]">
          {transaction.items.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-[#1c2738]">{item.productName}</p>
                <p className="text-[11px] text-[#768192]">
                  {item.quantity} × {formatRupiah(item.unitPrice)} · {item.variant}
                </p>
              </div>
              <p className="font-semibold text-[#1c2738]">
                {formatRupiah(item.totalPrice)}
              </p>
            </div>
          ))}
        </div>

        {transaction.note && (
          <div className="border-b border-dashed border-[#dce3ee] py-[10px] text-[12px] text-[#536174]">
            <span className="font-medium">Catatan:</span> {transaction.note}
          </div>
        )}

        <div className="space-y-1.5 border-b border-dashed border-[#dce3ee] py-[12px] text-[12px]">
          <div className="flex justify-between">
            <span className="text-[#536174]">Subtotal</span>
            <span>{formatRupiah(transaction.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#536174]">Diskon</span>
            <span>-{formatRupiah(transaction.discount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#536174]">Pajak ({settings.taxRate}%)</span>
            <span>{formatRupiah(transaction.taxAmount)}</span>
          </div>
          <div className="flex justify-between pt-1 text-[15px] font-bold text-[#1c2738]">
            <span>Total</span>
            <span>{formatRupiah(transaction.total)}</span>
          </div>
        </div>

        <div className="space-y-1 py-[12px] text-[12px]">
          <div className="flex justify-between">
            <span className="text-[#536174]">Metode Bayar</span>
            <span className="font-medium">
              {formatPaymentMethodLabel(transaction.paymentMethod)}
            </span>
          </div>
          {transaction.midtransOrderId && (
            <div className="flex justify-between gap-2">
              <span className="text-[#536174]">Order ID Midtrans</span>
              <span className="truncate font-mono text-[11px]">
                {transaction.midtransOrderId}
              </span>
            </div>
          )}
          {transaction.cashReceived !== null && (
            <>
              <div className="flex justify-between">
                <span className="text-[#536174]">Tunai Diterima</span>
                <span>{formatRupiah(transaction.cashReceived)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#536174]">Kembalian</span>
                <span className="font-semibold text-[#238362]">
                  {formatRupiah(transaction.changeAmount ?? 0)}
                </span>
              </div>
            </>
          )}
        </div>

        <p className="pt-2 text-center text-[12px] text-[#768192]">
          {settings.receiptMessage}
        </p>
      </div>

      <div className="mt-[20px] flex gap-[12px]">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 cursor-pointer rounded-[8px] border border-[#e7ebf1] bg-white py-[11px] text-[13px] font-semibold text-[#536174] transition hover:bg-[#f6f8fb]"
        >
          Tutup
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="flex-1 cursor-pointer rounded-[8px] bg-[var(--app-primary)] py-[11px] text-[13px] font-semibold text-white transition hover:bg-[var(--app-primary-hover)]"
        >
          Cetak Struk
        </button>
      </div>
    </Modal>
  );
}
