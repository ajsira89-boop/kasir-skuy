"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/Modal";
import { CheckoutPaymentModal } from "@/components/kasir/CheckoutPaymentModal";
import { ReceiptModal } from "@/components/kasir/ReceiptModal";
import { calculateOrderTotals, formatRupiah } from "@/lib/format";
import type {
  CartItem,
  OrderType,
  ProductCategory,
  ProductDTO,
  StoreSettingsDTO,
  TransactionDTO,
} from "@/types/pos";

interface PosWorkspaceProps {
  initialProducts: ProductDTO[];
  settings: StoreSettingsDTO;
  nextInvoiceNumber: string;
}

const CATEGORIES: ("Semua produk" | ProductCategory)[] = [
  "Semua produk",
  "Frame",
  "Lensa",
  "Softlens",
  "Aksesori",
];

export function PosWorkspace({
  initialProducts,
  settings,
  nextInvoiceNumber,
}: PosWorkspaceProps) {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<
    "Semua produk" | ProductCategory
  >("Semua produk");
  const [sortBy, setSortBy] = useState<
    "recommended" | "price_asc" | "price_desc" | "name_asc"
  >("recommended");

  const [invoiceNumber, setInvoiceNumber] = useState(nextInvoiceNumber);
  const [customerName, setCustomerName] = useState("Pelanggan umum");
  const [editingCustomer, setEditingCustomer] = useState(false);
  const [orderType, setOrderType] = useState<OrderType>("DINE_IN");

  // Preload realistic cart items like Figma or empty? Starting with empty OR quick add:
  // Let's start clean with empty cart? Wait: in Figma Kasir screen, there are 4 items in cart, OR starting empty is standard for POS.
  // Actually starting with empty cart is cleaner for real usage, OR having a 1-click "Isi Contoh Pesanan" button when empty? Yes! Clean empty state + 1-click sample order + instant click-to-add products!
  const [cart, setCart] = useState<CartItem[]>([]);
  const [note, setNote] = useState("");
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [discountDraft, setDiscountDraft] = useState("0");

  const [editingVariantItem, setEditingVariantItem] = useState<CartItem | null>(
    null
  );
  const [variantDraft, setVariantDraft] = useState("");

  const [showBarcodeModal, setShowBarcodeModal] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodeError, setBarcodeError] = useState<string | null>(null);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [completedReceipt, setCompletedReceipt] =
    useState<TransactionDTO | null>(null);

  // Ctrl+K / Cmd+K focuses product search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      const catOk =
        activeCategory === "Semua produk" || p.category === activeCategory;
      const searchOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return catOk && searchOk;
    });

    if (sortBy === "price_asc") {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === "price_desc") {
      return [...list].sort((a, b) => b.price - a.price);
    }
    if (sortBy === "name_asc") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [products, search, activeCategory, sortBy]);

  const totals = useMemo(
    () => calculateOrderTotals(cart, discount, settings.taxRate),
    [cart, discount, settings.taxRate]
  );

  function addToCart(product: ProductDTO) {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          category: product.category,
          variant: product.defaultVariant,
          unitPrice: product.price,
          quantity: 1,
          stock: product.stock,
          imageUrl: product.imageUrl,
        },
      ];
    });
  }

  function updateQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          if (nextQty > item.stock) return item;
          return { ...item, quantity: nextQty };
        })
        .filter((x): x is CartItem => x !== null)
    );
  }

  function removeItem(productId: string) {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }

  function clearCart() {
    setCart([]);
    setDiscount(0);
    setNote("");
    setShowNoteInput(false);
    setCustomerName("Pelanggan umum");
  }

  function handleBarcodeScan(e: React.FormEvent) {
    e.preventDefault();
    setBarcodeError(null);
    const q = barcodeInput.trim().toLowerCase();
    const match = products.find(
      (p) => p.sku.toLowerCase() === q || p.name.toLowerCase() === q
    );
    if (!match) {
      setBarcodeError(`Produk dengan kode "${barcodeInput}" tidak ditemukan.`);
      return;
    }
    addToCart(match);
    setBarcodeInput("");
    setShowBarcodeModal(false);
  }

  async function refreshProductsAfterCheckout() {
    try {
      const res = await fetch("/api/products");
      if (res.ok) {
        const data = (await res.json()) as { products: ProductDTO[] };
        setProducts(data.products);
      }
    } catch {
      // ignore
    }
  }

  function handlePaymentCompleted(tx: TransactionDTO) {
    setCheckoutOpen(false);
    setCompletedReceipt(tx);
    clearCart();
    // Increment local invoice preview
    const match = tx.invoiceNumber.match(/(\d+)$/);
    if (match) {
      setInvoiceNumber(`#TRX-${Number.parseInt(match[1], 10) + 1}`);
    }
    refreshProductsAfterCheckout();
    router.refresh();
  }

  return (
    <div className="optical-pos flex min-h-[calc(100vh-88px)] flex-col bg-[#f7f8f6] xl:flex-row">
      {/* Left: Product Catalog */}
      <section className="flex flex-1 flex-col gap-[16px] p-[20px] lg:p-[24px]">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-[3px]">
            <div className="mb-[2px] flex items-center gap-[7px]">
              <img
                src="/assets/optics/eyeglasses.svg"
                alt=""
                className="h-[18px] w-[25px]"
              />
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--app-primary)]">
                Toko optik
              </span>
            </div>
            <h1 className="text-[26px] font-bold leading-tight text-[#183239]">
              Kasir Optik
            </h1>
            <p className="text-[12px] text-[#718087]">
              Cari frame, lensa, dan kebutuhan penglihatan pelanggan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setBarcodeError(null);
              setShowBarcodeModal(true);
            }}
            title="Scan / Input SKU"
            className="flex h-[42px] cursor-pointer items-center justify-center gap-[8px] rounded-[10px] border border-[#e1e8e5] bg-white px-[12px] text-[12px] font-semibold text-[#31545a] transition hover:bg-[#f1f6f3]"
          >
            <img
              src="/assets/icons/scan-barcode.svg"
              alt=""
              className="h-[18px] w-[18px]"
            />
            <span className="hidden sm:inline">Scan SKU</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="flex h-[48px] items-center gap-[10px] rounded-[12px] border border-[#e1e8e5] bg-white px-[14px] shadow-[0_4px_16px_rgba(27,63,59,0.03)] focus-within:border-[var(--app-primary)]">
          <img
            src="/assets/icons/search.svg"
            alt=""
            className="h-[19px] w-[19px] shrink-0"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari frame, lensa, merek, atau SKU..."
            className="w-full bg-transparent text-[13px] text-[#1c2738] placeholder:text-[#768192] focus:outline-none"
          />
          <span className="hidden shrink-0 rounded-[4px] border border-[#e1e8e5] bg-[#f5f7f5] px-[6px] py-[2px] text-[11px] text-[#768192] sm:inline">
            Ctrl K
          </span>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-[8px]">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`cursor-pointer rounded-full border px-[16px] py-[9px] text-[12px] transition ${
                  active
                    ? "border-[var(--app-primary)] bg-[var(--app-primary)] font-semibold text-white"
                    : "border-[#e1e8e5] bg-white font-medium text-[#536174] hover:bg-[#f1f6f3]"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Catalog Info & Sort */}
        <div className="flex items-center justify-between">
          <p className="text-[12px] text-[#768192]">
            Menampilkan {filteredProducts.length} produk
          </p>
          <div className="flex items-center gap-[6px]">
            <label htmlFor="sort-select" className="text-[12px] text-[#536174]">
              Urutkan:
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as
                    | "recommended"
                    | "price_asc"
                    | "price_desc"
                    | "name_asc"
                )
              }
              className="cursor-pointer bg-transparent text-[12px] font-medium text-[#1c2738] focus:outline-none"
            >
              <option value="recommended">Rekomendasi</option>
              <option value="price_asc">Harga terendah</option>
              <option value="price_desc">Harga tertinggi</option>
              <option value="name_asc">Nama A–Z</option>
            </select>
          </div>
        </div>

        {/* Product Grid */}
        <div
          className="pos-product-grid grid gap-[16px]"
          style={
            {
              "--product-grid-columns": settings.productGridColumns,
            } as React.CSSProperties
          }
        >
          {filteredProducts.map((product) => {
            const inCart = cart.find((i) => i.productId === product.id);
            const selected = Boolean(inCart);
            const outOfStock = product.stock <= 0;

            return (
              <div
                key={product.id}
                className={`group flex flex-col gap-[10px] rounded-[16px] border bg-white p-[9px] shadow-[0_5px_18px_rgba(27,63,59,0.035)] transition ${
                  selected
                    ? "border-[#9cc7bd] shadow-[0_7px_20px_rgba(34,110,104,0.12)]"
                    : "border-[#e5ebe8] hover:border-[#9cc7bd]"
                } ${outOfStock ? "cursor-not-allowed opacity-60" : ""}`}
              >
                <div className="relative h-[112px] w-full overflow-hidden rounded-[8px]">
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                  />
                  {inCart && (
                    <div className="absolute top-[6px] right-[6px] flex items-center gap-[4px] rounded-[6px] bg-[var(--app-primary)] px-[7px] py-[4px]">
                      <img
                        src="/assets/icons/check.svg"
                        alt=""
                        className="h-[12px] w-[12px]"
                      />
                      <span className="text-[10px] text-white">
                        {inCart.quantity} dipilih
                      </span>
                    </div>
                  )}
                  {settings.showProductStock && (
                    <div
                      className={`absolute bottom-[6px] left-[6px] rounded-[6px] px-[7px] py-[2px] text-[10px] font-medium ${
                        product.stock <= 10
                          ? "bg-[#fff6e7] text-[#a66a16]"
                          : "bg-white/90 text-[#1c2738]"
                      }`}
                    >
                      Tersedia {product.stock}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-[5px] px-[4px] pb-[4px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#edf4f0] px-[8px] py-[3px] text-[10px] font-semibold text-[#42665e]">
                      {product.category}
                    </span>
                    <span className="truncate text-[10px] text-[#88938f]">
                      {product.sku}
                    </span>
                  </div>
                  <p className="truncate text-[13px] font-semibold text-[#1c2738]">
                    {product.name}
                  </p>
                  <div className="flex items-center justify-between">
                    <p className="text-[14px] font-normal text-[var(--app-primary)]">
                      {formatRupiah(product.price)}
                    </p>
                    <div className="flex h-[30px] items-center rounded-[7px] border border-[#e7ebf1]">
                      <button
                        type="button"
                        disabled={!inCart}
                        onClick={() => updateQty(product.id, -1)}
                        className="flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-l-[6px] disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label={`Kurangi ${product.name}`}
                      >
                        <img
                          src="/assets/icons/minus.svg"
                          alt=""
                          className="h-[12px] w-[12px]"
                        />
                      </button>
                      <span
                        className="min-w-[24px] text-center text-[12px] font-semibold text-[#1c2738]"
                        aria-live="polite"
                        aria-label={`Kuantitas ${product.name}: ${inCart?.quantity ?? 0}`}
                      >
                        {inCart?.quantity ?? 0}
                      </span>
                      <button
                        type="button"
                        disabled={outOfStock || (inCart?.quantity ?? 0) >= product.stock}
                        onClick={() => addToCart(product)}
                        className="flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-r-[6px] bg-[#edf3ff] transition hover:bg-[#dce8ff] disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label={`Tambah ${product.name}`}
                      >
                        <img
                          src="/assets/icons/plus.svg"
                          alt=""
                          className="h-[16px] w-[16px]"
                        />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Right: Current Order Panel */}
      <aside className="flex w-full shrink-0 flex-col border-t border-[#e7ebf1] bg-white p-[24px] xl:w-[420px] xl:border-t-0 xl:border-l">
        {/* Header pesanan */}
        <div className="flex items-center justify-between pb-[12px]">
          <div className="flex flex-col gap-[4px]">
            <h2 className="text-[20px] font-bold text-[#183239]">
              Transaksi
            </h2>
            <p className="text-[12px] text-[#768192]">
              {invoiceNumber} · {totals.totalItems} item
            </p>
          </div>
          <button
            type="button"
            onClick={clearCart}
            disabled={cart.length === 0}
            title="Kosongkan keranjang"
            className="flex h-[36px] w-[36px] cursor-pointer items-center justify-center rounded-[8px] border border-[#e7ebf1] bg-white transition hover:bg-[#fef2f2] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <img
              src="/assets/icons/trash-2.svg"
              alt="Hapus keranjang"
              className="h-[18px] w-[18px]"
            />
          </button>
        </div>

        {/* Pelanggan */}
        {editingCustomer ? (
          <div className="flex h-[45px] items-center gap-2 rounded-[8px] border border-[var(--app-primary)] bg-white px-[12px]">
            <input
              type="text"
              autoFocus
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              onBlur={() => {
                if (!customerName.trim()) setCustomerName("Pelanggan umum");
                setEditingCustomer(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (!customerName.trim()) setCustomerName("Pelanggan umum");
                  setEditingCustomer(false);
                }
              }}
              className="w-full text-[12px] font-medium text-[#1c2738] focus:outline-none"
              placeholder="Nama pelanggan..."
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditingCustomer(true)}
            className="flex h-[45px] w-full cursor-pointer items-center gap-[9px] rounded-[8px] border border-[#e7ebf1] bg-[#f6f8fb] px-[12px] text-left transition hover:border-[#bed2ff]"
          >
            <img
              src="/assets/icons/user-round.svg"
              alt=""
              className="h-[17px] w-[17px]"
            />
            <span className="flex-1 truncate text-[12px] font-medium text-[#1c2738]">
              {customerName}
            </span>
            <img
              src="/assets/icons/user-round-plus.svg"
              alt=""
              className="h-[16px] w-[16px]"
            />
          </button>
        )}

        {/* Jenis pesanan */}
        <div className="mt-[8px] flex gap-[4px] rounded-[8px] bg-[#f6f8fb] p-[4px]">
          <button
            type="button"
            onClick={() => setOrderType("DINE_IN")}
            className={`flex h-[32px] flex-1 cursor-pointer items-center justify-center gap-[7px] rounded-[6px] text-[12px] transition ${
              orderType === "DINE_IN"
                ? "bg-white font-semibold text-[var(--app-primary)] shadow-2xs"
                : "text-[#536174]"
            }`}
          >
            <img
              src={
                orderType === "DINE_IN"
                  ? "/assets/icons/utensils.svg"
                  : "/assets/icons/utensils-muted.svg"
              }
              alt=""
              className="h-[14px] w-[14px]"
            />
            <span>Beli di toko</span>
          </button>
          <button
            type="button"
            onClick={() => setOrderType("TAKE_AWAY")}
            className={`flex h-[32px] flex-1 cursor-pointer items-center justify-center gap-[7px] rounded-[6px] text-[12px] transition ${
              orderType === "TAKE_AWAY"
                ? "bg-white font-semibold text-[var(--app-primary)] shadow-2xs"
                : "text-[#536174]"
            }`}
          >
            <img
              src="/assets/icons/shopping-bag-muted.svg"
              alt=""
              className="h-[14px] w-[14px]"
            />
            <span>Ambil nanti</span>
          </button>
        </div>

        {/* Daftar pesanan */}
        <div className="mt-[8px] flex-1 overflow-y-auto">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <div className="flex h-[48px] w-[48px] items-center justify-center rounded-full bg-[#edf3ff]">
                <img
                  src="/assets/optics/eyeglasses.svg"
                  alt=""
                  className="h-[22px] w-[22px]"
                />
              </div>
              <p className="text-[13px] font-semibold text-[#1c2738]">
                Keranjang masih kosong
              </p>
              <p className="max-w-[240px] text-[12px] text-[#768192]">
                Klik kartu produk di sebelah kiri untuk menambahkan ke pesanan.
              </p>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.productId}
                className="flex flex-col gap-[10px] border-b border-[#e7ebf1] py-[10px]"
              >
                <div className="flex items-center gap-[10px]">
                  <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[8px] bg-[#f6f8fb]">
                    <img
                      src="/assets/optics/eyeglasses.svg"
                      alt=""
                      className="h-[19px] w-[19px]"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-[#1c2738]">
                      {item.name}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingVariantItem(item);
                        setVariantDraft(item.variant);
                      }}
                      className="cursor-pointer text-[11px] text-[#768192] hover:text-[var(--app-primary)]"
                    >
                      {item.variant} · Ubah
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.productId)}
                    className="cursor-pointer p-1 hover:opacity-70"
                    aria-label={`Hapus ${item.name}`}
                  >
                    <img
                      src="/assets/icons/x.svg"
                      alt=""
                      className="h-[14px] w-[14px]"
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <p className="text-[12px] text-[#536174]">
                    {formatRupiah(item.unitPrice)}
                  </p>
                  <div className="flex items-center gap-[14px]">
                    <div className="flex h-[28px] items-center rounded-[6px] border border-[#e7ebf1]">
                      <button
                        type="button"
                        onClick={() => updateQty(item.productId, -1)}
                        className="flex h-[28px] w-[28px] cursor-pointer items-center justify-center"
                        aria-label="Kurangi"
                      >
                        <img
                          src="/assets/icons/minus.svg"
                          alt=""
                          className="h-[12px] w-[12px]"
                        />
                      </button>
                      <span className="w-[22px] text-center text-[12px] font-semibold text-[#1c2738]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.productId, 1)}
                        className="flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-[5px] bg-[#edf3ff]"
                        aria-label="Tambah"
                      >
                        <img
                          src="/assets/icons/plus-sm.svg"
                          alt=""
                          className="h-[12px] w-[12px]"
                        />
                      </button>
                    </div>
                    <p className="w-[83px] text-right text-[13px] font-medium text-[#1c2738]">
                      {formatRupiah(item.unitPrice * item.quantity)}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Catatan pesanan */}
        <div className="pt-[13px] pb-[16px]">
          {showNoteInput ? (
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: ukuran resep, preferensi frame..."
              className="w-full rounded-[8px] border border-[#e7ebf1] bg-[#f6f8fb] px-3 py-2 text-[12px] text-[#1c2738] focus:border-[var(--app-primary)] focus:outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => setShowNoteInput(true)}
              className="flex cursor-pointer items-center gap-[7px] text-[12px] font-medium text-[var(--app-primary)] hover:underline"
            >
              <img
                src="/assets/icons/square-pen.svg"
                alt=""
                className="h-[14px] w-[14px]"
              />
              <span>{note ? `Catatan: ${note}` : "Tambah catatan pesanan"}</span>
            </button>
          )}
        </div>

        {/* Ringkasan pembayaran */}
        <div className="flex flex-col gap-[13px] border-t border-[#e7ebf1] pt-[18px]">
          <button
            type="button"
            onClick={() => {
              setDiscountDraft(String(discount));
              setShowDiscountModal(true);
            }}
            className="flex h-[38px] w-full cursor-pointer items-center gap-[8px] rounded-[8px] border border-[#e7ebf1] px-[12px] text-left transition hover:border-[#bed2ff]"
          >
            <img
              src="/assets/icons/ticket-percent.svg"
              alt=""
              className="h-[16px] w-[16px]"
            />
            <span className="flex-1 text-[12px] font-medium text-[var(--app-primary)]">
              {discount > 0
                ? `Diskon aktif: ${formatRupiah(discount)}`
                : "Tambah diskon"}
            </span>
            <img
              src="/assets/icons/chevron-right.svg"
              alt=""
              className="h-[14px] w-[14px]"
            />
          </button>

          <div className="flex justify-between text-[13px]">
            <span className="text-[#536174]">
              Subtotal ({totals.totalItems} item)
            </span>
            <span className="font-medium text-[#1c2738]">
              {formatRupiah(totals.subtotal)}
            </span>
          </div>
          <div className="flex justify-between text-[13px]">
            <span className="text-[#536174]">Diskon</span>
            <span className="font-medium text-[#1c2738]">
              {formatRupiah(totals.discount)}
            </span>
          </div>
          <div className="flex justify-between text-[13px]">
            <span className="text-[#536174]">Pajak ({settings.taxRate}%)</span>
            <span className="font-medium text-[#1c2738]">
              {formatRupiah(totals.taxAmount)}
            </span>
          </div>

          <div className="h-px w-full bg-[#e7ebf1]" />

          <div className="flex items-center justify-between text-[#1c2738]">
            <span className="text-[14px]">Total pembayaran</span>
            <span className="text-[23px] font-bold">
              {formatRupiah(totals.total)}
            </span>
          </div>

          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => setCheckoutOpen(true)}
            className="flex h-[56px] w-full cursor-pointer items-center justify-between rounded-[12px] bg-[var(--app-primary)] px-[18px] text-white transition hover:bg-[var(--app-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="flex items-center gap-[10px] text-[16px]">
              <img
                src="/assets/icons/wallet-white.svg"
                alt=""
                className="h-[20px] w-[20px]"
              />
              <span>Bayar</span>
            </span>
            <span className="flex items-center gap-[12px] text-[15px] font-semibold">
              <span>{formatRupiah(totals.total)}</span>
              <img
                src="/assets/icons/arrow-right.svg"
                alt=""
                className="h-[18px] w-[18px]"
              />
            </span>
          </button>
        </div>
      </aside>

      {/* Barcode Quick Input Modal */}
      <Modal
        open={showBarcodeModal}
        onClose={() => setShowBarcodeModal(false)}
        title="Scan / Input Kode Produk"
        subtitle="Masukkan SKU untuk langsung menambahkan produk ke keranjang"
        maxWidthClass="max-w-[400px]"
      >
        <form onSubmit={handleBarcodeScan} className="space-y-4">
          <input
            type="text"
            autoFocus
            value={barcodeInput}
            onChange={(e) => setBarcodeInput(e.target.value)}
            placeholder="Contoh: PRD-001"
            className="w-full rounded-[8px] border border-[#e7ebf1] px-3.5 py-2.5 text-[14px] text-[#1c2738] focus:border-[var(--app-primary)] focus:outline-none"
          />
          {barcodeError && (
            <p className="text-[12px] text-[#dc2626]">{barcodeError}</p>
          )}
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setShowBarcodeModal(false)}
              className="flex-1 cursor-pointer rounded-[8px] border border-[#e7ebf1] py-2.5 text-[13px] font-semibold text-[#536174]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 cursor-pointer rounded-[8px] bg-[var(--app-primary)] py-2.5 text-[13px] font-semibold text-white"
            >
              Tambahkan
            </button>
          </div>
        </form>
      </Modal>

      {/* Discount Modal */}
      <Modal
        open={showDiscountModal}
        onClose={() => setShowDiscountModal(false)}
        title="Atur Diskon Pesanan"
        subtitle={`Maksimal diskon sebesar subtotal (${formatRupiah(totals.subtotal)})`}
        maxWidthClass="max-w-[400px]"
      >
        <div className="space-y-4">
          <input
            type="number"
            min={0}
            max={totals.subtotal}
            value={discountDraft}
            onChange={(e) => setDiscountDraft(e.target.value)}
            className="w-full rounded-[8px] border border-[#e7ebf1] px-3.5 py-2.5 text-[14px] text-[#1c2738] focus:border-[var(--app-primary)] focus:outline-none"
          />
          <div className="flex gap-2">
            {Array.from(
              new Set([0, 5000, 10000, Math.round(totals.subtotal * 0.1)])
            ).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDiscountDraft(String(preset))}
                className="cursor-pointer rounded-[7px] border border-[#e7ebf1] px-2.5 py-1.5 text-[12px] text-[#536174] hover:border-[var(--app-primary)]"
              >
                {preset === 0 ? "Tanpa Diskon" : formatRupiah(preset)}
              </button>
            ))}
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setShowDiscountModal(false)}
              className="flex-1 cursor-pointer rounded-[8px] border border-[#e7ebf1] py-2.5 text-[13px] font-semibold text-[#536174]"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                setDiscount(Math.max(0, Number(discountDraft) || 0));
                setShowDiscountModal(false);
              }}
              className="flex-1 cursor-pointer rounded-[8px] bg-[var(--app-primary)] py-2.5 text-[13px] font-semibold text-white"
            >
              Terapkan
            </button>
          </div>
        </div>
      </Modal>

      {/* Variant Editor Modal */}
      <Modal
        open={Boolean(editingVariantItem)}
        onClose={() => setEditingVariantItem(null)}
        title="Ubah Varian Produk"
        subtitle={editingVariantItem?.name}
        maxWidthClass="max-w-[400px]"
      >
        <div className="space-y-4">
          <input
            type="text"
            value={variantDraft}
            onChange={(e) => setVariantDraft(e.target.value)}
            className="w-full rounded-[8px] border border-[#e7ebf1] px-3.5 py-2.5 text-[14px] text-[#1c2738] focus:border-[var(--app-primary)] focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            {["Dingin · Normal", "Dingin · Less Sugar", "Panas · Normal", "Original"].map(
              (v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVariantDraft(v)}
                  className="cursor-pointer rounded-[7px] border border-[#e7ebf1] px-2.5 py-1.5 text-[12px] text-[#536174] hover:border-[var(--app-primary)]"
                >
                  {v}
                </button>
              )
            )}
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setEditingVariantItem(null)}
              className="flex-1 cursor-pointer rounded-[8px] border border-[#e7ebf1] py-2.5 text-[13px] font-semibold text-[#536174]"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                if (editingVariantItem) {
                  setCart((prev) =>
                    prev.map((i) =>
                      i.productId === editingVariantItem.productId
                        ? { ...i, variant: variantDraft.trim() || "Original" }
                        : i
                    )
                  );
                }
                setEditingVariantItem(null);
              }}
              className="flex-1 cursor-pointer rounded-[8px] bg-[var(--app-primary)] py-2.5 text-[13px] font-semibold text-white"
            >
              Simpan
            </button>
          </div>
        </div>
      </Modal>

      {/* Midtrans & Tunai Checkout Modal */}
      <CheckoutPaymentModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        items={cart}
        customerName={customerName}
        orderType={orderType}
        note={note}
        discount={totals.discount}
        subtotal={totals.subtotal}
        taxAmount={totals.taxAmount}
        total={totals.total}
        onCompleted={handlePaymentCompleted}
      />

      {/* Digital Receipt Modal */}
      <ReceiptModal
        open={Boolean(completedReceipt)}
        onClose={() => setCompletedReceipt(null)}
        transaction={completedReceipt}
        settings={settings}
      />
    </div>
  );
}
