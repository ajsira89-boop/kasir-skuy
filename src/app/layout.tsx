import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kasir Skuy · Sistem Kasir & Payment Gateway",
  description:
    "Aplikasi Point of Sale (POS) modern untuk Drapag Coffee dengan integrasi Midtrans (QRIS, Snap, Virtual Account, E-Wallet) dan Tunai.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="min-h-screen bg-[#f6f8fb] text-[#1c2738] antialiased">
        {children}
      </body>
    </html>
  );
}
