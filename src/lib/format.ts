/**
 * Formatting & order calculation utilities for Kasir Skuy.
 */

export function formatRupiah(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  const sign = safe < 0 ? "-" : "";
  const formatted = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}Rp${formatted}`;
}

export function formatCompactRupiah(amount: number): string {
  if (amount <= 0) return "0";
  if (amount >= 1_000_000) {
    const jt = amount / 1_000_000;
    const str = Number.isInteger(jt) ? jt.toString() : jt.toFixed(1).replace(".", ",");
    return `${str} jt`;
  }
  const rb = amount / 1000;
  const str = Number.isInteger(rb) ? rb.toString() : rb.toFixed(1).replace(".", ",");
  return `${str} rb`;
}

const DAYS_ID = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTHS_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export function formatFullDateIndo(input: Date | string): string {
  const d = typeof input === "string" ? new Date(input) : input;
  const dayName = DAYS_ID[d.getDay()];
  const day = d.getDate();
  const month = MONTHS_ID[d.getMonth()];
  const year = d.getFullYear();
  return `${dayName}, ${day} ${month} ${year}`;
}

export function formatDateIndo(input: Date | string): string {
  const d = typeof input === "string" ? new Date(input) : input;
  return `${d.getDate()} ${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateTimeShort(input: Date | string): string {
  const d = typeof input === "string" ? new Date(input) : input;
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getDate()} ${MONTHS_SHORT_ID[d.getMonth()]} ${d.getFullYear()} · ${hh}.${mm}`;
}

export function formatPaymentMethodLabel(method: string): string {
  switch (method) {
    case "QRIS":
      return "QRIS";
    case "TUNAI":
      return "Tunai";
    case "MIDTRANS_SNAP":
      return "Midtrans Snap";
    case "VIRTUAL_ACCOUNT":
      return "Virtual Account";
    case "EWALLET":
      return "E-Wallet";
    default:
      return method;
  }
}

export function formatPaymentStatusLabel(status: string): string {
  switch (status) {
    case "SETTLEMENT":
      return "Selesai";
    case "PENDING":
      return "Menunggu";
    case "EXPIRED":
      return "Kedaluwarsa";
    case "CANCELLED":
      return "Dibatalkan";
    case "FAILED":
      return "Gagal";
    default:
      return status;
  }
}

export interface OrderLineInput {
  unitPrice: number;
  quantity: number;
}

export interface OrderCalculation {
  subtotal: number;
  discount: number;
  taxableAmount: number;
  taxAmount: number;
  total: number;
  totalItems: number;
}

export function calculateOrderTotals(
  items: OrderLineInput[],
  discountInput: number,
  taxRatePercent: number
): OrderCalculation {
  const subtotal = items.reduce(
    (sum, item) => sum + Math.max(0, Math.round(item.unitPrice)) * Math.max(0, Math.round(item.quantity)),
    0
  );
  const totalItems = items.reduce((sum, item) => sum + Math.max(0, Math.round(item.quantity)), 0);
  const safeDiscount = Math.min(subtotal, Math.max(0, Math.round(discountInput || 0)));
  const taxableAmount = Math.max(0, subtotal - safeDiscount);
  const safeTaxRate = Math.min(100, Math.max(0, Number.isFinite(taxRatePercent) ? taxRatePercent : 0));
  const taxAmount = Math.round((taxableAmount * safeTaxRate) / 100);
  const total = taxableAmount + taxAmount;

  return {
    subtotal,
    discount: safeDiscount,
    taxableAmount,
    taxAmount,
    total,
    totalItems,
  };
}
