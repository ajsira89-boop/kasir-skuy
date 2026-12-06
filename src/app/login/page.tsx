"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type { UserRole } from "@/types/pos";

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<UserRole>("OWNER");
  const [username, setUsername] = useState("owner");
  const [password, setPassword] = useState("owner123");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showForgotHint, setShowForgotHint] = useState(false);

  function handleRoleSwitch(nextRole: UserRole) {
    setRole(nextRole);
    setError(null);
    if (nextRole === "OWNER") {
      setUsername("owner");
      setPassword("owner123");
    } else {
      setUsername("yuliana");
      setPassword("kasir123");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, role }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Login gagal, periksa username dan kata sandi");
        return;
      }

      router.push(role === "KASIR" ? "/kasir" : "/dashboard");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#f6f8fb] px-4 py-10">
      <div className="flex w-full max-w-[440px] flex-col gap-[28px] rounded-[20px] border border-[#e7ebf1] bg-white p-[36px] shadow-[0_8px_30px_rgba(28,39,56,0.04)]">
        {/* Sambutan */}
        <div className="flex flex-col gap-[8px]">
          <div className="flex items-center gap-[10px]">
            <div className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-[var(--app-primary)]">
              <img
                src="/assets/icons/shopping-bag-brand.svg"
                alt="Kasir Skuy"
                className="h-[19px] w-[19px]"
              />
            </div>
            <span className="text-[22px] font-bold text-[var(--app-primary)]">
              Kasir Skuy
            </span>
          </div>

          <div className="flex flex-col gap-[6px] pt-[14px]">
            <h1 className="text-[25px] font-semibold leading-[1.35] text-[#1c2738]">
              Selamat datang kembali
            </h1>
            <p className="text-[14px] leading-[1.45] text-[#768192]">
              Masuk untuk mulai mengelola toko Anda.
            </p>
          </div>
        </div>

        {/* Formulir login */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-[20px]">
          {/* Pilihan peran */}
          <div className="flex flex-col gap-[8px]">
            <label className="text-[13px] font-medium text-[#1c2738]">
              Masuk sebagai
            </label>
            <div className="flex gap-[4px] rounded-[10px] bg-[#f6f8fb] p-[4px]">
              <button
                type="button"
                onClick={() => handleRoleSwitch("OWNER")}
                className={`flex-1 cursor-pointer rounded-[7px] py-[10px] text-center text-[14px] transition ${
                  role === "OWNER"
                    ? "border border-[#bed2ff] bg-white font-semibold text-[var(--app-primary)] shadow-2xs"
                    : "font-medium text-[#536174] hover:text-[#1c2738]"
                }`}
              >
                Owner
              </button>
              <button
                type="button"
                onClick={() => handleRoleSwitch("KASIR")}
                className={`flex-1 cursor-pointer rounded-[7px] py-[10px] text-center text-[14px] transition ${
                  role === "KASIR"
                    ? "border border-[#bed2ff] bg-white font-semibold text-[var(--app-primary)] shadow-2xs"
                    : "font-medium text-[#536174] hover:text-[#1c2738]"
                }`}
              >
                Kasir
              </button>
            </div>
          </div>

          {/* Username */}
          <div className="flex flex-col gap-[8px]">
            <label
              htmlFor="username"
              className="text-[13px] font-medium text-[#1c2738]"
            >
              Username
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukan username anda"
              required
              autoComplete="username"
              className="w-full rounded-[8px] border border-[#e7ebf1] bg-white px-[14px] py-[13px] text-[14px] text-[#1c2738] placeholder:text-[#768192] focus:border-[var(--app-primary)] focus:outline-none"
            />
          </div>

          {/* Kata sandi */}
          <div className="flex flex-col gap-[8px]">
            <label
              htmlFor="password"
              className="text-[13px] font-medium text-[#1c2738]"
            >
              Kata sandi
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi Anda"
              required
              autoComplete="current-password"
              className="w-full rounded-[8px] border border-[#e7ebf1] bg-white px-[14px] py-[13px] text-[14px] text-[#1c2738] placeholder:text-[#768192] focus:border-[var(--app-primary)] focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowForgotHint((prev) => !prev)}
                className="cursor-pointer text-[12px] font-medium text-[var(--app-primary)] hover:underline"
              >
                Lupa kata sandi?
              </button>
            </div>
          </div>

          {showForgotHint && (
            <div className="rounded-[10px] border border-[#bed2ff] bg-[#edf3ff] px-[14px] py-[10px] text-[12px] text-[#1c2738]">
              Akun bawaan: Owner (<code>owner</code> / <code>owner123</code>) dan
              Kasir (<code>yuliana</code> / <code>kasir123</code>).
            </div>
          )}

          {error && (
            <div className="rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-[14px] py-[10px] text-[13px] text-[#dc2626]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full cursor-pointer rounded-[8px] bg-[var(--app-primary)] py-[13px] text-center text-[14px] font-semibold text-white transition hover:bg-[var(--app-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Memproses..." : "Masuk"}
          </button>
        </form>

        {/* Bantuan */}
        <div className="flex flex-col pt-[4px]">
          <div className="h-px w-full bg-[#e7ebf1]" />
          <div className="flex flex-col gap-[3px] pt-[16px] text-center">
            <p className="text-[12px] font-medium text-[#536174]">
              Belum punya akun?
            </p>
            <p className="text-[11px] text-[#768192]">
              Hubungi pemilik toko untuk mendapatkan akses.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
