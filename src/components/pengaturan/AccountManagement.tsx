"use client";

import React, { useEffect, useState } from "react";

interface Account {
  id: string;
  name: string;
  initials: string;
  username: string;
  email: string | null;
  role: string;
  shiftStart: string;
  createdAt: string;
}

interface AccountForm {
  name: string;
  email: string;
  username: string;
  password: string;
}

const EMPTY_FORM: AccountForm = {
  name: "",
  email: "",
  username: "",
  password: "",
};

export function AccountManagement() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/users")
      .then(async (response) => {
        const data = (await response.json()) as {
          users?: Account[];
          error?: string;
        };
        if (!response.ok || !data.users) {
          throw new Error(data.error || "Gagal memuat daftar akun");
        }
        if (active) setAccounts(data.users);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : "Gagal memuat daftar akun"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as {
        user?: Account;
        error?: string;
      };

      if (!response.ok || !data.user) {
        setError(data.error || "Gagal membuat akun kasir");
        return;
      }

      setAccounts((current) => [...current, data.user!]);
      setForm(EMPTY_FORM);
      setNotice(`Akun kasir ${data.user.username} berhasil dibuat.`);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Koneksi gagal saat membuat akun"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="flex w-full flex-col gap-[20px] px-[20px] pb-[28px] lg:px-[28px]">
      <div className="flex flex-col gap-[6px]">
        <h2 className="text-[20px] font-semibold text-[#1c2738]">
          Akun kasir
        </h2>
        <p className="text-[13px] text-[#768192]">
          Hanya Owner yang dapat membuat akun kasir dan melihat email akun.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-[18px] rounded-[14px] border border-[#e7ebf1] bg-white p-[20px] lg:p-[24px]"
      >
        <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2">
          <label className="flex flex-col gap-[7px] text-[13px] font-medium text-[#1c2738]">
            Nama kasir
            <input
              required
              minLength={2}
              maxLength={100}
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              autoComplete="name"
              className="h-[44px] rounded-[8px] border border-[#e7ebf1] bg-white px-[13px] text-[13px] text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-[7px] text-[13px] font-medium text-[#1c2738]">
            Email akun
            <input
              required
              type="email"
              maxLength={254}
              value={form.email}
              onChange={(event) =>
                setForm({ ...form, email: event.target.value })
              }
              autoComplete="email"
              className="h-[44px] rounded-[8px] border border-[#e7ebf1] bg-white px-[13px] text-[13px] text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-[7px] text-[13px] font-medium text-[#1c2738]">
            Username
            <input
              required
              minLength={3}
              maxLength={32}
              pattern="[A-Za-z0-9._-]+"
              value={form.username}
              onChange={(event) =>
                setForm({ ...form, username: event.target.value })
              }
              autoComplete="username"
              className="h-[44px] rounded-[8px] border border-[#e7ebf1] bg-white px-[13px] text-[13px] text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-[7px] text-[13px] font-medium text-[#1c2738]">
            Kata sandi awal
            <input
              required
              type="password"
              minLength={8}
              maxLength={128}
              value={form.password}
              onChange={(event) =>
                setForm({ ...form, password: event.target.value })
              }
              autoComplete="new-password"
              className="h-[44px] rounded-[8px] border border-[#e7ebf1] bg-white px-[13px] text-[13px] text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
            />
          </label>
        </div>

        <p className="text-[12px] leading-[1.5] text-[#768192]">
          Password disimpan sebagai hash dan tidak bisa dilihat kembali. Kasir
          tidak dapat mengubah akun atau passwordnya sendiri.
        </p>
        {error && (
          <p role="alert" className="text-[13px] text-red-600">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-[13px] text-green-700">
            {notice}
          </p>
        )}
        <div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-[42px] items-center justify-center rounded-[8px] bg-[var(--app-primary)] px-[16px] text-[13px] font-semibold text-white transition hover:bg-[var(--app-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Membuat akun..." : "Buat akun kasir"}
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-[14px] border border-[#e7ebf1] bg-white">
        <div className="border-b border-[#e7ebf1] px-[20px] py-[16px]">
          <h3 className="text-[15px] font-semibold text-[#1c2738]">
            Daftar akun
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left">
            <thead>
              <tr className="h-[42px] bg-[#f6f8fb] text-[12px] text-[#768192]">
                <th className="px-[16px] font-medium">Nama</th>
                <th className="px-[16px] font-medium">Username</th>
                <th className="px-[16px] font-medium">Email</th>
                <th className="px-[16px] font-medium">Peran</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-[16px] py-[20px] text-[13px] text-[#768192]">
                    Memuat akun...
                  </td>
                </tr>
              ) : accounts.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-[16px] py-[20px] text-[13px] text-[#768192]">
                    Belum ada akun.
                  </td>
                </tr>
              ) : (
                accounts.map((account) => (
                  <tr
                    key={account.id}
                    className="h-[52px] border-b border-[#eef0f4] text-[13px] text-[#536174] last:border-0"
                  >
                    <td className="px-[16px] font-medium text-[#1c2738]">
                      {account.name}
                    </td>
                    <td className="px-[16px]">{account.username}</td>
                    <td className="px-[16px]">
                      {account.email || "Belum diatur"}
                    </td>
                    <td className="px-[16px]">
                      {account.role === "OWNER" ? "Owner" : "Kasir"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
