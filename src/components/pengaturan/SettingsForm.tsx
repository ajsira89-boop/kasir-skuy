"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Switch } from "@/components/ui/Switch";
import { formatDateTimeShort } from "@/lib/format";
import type { StoreSettingsDTO } from "@/types/pos";

interface SettingsFormProps {
  initialSettings: StoreSettingsDTO;
}

interface PaymentGatewayStatus {
  serverKeyConfigured: boolean;
  clientKeyConfigured: boolean;
  isProduction: boolean;
}

export function SettingsForm({ initialSettings }: SettingsFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<StoreSettingsDTO>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] =
    useState<PaymentGatewayStatus | null>(null);
  const [serverKeyInput, setServerKeyInput] = useState("");
  const [clientKeyInput, setClientKeyInput] = useState("");
  const [paymentProduction, setPaymentProduction] = useState(false);
  const [clearPaymentKeys, setClearPaymentKeys] = useState(false);
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/settings/payment")
      .then(async (res) => {
        const data = (await res.json()) as PaymentGatewayStatus & {
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || "Gagal memuat konfigurasi Midtrans");
        if (active && data) {
          setPaymentStatus(data);
          setPaymentProduction(data.isProduction);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setPaymentError(
            cause instanceof Error ? cause.message : "Gagal memuat konfigurasi Midtrans"
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function handleReset() {
    setForm(initialSettings);
    setSavedNotice(null);
    setError(null);
  }

  async function handleSave(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    setError(null);

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName: form.storeName,
          branchName: form.branchName,
          address: form.address,
          phone: form.phone,
          email: form.email,
          receiptMessage: form.receiptMessage,
          currency: form.currency,
          taxRate: Number(form.taxRate),
          autoPrintReceipt: form.autoPrintReceipt,
          showProductStock: form.showProductStock,
          soundNotification: form.soundNotification,
          brandLogoUrl: form.brandLogoUrl,
          primaryColor: form.primaryColor,
          navigationConfig: form.navigationConfig,
          dashboardTitle: form.dashboardTitle,
          dashboardDescription: form.dashboardDescription,
          productPageTitle: form.productPageTitle,
          productPageDescription: form.productPageDescription,
          productGridColumns: form.productGridColumns,
        }),
      });

      const data = (await res.json()) as {
        settings?: StoreSettingsDTO;
        error?: string;
      };

      if (!res.ok || !data.settings) {
        setError(data.error || "Gagal menyimpan pengaturan");
        return;
      }

      setForm(data.settings);
      setSavedNotice("Perubahan pengaturan berhasil disimpan.");
      router.refresh();
    } catch {
      setError("Koneksi gagal saat menyimpan pengaturan");
    } finally {
      setSaving(false);
    }
  }

  function handleLogoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Logo harus berupa gambar PNG, JPEG, atau WebP");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Ukuran logo maksimal 2 MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setForm((current) => ({ ...current, brandLogoUrl: reader.result as string }));
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  }

  function moveNavigationItem(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= form.navigationConfig.length) return;
    const navigationConfig = [...form.navigationConfig];
    [navigationConfig[index], navigationConfig[target]] = [
      navigationConfig[target],
      navigationConfig[index],
    ];
    setForm({ ...form, navigationConfig });
  }

  async function savePaymentSettings() {
    setPaymentSaving(true);
    setPaymentError(null);
    setPaymentNotice(null);
    try {
      const res = await fetch("/api/settings/payment", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serverKey: serverKeyInput,
          clientKey: clientKeyInput,
          isProduction: paymentProduction,
          clearStoredKeys: clearPaymentKeys,
        }),
      });
      const data = (await res.json()) as PaymentGatewayStatus & {
        error?: string;
      };
      if (!res.ok) {
        setPaymentError(data.error || "Gagal menyimpan konfigurasi Midtrans");
        return;
      }
      setPaymentStatus(data);
      setServerKeyInput("");
      setClientKeyInput("");
      setClearPaymentKeys(false);
      setPaymentNotice("Konfigurasi Midtrans berhasil disimpan.");
    } catch {
      setPaymentError("Koneksi gagal saat menyimpan konfigurasi Midtrans");
    } finally {
      setPaymentSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="flex w-full flex-col gap-[24px] p-[20px] lg:p-[28px]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-[4px]">
          <h1 className="text-[26px] font-bold leading-tight text-[#1c2738]">
            Pengaturan
          </h1>
          <p className="text-[13px] text-[#768192]">
            Atur informasi toko dan preferensi kasir sehari-hari.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-[44px] cursor-pointer items-center gap-[8px] rounded-[8px] border border-[var(--app-primary)] bg-[var(--app-primary)] px-[16px] text-[13px] font-semibold text-white transition hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
        >
          <img
            src="/assets/icons/save.svg"
            alt=""
            className="h-[18px] w-[18px]"
          />
          <span>{saving ? "Menyimpan..." : "Simpan perubahan"}</span>
        </button>
      </div>

      {savedNotice && (
        <div className="rounded-[10px] border border-[#bbf7d0] bg-[#eaf7f0] px-4 py-3 text-[13px] font-medium text-[#238362]">
          {savedNotice}
        </div>
      )}

      {error && (
        <div className="rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13px] font-medium text-[#dc2626]">
          {error}
        </div>
      )}

      {/* Main 2-column Grid */}
      <div className="grid grid-cols-1 gap-[24px] xl:grid-cols-[1fr_440px]">
        {/* Informasi toko */}
        <div className="flex flex-col gap-[20px] rounded-[14px] border border-[#e7ebf1] bg-white p-[24px]">
          <div className="flex flex-col gap-[6px]">
            <h2 className="text-[18px] font-semibold text-[#1c2738]">
              Informasi toko
            </h2>
            <p className="text-[13px] text-[#768192]">
              Informasi ini akan ditampilkan pada struk.
            </p>
          </div>

          <div className="flex items-center gap-[14px] rounded-[12px] bg-[#f6f8fb] p-[16px]">
            <div className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[14px] bg-[#edf3ff]">
              <img
                src="/assets/icons/store-blue-lg.svg"
                alt=""
                className="h-[25px] w-[25px]"
              />
            </div>
            <div className="flex flex-col gap-[4px]">
              <p className="text-[14px] font-semibold text-[#1c2738]">
                {form.storeName}
              </p>
              <p className="text-[12px] text-[#768192]">
                Cabang {form.branchName}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2">
            <div className="flex flex-col gap-[8px]">
              <label className="text-[13px] font-medium text-[#1c2738]">
                Nama toko
              </label>
              <input
                type="text"
                required
                value={form.storeName}
                onChange={(e) =>
                  setForm({ ...form, storeName: e.target.value })
                }
                className="h-[46px] rounded-[8px] border border-[#e7ebf1] bg-white px-[14px] text-[13px] text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-[8px]">
              <label className="text-[13px] font-medium text-[#1c2738]">
                Cabang
              </label>
              <input
                type="text"
                required
                value={form.branchName}
                onChange={(e) =>
                  setForm({ ...form, branchName: e.target.value })
                }
                className="h-[46px] rounded-[8px] border border-[#e7ebf1] bg-white px-[14px] text-[13px] text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-[8px]">
            <label className="text-[13px] font-medium text-[#1c2738]">
              Alamat toko
            </label>
            <textarea
              rows={2}
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="h-[76px] resize-none rounded-[8px] border border-[#e7ebf1] bg-white px-[14px] py-[12px] text-[13px] text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2">
            <div className="flex flex-col gap-[8px]">
              <label className="text-[13px] font-medium text-[#1c2738]">
                Nomor telepon
              </label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="h-[46px] rounded-[8px] border border-[#e7ebf1] bg-white px-[14px] text-[13px] text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-[8px]">
              <label className="text-[13px] font-medium text-[#1c2738]">
                Email toko
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="h-[46px] rounded-[8px] border border-[#e7ebf1] bg-white px-[14px] text-[13px] text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-[8px]">
            <label className="text-[13px] font-medium text-[#1c2738]">
              Pesan pada struk
            </label>
            <textarea
              rows={2}
              required
              value={form.receiptMessage}
              onChange={(e) =>
                setForm({ ...form, receiptMessage: e.target.value })
              }
              className="h-[76px] resize-none rounded-[8px] border border-[#e7ebf1] bg-white px-[14px] py-[12px] text-[13px] text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
            />
          </div>
        </div>

        {/* Preferensi kasir */}
        <div className="flex flex-col gap-[24px]">
          <div className="flex flex-col gap-[20px] rounded-[14px] border border-[#e7ebf1] bg-white p-[24px]">
            <div className="flex flex-col gap-[6px]">
              <h2 className="text-[18px] font-semibold text-[#1c2738]">
                Preferensi kasir
              </h2>
              <p className="text-[13px] text-[#768192]">
                Pengaturan dasar untuk transaksi.
              </p>
            </div>

            <div className="flex flex-col gap-[8px]">
              <label className="text-[13px] font-medium text-[#1c2738]">
                Mata uang
              </label>
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="h-[46px] rounded-[8px] border border-[#e7ebf1] bg-white px-[14px] text-[13px] text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
              >
                <option value="Rupiah (IDR)">Rupiah (IDR)</option>
              </select>
            </div>

            <div className="flex flex-col gap-[8px]">
              <label className="text-[13px] font-medium text-[#1c2738]">
                Pajak penjualan (%)
              </label>
              <input
                type="number"
                min={0}
                max={50}
                value={form.taxRate}
                onChange={(e) =>
                  setForm({
                    ...form,
                    taxRate: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                  })
                }
                className="h-[46px] rounded-[8px] border border-[#e7ebf1] bg-white px-[14px] text-[13px] text-[#536174] focus:border-[var(--app-primary)] focus:outline-none"
              />
            </div>

            <div className="flex flex-col">
              <div className="flex items-center justify-between gap-[24px] border-b border-[#e7ebf1] py-[16px]">
                <div className="flex flex-col gap-[5px]">
                  <p className="text-[14px] font-medium text-[#1c2738]">
                    Cetak struk otomatis
                  </p>
                  <p className="text-[12px] text-[#768192]">
                    Cetak struk setelah pembayaran selesai.
                  </p>
                </div>
                <Switch
                  checked={form.autoPrintReceipt}
                  onChange={(val) =>
                    setForm({ ...form, autoPrintReceipt: val })
                  }
                  label="Cetak struk otomatis"
                />
              </div>

              <div className="flex items-center justify-between gap-[24px] border-b border-[#e7ebf1] py-[16px]">
                <div className="flex flex-col gap-[5px]">
                  <p className="text-[14px] font-medium text-[#1c2738]">
                    Tampilkan stok produk
                  </p>
                  <p className="text-[12px] text-[#768192]">
                    Tampilkan sisa stok pada daftar produk.
                  </p>
                </div>
                <Switch
                  checked={form.showProductStock}
                  onChange={(val) =>
                    setForm({ ...form, showProductStock: val })
                  }
                  label="Tampilkan stok produk"
                />
              </div>

              <div className="flex items-center justify-between gap-[24px] border-b border-[#e7ebf1] py-[16px]">
                <div className="flex flex-col gap-[5px]">
                  <p className="text-[14px] font-medium text-[#1c2738]">
                    Suara notifikasi
                  </p>
                  <p className="text-[12px] text-[#768192]">
                    Bunyikan suara saat transaksi selesai.
                  </p>
                </div>
                <Switch
                  checked={form.soundNotification}
                  onChange={(val) =>
                    setForm({ ...form, soundNotification: val })
                  }
                  label="Suara notifikasi"
                />
              </div>
            </div>
          </div>

          <div className="flex items-start gap-[12px] rounded-[12px] bg-[#edf3ff] p-[18px]">
            <img
              src="/assets/icons/info.svg"
              alt=""
              className="mt-0.5 h-[18px] w-[18px] shrink-0"
            />
            <p className="text-[12px] leading-[1.4] text-[#536174]">
              Perubahan berlaku untuk toko ini. Simpan setelah selesai mengubah
              pengaturan.
            </p>
          </div>
        </div>
      </div>

      <section className="flex flex-col gap-[20px] rounded-[14px] border border-[#e7ebf1] bg-white p-[24px]">
        <div>
          <h2 className="text-[18px] font-semibold text-[#1c2738]">
            Tampilan aplikasi
          </h2>
          <p className="mt-1 text-[13px] text-[#768192]">
            Atur identitas, navigasi, dan tampilan halaman. Perubahan terlihat di
            pratinjau dan baru diterapkan setelah disimpan.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-4">
              <img
                src={form.brandLogoUrl}
                alt="Pratinjau logo"
                className="h-[64px] w-[64px] rounded-[12px] border border-[#e7ebf1] bg-[#f6f8fb] object-contain p-2"
              />
              <label className="cursor-pointer rounded-[8px] border border-[#e7ebf1] px-4 py-2.5 text-[13px] font-medium text-[#536174] hover:bg-[#f6f8fb]">
                Unggah logo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              <label className="flex items-center gap-2 text-[13px] text-[#536174]">
                Warna utama
                <input
                  type="color"
                  value={form.primaryColor}
                  onChange={(e) =>
                    setForm({ ...form, primaryColor: e.target.value })
                  }
                  className="h-10 w-12 cursor-pointer rounded border border-[#e7ebf1] bg-white p-1"
                />
              </label>
            </div>

            <div>
              <h3 className="mb-2 text-[14px] font-semibold text-[#1c2738]">
                Menu samping
              </h3>
              <p className="mb-3 text-[12px] text-[#768192]">
                Ubah nama, urutan, dan visibilitas menu Owner. Menu Pengaturan
                akan selalu ditampilkan.
              </p>
              <div className="space-y-2">
                {form.navigationConfig.map((item, index) => (
                  <div
                    key={item.href}
                    className="flex items-center gap-2 rounded-[8px] border border-[#e7ebf1] p-2"
                  >
                    <div className="flex flex-col">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveNavigationItem(index, -1)}
                        aria-label={`Pindahkan ${item.label} ke atas`}
                        className="px-1 text-[12px] text-[#536174] disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={index === form.navigationConfig.length - 1}
                        onClick={() => moveNavigationItem(index, 1)}
                        aria-label={`Pindahkan ${item.label} ke bawah`}
                        className="px-1 text-[12px] text-[#536174] disabled:opacity-30"
                      >
                        ↓
                      </button>
                    </div>
                    <input
                      type="text"
                      value={item.label}
                      maxLength={32}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          navigationConfig: form.navigationConfig.map((nav) =>
                            nav.href === item.href
                              ? { ...nav, label: e.target.value }
                              : nav
                          ),
                        })
                      }
                      className="h-9 min-w-0 flex-1 rounded border border-[#e7ebf1] px-2 text-[13px] focus:border-[var(--app-primary)] focus:outline-none"
                      aria-label={`Nama menu ${item.href}`}
                    />
                    <label className="flex items-center gap-1.5 text-[11px] text-[#536174]">
                      <input
                        type="checkbox"
                        checked={item.visible}
                        disabled={item.href === "/pengaturan"}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            navigationConfig: form.navigationConfig.map((nav) =>
                              nav.href === item.href
                                ? { ...nav, visible: e.target.checked }
                                : nav
                            ),
                          })
                        }
                      />
                      Tampil
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="rounded-[12px] border border-[#e7ebf1] p-4">
              <h3 className="mb-3 text-[14px] font-semibold text-[#1c2738]">
                Halaman Dashboard
              </h3>
              <label className="mb-1 block text-[12px] font-medium text-[#536174]">
                Judul
              </label>
              <input
                value={form.dashboardTitle}
                maxLength={80}
                onChange={(e) =>
                  setForm({ ...form, dashboardTitle: e.target.value })
                }
                className="mb-3 h-10 w-full rounded border border-[#e7ebf1] px-3 text-[13px] focus:border-[var(--app-primary)] focus:outline-none"
              />
              <label className="mb-1 block text-[12px] font-medium text-[#536174]">
                Deskripsi (gunakan {"{nama}"} untuk nama pengguna)
              </label>
              <textarea
                value={form.dashboardDescription}
                maxLength={200}
                onChange={(e) =>
                  setForm({ ...form, dashboardDescription: e.target.value })
                }
                rows={2}
                className="w-full rounded border border-[#e7ebf1] px-3 py-2 text-[13px] focus:border-[var(--app-primary)] focus:outline-none"
              />
            </div>

            <div className="rounded-[12px] border border-[#e7ebf1] p-4">
              <h3 className="mb-3 text-[14px] font-semibold text-[#1c2738]">
                Katalog produk
              </h3>
              <label className="mb-1 block text-[12px] font-medium text-[#536174]">
                Judul halaman
              </label>
              <input
                value={form.productPageTitle}
                maxLength={80}
                onChange={(e) =>
                  setForm({ ...form, productPageTitle: e.target.value })
                }
                className="mb-3 h-10 w-full rounded border border-[#e7ebf1] px-3 text-[13px] focus:border-[var(--app-primary)] focus:outline-none"
              />
              <label className="mb-1 block text-[12px] font-medium text-[#536174]">
                Deskripsi halaman
              </label>
              <textarea
                value={form.productPageDescription}
                maxLength={200}
                onChange={(e) =>
                  setForm({ ...form, productPageDescription: e.target.value })
                }
                rows={2}
                className="mb-3 w-full rounded border border-[#e7ebf1] px-3 py-2 text-[13px] focus:border-[var(--app-primary)] focus:outline-none"
              />
              <label className="block text-[12px] font-medium text-[#536174]">
                Kolom produk di halaman Kasir
              </label>
              <select
                value={form.productGridColumns}
                onChange={(e) =>
                  setForm({
                    ...form,
                    productGridColumns: Number(e.target.value),
                  })
                }
                className="mt-1 h-10 w-full rounded border border-[#e7ebf1] bg-white px-3 text-[13px]"
              >
                <option value={2}>2 kolom</option>
                <option value={3}>3 kolom</option>
                <option value={4}>4 kolom</option>
              </select>
            </div>
          </div>
        </div>

        <div className="rounded-[12px] border border-[#e7ebf1] bg-[#f6f8fb] p-4">
          <p className="mb-2 text-[12px] font-semibold text-[#536174]">
            Pratinjau perubahan
          </p>
          <div className="flex flex-wrap items-center gap-3 rounded-[10px] bg-white p-4">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-[10px]"
              style={{ backgroundColor: form.primaryColor }}
            >
              <img
                src={form.brandLogoUrl}
                alt=""
                className="h-6 w-6 object-contain"
              />
            </div>
            <div>
              <p className="text-[14px] font-semibold text-[#1c2738]">
                {form.storeName}
              </p>
              <p className="text-[12px]" style={{ color: form.primaryColor }}>
                {form.dashboardTitle}
              </p>
            </div>
            <span className="ml-auto text-[12px] text-[#768192]">
              {form.productPageTitle} · {form.productGridColumns} kolom
            </span>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-[14px] border border-[#e7ebf1] bg-white p-[24px]">
        <div>
          <h2 className="text-[18px] font-semibold text-[#1c2738]">
            Payment Gateway Midtrans
          </h2>
          <p className="mt-1 text-[13px] text-[#768192]">
            Kunci disimpan terenkripsi. Nilai tersimpan tidak pernah ditampilkan
            kembali; isi kolom hanya jika ingin mengganti kunci.
          </p>
        </div>
        {paymentNotice && (
          <p className="rounded-lg bg-[#eaf7f0] p-3 text-[13px] text-[#238362]">
            {paymentNotice}
          </p>
        )}
        {paymentError && (
          <p className="rounded-lg bg-[#fef2f2] p-3 text-[13px] text-[#dc2626]">
            {paymentError}
          </p>
        )}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-2 text-[12px] font-medium text-[#536174]">
            Server Key
            <input
              type="password"
              autoComplete="new-password"
              value={serverKeyInput}
              onChange={(e) => setServerKeyInput(e.target.value)}
              placeholder={
                paymentStatus?.serverKeyConfigured
                  ? "Sudah tersimpan · isi untuk mengganti"
                  : "Masukkan Server Key"
              }
              className="h-11 rounded-lg border border-[#e7ebf1] px-3 text-[13px] focus:border-[var(--app-primary)] focus:outline-none"
            />
            <span className="font-normal">
              {paymentStatus?.serverKeyConfigured ? "Kunci tersimpan" : "Belum dikonfigurasi"}
            </span>
          </label>
          <label className="flex flex-col gap-2 text-[12px] font-medium text-[#536174]">
            Client Key
            <input
              type="password"
              autoComplete="new-password"
              value={clientKeyInput}
              onChange={(e) => setClientKeyInput(e.target.value)}
              placeholder={
                paymentStatus?.clientKeyConfigured
                  ? "Sudah tersimpan · isi untuk mengganti"
                  : "Masukkan Client Key"
              }
              className="h-11 rounded-lg border border-[#e7ebf1] px-3 text-[13px] focus:border-[var(--app-primary)] focus:outline-none"
            />
            <span className="font-normal">
              {paymentStatus?.clientKeyConfigured ? "Kunci tersimpan" : "Belum dikonfigurasi"}
            </span>
          </label>
        </div>
        <label className="flex items-center gap-3 text-[13px] text-[#536174]">
          <input
            type="checkbox"
            checked={paymentProduction}
            onChange={(e) => setPaymentProduction(e.target.checked)}
          />
          Gunakan mode Production (transaksi nyata)
        </label>
        <label className="flex items-center gap-3 text-[13px] text-[#dc2626]">
          <input
            type="checkbox"
            checked={clearPaymentKeys}
            onChange={(e) => setClearPaymentKeys(e.target.checked)}
          />
          Hapus kunci tersimpan dan kembali ke konfigurasi .env / simulator
        </label>
        <div>
          <button
            type="button"
            onClick={savePaymentSettings}
            disabled={paymentSaving}
            className="h-11 rounded-lg bg-[var(--app-primary)] px-4 text-[13px] font-semibold text-white disabled:opacity-60"
          >
            {paymentSaving ? "Menyimpan..." : "Simpan konfigurasi Midtrans"}
          </button>
        </div>
      </section>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-[4px]">
        <p className="text-[12px] text-[#768192]">
          Terakhir disimpan: {formatDateTimeShort(form.updatedAt)}
        </p>

        <div className="flex items-center gap-[12px]">
          <button
            type="button"
            onClick={handleReset}
            className="h-[44px] cursor-pointer rounded-[8px] border border-[#e7ebf1] bg-white px-[16px] text-[13px] font-semibold text-[#536174] transition hover:bg-[#f6f8fb]"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-[44px] cursor-pointer items-center gap-[8px] rounded-[8px] border border-[var(--app-primary)] bg-[var(--app-primary)] px-[16px] text-[13px] font-semibold text-white transition hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
          >
            <img
              src="/assets/icons/save.svg"
              alt=""
              className="h-[18px] w-[18px]"
            />
            <span>{saving ? "Menyimpan..." : "Simpan perubahan"}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
