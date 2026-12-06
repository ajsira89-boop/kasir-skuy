import React from "react";

type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: "bg-[#eaf7f0] text-[#238362]",
  warning: "bg-[#fff6e7] text-[#a66a16]",
  danger: "bg-[#fef2f2] text-[#dc2626]",
  info: "bg-[#edf3ff] text-[var(--app-primary)]",
  neutral: "bg-[#f6f8fb] text-[#536174]",
};

export function Badge({
  children,
  tone = "success",
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-[10px] py-[5px] text-[12px] font-medium leading-[1.4] whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}

export function getPaymentStatusTone(status: string): BadgeTone {
  switch (status) {
    case "SETTLEMENT":
      return "success";
    case "PENDING":
      return "warning";
    case "EXPIRED":
    case "CANCELLED":
    case "FAILED":
      return "danger";
    default:
      return "neutral";
  }
}
