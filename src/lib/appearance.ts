import { z } from "zod";
import type { NavigationConfigItem } from "@/types/pos";

export const DEFAULT_NAVIGATION_CONFIG: NavigationConfigItem[] = [
  { href: "/dashboard", label: "Dashboard", visible: true },
  { href: "/kasir", label: "Kasir", visible: true },
  { href: "/produk", label: "Produk", visible: true },
  { href: "/riwayat", label: "Riwayat", visible: true },
  { href: "/laporan", label: "Laporan", visible: true },
  { href: "/pengaturan", label: "Pengaturan", visible: true },
];

export const navigationConfigSchema = z
  .array(
    z.object({
      href: z.enum([
        "/dashboard",
        "/kasir",
        "/produk",
        "/riwayat",
        "/laporan",
        "/pengaturan",
      ]),
      label: z.string().trim().min(1).max(32),
      visible: z.boolean(),
    })
  )
  .length(DEFAULT_NAVIGATION_CONFIG.length)
  .refine(
    (items) =>
      new Set(items.map((item) => item.href)).size ===
      DEFAULT_NAVIGATION_CONFIG.length,
    "Setiap menu navigasi harus unik"
  )
  .refine(
    (items) => items.some((item) => item.href === "/pengaturan" && item.visible),
    "Menu Pengaturan harus tetap terlihat"
  );

export function parseNavigationConfig(value: string): NavigationConfigItem[] {
  const parsed = navigationConfigSchema.safeParse(JSON.parse(value));
  if (!parsed.success) {
    throw new Error("Konfigurasi navigasi tersimpan tidak valid");
  }
  return parsed.data;
}
