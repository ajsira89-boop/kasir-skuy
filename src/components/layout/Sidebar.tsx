"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Modal } from "@/components/ui/Modal";
import type { StoreSettingsDTO, UserRole } from "@/types/pos";

const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: "/assets/icons/layout-dashboard.svg",
    activeIcon: "/assets/icons/layout-dashboard-active.svg",
  },
  {
    href: "/kasir",
    label: "Kasir",
    icon: "/assets/icons/store.svg",
    activeIcon: "/assets/icons/store-active.svg",
  },
  {
    href: "/produk",
    label: "Produk",
    icon: "/assets/icons/package.svg",
    activeIcon: "/assets/icons/package-active.svg",
  },
  {
    href: "/riwayat",
    label: "Riwayat",
    icon: "/assets/icons/history.svg",
    activeIcon: "/assets/icons/history-active.svg",
  },
  {
    href: "/laporan",
    label: "Laporan",
    icon: "/assets/icons/chart.svg",
    activeIcon: "/assets/icons/chart-active.svg",
  },
  {
    href: "/pengaturan",
    label: "Pengaturan",
    icon: "/assets/icons/settings.svg",
    activeIcon: "/assets/icons/settings-active.svg",
  },
];

interface SidebarProps {
  role: UserRole;
  settings: StoreSettingsDTO;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({
  role,
  settings,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const [helpOpen, setHelpOpen] = useState(false);
  const configuredNavItems = settings.navigationConfig
    .map((config) => {
      const item = NAV_ITEMS.find((navItem) => navItem.href === config.href);
      return item ? { ...item, label: config.label, visible: config.visible } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
  const visibleNavItems =
    role === "KASIR"
      ? configuredNavItems.filter(
          (item) =>
            item.href === "/kasir" ||
            item.href === "/produk" ||
            item.href === "/pengaturan"
        ).map((item) =>
          item.href === "/pengaturan" ? { ...item, label: "Akun saya" } : item
        )
      : configuredNavItems.filter((item) => item.visible);

  const sidebarContent = (
    <aside className="flex h-full w-[212px] shrink-0 flex-col border-r border-[#e7ebf1] bg-white px-[16px] pt-[26px] pb-[20px]">
      {/* Brand */}
      <Link
        href={role === "KASIR" ? "/kasir" : "/dashboard"}
        onClick={onCloseMobile}
        className="flex items-center gap-[10px] pb-[38px] pl-[8px]"
      >
        <div
          className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[11px]"
          style={{ backgroundColor: settings.primaryColor }}
        >
          <img
            src={settings.brandLogoUrl}
            alt={settings.storeName}
            className="h-[25px] w-[25px] object-contain"
          />
        </div>
        <span className="text-[20px] font-normal text-[#1c2738] whitespace-nowrap">
          {settings.storeName}
        </span>
      </Link>

      {/* Menu label */}
      <p className="pl-[12px] text-[10px] font-semibold tracking-wider text-[#768192]">
        MENU UTAMA
      </p>

      {/* Navigation links */}
      <nav className="mt-[16px] flex flex-col gap-[6px]">
        {visibleNavItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              style={isActive ? { color: settings.primaryColor } : undefined}
              className={`flex h-[48px] w-full items-center gap-[13px] rounded-[12px] px-[14px] text-[14px] font-medium transition ${
                isActive
                  ? "bg-[#edf3ff]"
                  : "bg-white text-[#536174] hover:bg-[#f6f8fb]"
              }`}
            >
              <img
                src={isActive ? item.activeIcon : item.icon}
                alt=""
                className="h-[20px] w-[20px] shrink-0"
              />
              <span className="whitespace-nowrap">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="flex-1" />

      {/* Support Card */}
      <div className="flex flex-col gap-[10px] rounded-[12px] bg-[#f6f8fb] p-[16px]">
        <img
          src="/assets/icons/headset.svg"
          alt=""
          className="h-[20px] w-[20px]"
        />
        <p className="text-[13px] font-semibold text-[#1c2738]">
          Butuh bantuan?
        </p>
        <p className="text-[12px] leading-[1.4] text-[#768192]">
          Kami siap membantu operasional tokomu.
        </p>
        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          className="inline-flex cursor-pointer items-center gap-[6px] text-left text-[12px] font-semibold text-[var(--app-primary)] hover:underline"
        >
          <span>Hubungi dukungan</span>
          <img
            src="/assets/icons/arrow-up-right.svg"
            alt=""
            className="h-[14px] w-[14px]"
          />
        </button>
      </div>

      <p className="pt-[16px] pl-[8px] text-[11px] text-[#768192]">v1.0.0</p>

      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Dukungan Operasional Kasir Skuy"
        subtitle="Bantuan teknis POS & Payment Gateway Midtrans"
      >
        <div className="space-y-4 text-[13px] text-[#536174]">
          <div className="rounded-[12px] border border-[#e7ebf1] bg-[#f6f8fb] p-4">
            <p className="font-semibold text-[#1c2738]">Tim Dukungan Drapag Coffee</p>
            <p className="mt-1">WhatsApp Helpdesk: 0812-3456-7890</p>
            <p>Email: halo@drapagcoffee.id</p>
          </div>
          <div className="rounded-[12px] border border-[#bed2ff] bg-[#edf3ff] p-4">
            <p className="font-semibold text-[var(--app-primary)]">Status Integrasi Midtrans</p>
            <p className="mt-1 text-[12px] text-[#536174]">
              Endpoint webhook aktif di{" "}
              <code className="rounded bg-white px-1.5 py-0.5 text-[11px] text-[#1c2738]">
                /api/payments/midtrans/webhook
              </code>
              . Atur kunci Midtrans melalui Pengaturan sebagai Owner. Jika belum
              dikonfigurasi, Sandbox Simulator lokal otomatis aktif.
            </p>
          </div>
        </div>
      </Modal>
    </aside>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden lg:block lg:min-h-screen lg:shrink-0">
        {sidebarContent}
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget && onCloseMobile) onCloseMobile();
          }}
        >
          <div className="fixed inset-0 bg-[#1c2738]/40" onClick={onCloseMobile} />
          <div className="relative z-50 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
