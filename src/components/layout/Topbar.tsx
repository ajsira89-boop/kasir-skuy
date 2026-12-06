"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type { UserSession } from "@/types/pos";

interface TopbarProps {
  user: UserSession;
  onOpenMobileMenu: () => void;
}

export function Topbar({ user, onOpenMobileMenu }: TopbarProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="flex h-[88px] w-full shrink-0 items-center justify-between border-b border-[#e7ebf1] bg-white px-[20px] lg:px-[28px]">
      {/* Mobile menu */}
      <div className="flex items-center gap-[12px]">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="flex h-[40px] w-[40px] items-center justify-center rounded-[10px] border border-[#e7ebf1] bg-white text-[#1c2738] lg:hidden"
          aria-label="Buka navigasi"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
          </svg>
        </button>

      </div>

      {/* User profile */}
      <div className="flex items-center gap-[14px] sm:gap-[22px]">
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex cursor-pointer items-center gap-[10px] rounded-[10px] p-1 transition hover:bg-[#f6f8fb]"
          >
            <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[#edf3ff]">
              <span className="text-[13px] font-normal text-[var(--app-primary)]">
                {user.initials}
              </span>
            </div>
            <div className="hidden flex-col items-start text-left sm:flex">
              <span className="text-[13px] font-semibold text-[#1c2738]">
                {user.name}
              </span>
              <span className="text-[11px] text-[#768192]">
                {user.role === "OWNER" ? "Owner" : "Kasir"}
              </span>
            </div>
            <img
              src="/assets/icons/chevron-down.svg"
              alt=""
              className="h-[16px] w-[16px]"
            />
          </button>

          {menuOpen && (
            <div className="absolute right-0 z-30 mt-2 w-[210px] rounded-[12px] border border-[#e7ebf1] bg-white p-2 shadow-[0_12px_30px_rgba(28,39,56,0.12)]">
              <div className="border-b border-[#e7ebf1] px-3 py-2">
                <p className="text-[13px] font-semibold text-[#1c2738]">
                  {user.name}
                </p>
                <p className="text-[11px] text-[#768192]">
                  @{user.username} · {user.role === "OWNER" ? "Owner" : "Kasir"}
                </p>
              </div>
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="mt-1 flex w-full cursor-pointer items-center justify-between rounded-[8px] px-3 py-2 text-[13px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2]"
              >
                <span>{loggingOut ? "Keluar..." : "Keluar dari sesi"}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
