"use client";

import React, { useState } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import type { StoreSettingsDTO, UserSession } from "@/types/pos";

interface AppShellProps {
  user: UserSession;
  settings: StoreSettingsDTO;
  children: React.ReactNode;
}

export function AppShell({ user, settings, children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div
      className="flex min-h-screen w-full bg-[#f6f8fb]"
      style={
        {
          "--app-primary": settings.primaryColor,
          "--app-primary-hover": `color-mix(in srgb, ${settings.primaryColor} 88%, black)`,
        } as React.CSSProperties
      }
    >
      <Sidebar
        role={user.role}
        settings={settings}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          user={user}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
