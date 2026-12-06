"use client";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/Modal";
import { formatRupiah } from "@/lib/format";
import type { ProductCategory, ProductDTO, StoreSettingsDTO } from "@/types/pos";

interface ProductManagerProps {
  initialProducts: ProductDTO[];
  role: "OWNER" | "KASIR";
  settings: StoreSettingsDTO;
}

interface ProductImportFeedback {
  tone: "success" | "error";
  summary: string;
  errors: Array<{ row: number; message: string }>;
  errorsTruncated: boolean;
}

const CATEGORIES: ("Semua produk" | ProductCategory)[] = [
  "Semua produk",
  "Frame",
  "Lensa",
  "Softlens",
  "Aksesori",
];

const PRODUCT_IMAGE_PRESETS = [
  { label: "Frame", url: "/assets/optics/frame.svg" },
  { label: "Lensa", url: "/assets/optics/lens.svg" },
  { label: "Softlens", url: "/assets/optics/contact-lens.svg" },
  { label: "Aksesori", url: "/assets/optics/accessory.svg" },
];

export function ProductManager({
  initialProducts,
  role,
  settings,
}: ProductManagerProps) {
  const router = useRouter();
  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<
    "Semua produk" | ProductCategory
  >("Semua produk");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductDTO | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] =
    useState<ProductImportFeedback | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  // Form fields
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ProductCategory>("Frame");
  const [price, setPrice] = useState("499000");
  const [stock, setStock] = useState("20");
  const [defaultVariant, setDefaultVariant] = useState(
    "Warna hitam · Lensa plano"
  );
  const [imageUrl, setImageUrl] = useState("/assets/optics/frame.svg");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catOk =
        activeCategory === "Semua produk" || p.category === activeCategory;
      const searchOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [products, search, activeCategory]);

  const categoryCount = useMemo(
    () => new Set(products.map((p) => p.category)).size,
    [products]
  );

  function openCreateModal() {
    setEditing(null);
    setError(null);
    const nextNum = products.length + 1;
    setSku(`PRD-${String(nextNum).padStart(3, "0")}`);
    setName("");
    setCategory("Frame");
    setPrice("499000");
    setStock("20");
    setDefaultVariant("Warna hitam · Lensa plano");
    setImageUrl("/assets/optics/frame.svg");
    setModalOpen(true);
  }

  function openEditModal(product: ProductDTO) {
    setEditing(product);
    setError(null);
    setSku(product.sku);
    setName(product.name);
    setCategory(product.category);
    setPrice(String(product.price));
    setStock(String(product.stock));
    setDefaultVariant(product.defaultVariant);
    setImageUrl(product.imageUrl);
    setModalOpen(true);
  }

  function handleImageUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("File harus berupa gambar");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Ukuran foto maksimal 2 MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setImageUrl(reader.result);
      setError(null);
    };
    reader.readAsDataURL(file);
  }

  async function reloadProducts() {
    const res = await fetch("/api/products");
    if (res.ok) {
      const data = (await res.json()) as { products: ProductDTO[] };
      setProducts(data.products);
    }
    router.refresh();
  }

  function downloadImportTemplate() {
    const rows = [
      ["SKU", "Nama Produk", "Kategori", "Harga", "Stok", "Varian"],
      ["OPT-001", "Frame Acetate Classic", "Frame", "499000", "12", "Hitam"],
      ["OPT-002", "Lensa Blue Light Filter", "Lensa", "350000", "24", "1.56"],
      ["OPT-003", "Softlens Daily Clear", "Softlens", "95000", "30", "Minus 1.00"],
      ["OPT-004", "Cairan Pembersih Lensa", "Aksesori", "35000", "20", "60 ml"],
    ];
    const csv = `\uFEFF${rows
      .map((row) =>
        row.map((value) => `"${value.replaceAll('"', '""')}"`).join(",")
      )
      .join("\r\n")}`;
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "template-produk-optik.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleProductImport(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    setImporting(true);
    setImportFeedback(null);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/products/import", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json()) as {
        error?: string;
        imported?: number;
        rejected?: number;
        errors?: Array<{ row: number; message: string }>;
        errorsTruncated?: boolean;
      };
      const errors = result.errors ?? [];

      if (!response.ok) {
        setImportFeedback({
          tone: "error",
          summary: result.error ?? "Tidak ada produk yang berhasil diimpor.",
          errors,
          errorsTruncated: result.errorsTruncated ?? false,
        });
        return;
      }

      await reloadProducts();
      const imported = result.imported ?? 0;
      const rejected = result.rejected ?? 0;
      setImportFeedback({
        tone: rejected > 0 ? "error" : "success",
        summary: `${imported} produk berhasil diimpor${
          rejected > 0 ? `, ${rejected} baris dilewati` : ""
        }.`,
        errors,
        errorsTruncated: result.errorsTruncated ?? false,
      });
    } catch {
      setImportFeedback({
        tone: "error",
        summary: "Koneksi ke server gagal saat mengimpor produk.",
        errors: [],
        errorsTruncated: false,
      });
    } finally {
      setImporting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const payload = {
        sku: sku.trim(),
        name: name.trim(),
        category,
        price: Number(price),
        stock: Number(stock),
        defaultVariant: defaultVariant.trim() || "Original",
        imageUrl,
      };

      const res = await fetch(
        editing ? `/api/products/${editing.id}` : "/api/products",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan produk");
        return;
      }

      await reloadProducts();
      setModalOpen(false);
    } catch {
      setError("Koneksi ke server gagal");
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveProduct() {
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/products/${editing.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await reloadProducts();
        setModalOpen(false);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-[24px] p-[20px] lg:p-[28px]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-[4px]">
          <h1 className="text-[26px] font-bold leading-tight text-[#1c2738]">
            {settings.productPageTitle}
          </h1>
          <p className="text-[13px] text-[#768192]">
            {settings.productPageDescription}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importInputRef}
            type="file"
            accept=".xlsx,.csv"
            onChange={handleProductImport}
            className="hidden"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => importInputRef.current?.click()}
            className="inline-flex h-[42px] cursor-pointer items-center gap-[8px] rounded-[8px] border border-[#dce5e1] bg-white px-[13px] text-[12px] font-semibold text-[#31554f] transition hover:bg-[#f1f6f3] disabled:cursor-wait disabled:opacity-60"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-[17px] w-[17px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5" />
            </svg>
            <span>{importing ? "Mengimpor..." : "Impor Excel / CSV"}</span>
          </button>
          <button
            type="button"
            onClick={downloadImportTemplate}
            className="inline-flex h-[42px] cursor-pointer items-center gap-[7px] rounded-[8px] border border-[#dce5e1] bg-white px-[12px] text-[12px] font-semibold text-[#536174] transition hover:bg-[#f6f8fb]"
          >
            Unduh template
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-[44px] cursor-pointer items-center gap-[8px] rounded-[8px] border border-[var(--app-primary)] bg-[var(--app-primary)] px-[16px] text-[13px] font-semibold text-white transition hover:bg-[var(--app-primary-hover)]"
          >
            <img
              src="/assets/icons/plus-white.svg"
              alt=""
              className="h-[18px] w-[18px]"
            />
            <span>Tambah produk</span>
          </button>
        </div>
      </div>

      {importFeedback && (
        <div
          role="status"
          className={`rounded-[10px] border p-4 text-[13px] ${
            importFeedback.tone === "success"
              ? "border-[#b8dfc9] bg-[#eff8f2] text-[#246647]"
              : "border-[#f2d4a9] bg-[#fff9ed] text-[#805719]"
          }`}
        >
          <p className="font-semibold">{importFeedback.summary}</p>
          {importFeedback.errors.length > 0 && (
            <ul className="mt-2 list-inside list-disc space-y-1 text-[12px]">
              {importFeedback.errors.map((item, index) => (
                <li key={`${item.row}-${index}`}>
                  {item.row > 0 ? `Baris ${item.row}: ` : ""}
                  {item.message}
                </li>
              ))}
            </ul>
          )}
          {importFeedback.errorsTruncated && (
            <p className="mt-2 text-[12px]">
              Hanya 20 kesalahan pertama yang ditampilkan.
            </p>
          )}
        </div>
      )}

      {/* Pencarian dan kategori */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex h-[44px] w-full items-center gap-[10px] rounded-[12px] border border-[#e7ebf1] bg-white px-[14px] focus-within:border-[var(--app-primary)] sm:w-[360px]">
          <img
            src="/assets/icons/search.svg"
            alt=""
            className="h-[19px] w-[19px] shrink-0"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama produk atau kode produk..."
            className="w-full bg-transparent text-[13px] text-[#1c2738] placeholder:text-[#768192] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-[8px]">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`cursor-pointer rounded-[8px] border px-[16px] py-[10px] text-[12px] font-medium transition ${
                  active
                    ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-white"
                    : "border-[#e7ebf1] bg-white text-[#536174] hover:bg-[#f6f8fb]"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Katalog produk */}
      <div className="overflow-hidden rounded-[14px] border border-[#e7ebf1] bg-white">
        <div className="flex items-center justify-between px-[24px] py-[20px]">
          <p className="text-[14px] font-semibold text-[#1c2738]">
            Daftar produk
          </p>
          <p className="text-[12px] text-[#768192]">
            {products.length} produk · {categoryCount} kategori
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left">
            <thead>
              <tr className="h-[42px] bg-[#f6f8fb] text-[12px] text-[#768192]">
                <th className="w-[430px] px-[24px] font-normal">Produk</th>
                <th className="w-[180px] px-[12px] font-normal">Kategori</th>
                <th className="w-[180px] px-[12px] font-normal">Harga</th>
                <th className="px-[12px] font-normal">Kuantitas</th>
                {role === "OWNER" && (
                  <th className="w-[90px] px-[24px] text-center font-normal">
                    Aksi
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={role === "OWNER" ? 5 : 4}
                    className="px-[24px] py-10 text-center text-[13px] text-[#768192]"
                  >
                    Tidak ada produk yang cocok dengan pencarian.
                  </td>
                </tr>
              ) : (
                filtered.map((product) => (
                  <tr
                    key={product.id}
                    className="h-[72px] border-b border-[#e7ebf1] last:border-b-0"
                  >
                    <td className="px-[24px]">
                      <div className="flex items-center gap-[14px]">
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="h-[48px] w-[48px] shrink-0 rounded-[8px] object-cover"
                        />
                        <div className="flex flex-col gap-[4px]">
                          <p className="text-[13px] font-semibold text-[#1c2738]">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-[#768192]">
                            {product.sku}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-[12px] text-[13px] text-[#536174]">
                      {product.category}
                    </td>
                    <td className="px-[12px] text-[13px] font-medium text-[#1c2738]">
                      {formatRupiah(product.price)}
                    </td>
                    <td className="px-[12px]">
                      <span className="text-[13px] text-[#1c2738]">
                        {product.stock}
                      </span>
                    </td>
                    {role === "OWNER" && (
                      <td className="px-[24px] text-center">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="inline-flex cursor-pointer items-center justify-center rounded-[8px] p-2 transition hover:bg-[#f6f8fb]"
                          aria-label={`Ubah ${product.name}`}
                        >
                          <img
                            src="/assets/icons/square-pen-muted.svg"
                            alt=""
                            className="h-[18px] w-[18px]"
                          />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-[#e7ebf1] px-[24px] py-[16px]">
          <p className="text-[12px] text-[#768192]">
            Menampilkan {filtered.length} dari {products.length} produk
          </p>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Ubah Produk" : "Tambah Produk Baru"}
        subtitle={
          editing
            ? `Perbarui detail untuk ${editing.name}`
            : "Tambahkan menu baru ke katalog Kasir Skuy"
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[#1c2738]">
                Kode Produk (SKU)
              </label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full rounded-[8px] border border-[#e7ebf1] px-3 py-2.5 text-[13px] focus:border-[var(--app-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[#1c2738]">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ProductCategory)
                }
                className="w-full rounded-[8px] border border-[#e7ebf1] bg-white px-3 py-2.5 text-[13px] focus:border-[var(--app-primary)] focus:outline-none"
              >
                <option value="Frame">Frame</option>
                <option value="Lensa">Lensa</option>
                <option value="Softlens">Softlens</option>
                <option value="Aksesori">Aksesori</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[#1c2738]">
              Nama Produk
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Caramel Macchiato"
              className="w-full rounded-[8px] border border-[#e7ebf1] px-3 py-2.5 text-[13px] focus:border-[var(--app-primary)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[#1c2738]">
                Harga (Rp)
              </label>
              <input
                type="number"
                min={500}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-[8px] border border-[#e7ebf1] px-3 py-2.5 text-[13px] focus:border-[var(--app-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[#1c2738]">
                Kuantitas
              </label>
              <input
                type="number"
                min={0}
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full rounded-[8px] border border-[#e7ebf1] px-3 py-2.5 text-[13px] focus:border-[var(--app-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[#1c2738]">
                Varian Bawaan
              </label>
              <input
                type="text"
                value={defaultVariant}
                onChange={(e) => setDefaultVariant(e.target.value)}
                className="w-full rounded-[8px] border border-[#e7ebf1] px-3 py-2.5 text-[13px] focus:border-[var(--app-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[#1c2738]">
              Foto Produk
            </label>
            <div className="mb-3 flex items-center gap-3">
              <img
                src={imageUrl}
                alt="Preview produk"
                className="h-[64px] w-[64px] rounded-[8px] border border-[#e7ebf1] object-cover"
              />
              <label className="cursor-pointer rounded-[8px] border border-[#e7ebf1] bg-white px-3 py-2.5 text-[12px] font-medium text-[#536174] hover:bg-[#f6f8fb]">
                Pilih foto manual
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              {PRODUCT_IMAGE_PRESETS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setImageUrl(preset.url)}
                  className={`flex cursor-pointer items-center gap-2 rounded-[8px] border p-1.5 text-[11px] ${
                    imageUrl === preset.url
                      ? "border-[var(--app-primary)] bg-[#edf3ff] text-[var(--app-primary)]"
                      : "border-[#e7ebf1] bg-white text-[#536174]"
                  }`}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    className="h-[26px] w-[26px] rounded-[5px] object-cover"
                  />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-[8px] border border-[#fecaca] bg-[#fef2f2] p-3 text-[12px] text-[#dc2626]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            {editing ? (
              <button
                type="button"
                disabled={saving}
                onClick={handleArchiveProduct}
                className="cursor-pointer rounded-[8px] border border-[#fecaca] bg-[#fef2f2] px-4 py-2.5 text-[13px] font-semibold text-[#dc2626]"
              >
                Nonaktifkan
              </button>
            ) : (
              <div />
            )}

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="cursor-pointer rounded-[8px] border border-[#e7ebf1] px-4 py-2.5 text-[13px] font-semibold text-[#536174]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="cursor-pointer rounded-[8px] bg-[var(--app-primary)] px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-[var(--app-primary-hover)]"
              >
                {saving ? "Menyimpan..." : "Simpan produk"}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
