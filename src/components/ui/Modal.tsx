"use client";

import React, { useEffect } from "react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = "max-w-[520px]",
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c2738]/40 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[92vh] overflow-y-auto rounded-[16px] border border-[#e7ebf1] bg-white p-[24px] shadow-[0_20px_50px_rgba(28,39,56,0.16)]`}
      >
        {(title || subtitle) && (
          <div className="mb-[20px] flex items-start justify-between gap-4 border-b border-[#e7ebf1] pb-[16px]">
            <div>
              {title && (
                <h2 className="text-[18px] font-bold text-[#1c2738]">{title}</h2>
              )}
              {subtitle && (
                <p className="mt-1 text-[12px] text-[#768192]">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[8px] border border-[#e7ebf1] bg-white text-[#536174] transition hover:bg-[#f6f8fb]"
              aria-label="Tutup modal"
            >
              <img src="/assets/icons/x.svg" alt="" className="h-[14px] w-[14px]" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
