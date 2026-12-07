import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";

const prisma = new PrismaClient();

function todayAt(hour: number, minute: number, daysOffset = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

async function main() {
  const isProduction = process.env.NODE_ENV === "production";
  const ownerUsername =
    process.env.INITIAL_OWNER_USERNAME?.trim().toLowerCase() ||
    (isProduction ? "" : "owner");
  const ownerEmail =
    process.env.INITIAL_OWNER_EMAIL?.trim().toLowerCase() || "";
  const ownerPassword =
    process.env.INITIAL_OWNER_PASSWORD || (isProduction ? "" : "owner123");
  const ownerName =
    process.env.INITIAL_OWNER_NAME?.trim() ||
    (isProduction ? "Owner" : "Aditya Pratama");

  if (isProduction && (!ownerUsername || !ownerEmail || !ownerPassword)) {
    throw new Error(
      "Set INITIAL_OWNER_USERNAME, INITIAL_OWNER_EMAIL, dan INITIAL_OWNER_PASSWORD sebelum seed production."
    );
  }

  // 1. Seed Users (Owner & Kasir)
  const owner = await prisma.user.upsert({
    where: { username: ownerUsername },
    update: {
      name: ownerName,
      initials: ownerName
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join(""),
      email: ownerEmail || undefined,
      role: "OWNER",
      shiftStart: "08.00",
    },
    create: {
      username: ownerUsername,
      name: ownerName,
      initials: ownerName
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join(""),
      email: ownerEmail || undefined,
      role: "OWNER",
      passwordHash: hashPassword(ownerPassword),
      shiftStart: "08.00",
    },
  });

  const kasir = isProduction
    ? owner
    : await prisma.user.upsert({
        where: { username: "yuliana" },
        update: {
          name: "Yuliana",
          initials: "Y",
          role: "KASIR",
          shiftStart: "08.00",
        },
        create: {
          username: "yuliana",
          name: "Yuliana",
          initials: "Y",
          role: "KASIR",
          passwordHash: hashPassword("kasir123"),
          shiftStart: "08.00",
        },
      });

  // 2. Seed Store Settings
  await prisma.storeSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      storeName: "Drapag Coffee",
      branchName: "Pamulang",
      address: "Jl. Siliwangi No. 24, Pamulang, Tangerang Selatan",
      phone: "0812-3456-7890",
      email: "halo@drapagcoffee.id",
      receiptMessage: "Terima kasih! Sampai jumpa di Drapag Coffee.",
      currency: "Rupiah (IDR)",
      taxRate: 10,
      autoPrintReceipt: true,
      showProductStock: true,
      soundNotification: false,
    },
  });

  // 3. Seed 9 optical shop products (PRD-001 .. PRD-009)
  const productCatalog = [
    {
      sku: "PRD-001",
      name: "Frame Acetate Classic",
      category: "Frame",
      price: 499000,
      stock: 12,
      imageUrl: "/assets/optics/frame.svg",
      defaultVariant: "Hitam · Lensa plano",
    },
    {
      sku: "PRD-002",
      name: "Frame Metal Aster",
      category: "Frame",
      price: 599000,
      stock: 10,
      imageUrl: "/assets/optics/frame.svg",
      defaultVariant: "Silver · Lensa plano",
    },
    {
      sku: "PRD-003",
      name: "Frame Anak Flexi",
      category: "Frame",
      price: 399000,
      stock: 8,
      imageUrl: "/assets/optics/frame.svg",
      defaultVariant: "Biru · Lensa plano",
    },
    {
      sku: "PRD-004",
      name: "Lensa Blue Light Filter",
      category: "Lensa",
      price: 350000,
      stock: 24,
      imageUrl: "/assets/optics/lens.svg",
      defaultVariant: "Minus 0.00 · 1.56",
    },
    {
      sku: "PRD-005",
      name: "Lensa Photochromic",
      category: "Lensa",
      price: 750000,
      stock: 7,
      imageUrl: "/assets/optics/lens.svg",
      defaultVariant: "Minus 1.00 · 1.56",
    },
    {
      sku: "PRD-006",
      name: "Softlens Daily Clear",
      category: "Softlens",
      price: 95000,
      stock: 30,
      imageUrl: "/assets/optics/contact-lens.svg",
      defaultVariant: "Clear · Minus 1.00",
    },
    {
      sku: "PRD-007",
      name: "Softlens Monthly Brown",
      category: "Softlens",
      price: 125000,
      stock: 16,
      imageUrl: "/assets/optics/contact-lens.svg",
      defaultVariant: "Brown · Minus 1.00",
    },
    {
      sku: "PRD-008",
      name: "Cairan Pembersih Lensa",
      category: "Aksesori",
      price: 35000,
      stock: 20,
      imageUrl: "/assets/optics/accessory.svg",
      defaultVariant: "60 ml",
    },
    {
      sku: "PRD-009",
      name: "Hardcase Kacamata",
      category: "Aksesori",
      price: 45000,
      stock: 14,
      imageUrl: "/assets/optics/accessory.svg",
      defaultVariant: "Hitam",
    },
  ];

  const productMap = new Map<string, { id: string; name: string; price: number; defaultVariant: string }>();

  for (const prod of productCatalog) {
    const saved = await prisma.product.upsert({
      where: { sku: prod.sku },
      update: prod,
      create: prod,
    });
    productMap.set(prod.sku, saved);
  }

  // 4. Seed Transactions only if empty (idempotent)
  const existingCount = await prisma.transaction.count();
  if (existingCount === 0) {
    type SeedTxSpec = {
      invoiceNumber: string;
      hour: number;
      minute: number;
      daysOffset?: number;
      method: "QRIS" | "TUNAI";
      items: { sku: string; qty: number }[];
      discount?: number;
    };

    // 23 transaksi hari ini (total Rp1.518.000, 58 item, 14 QRIS Rp968.000 & 9 Tunai Rp550.000)
    // Distribusi per jam:
    // 08.00 = 132.000 | 09.00 = 198.000 | 10.00 = 338.800 | 11.00 = 330.000 | 12.00 = 264.000 | 13.00 = 255.200
    const seedTransactions: SeedTxSpec[] = [
      // Jam 08.00 -> Total Rp132.000 (subtotal 120.000 + pajak 12.000)
      { invoiceNumber: "#TRX-1001", hour: 8, minute: 12, method: "TUNAI", items: [{ sku: "PRD-001", qty: 1 }, { sku: "PRD-006", qty: 1 }] }, // 46k -> 50.6k
      { invoiceNumber: "#TRX-1002", hour: 8, minute: 29, method: "QRIS", items: [{ sku: "PRD-001", qty: 1 }, { sku: "PRD-007", qty: 1 }] }, // 44k -> 48.4k
      { invoiceNumber: "#TRX-1003", hour: 8, minute: 45, method: "QRIS", items: [{ sku: "PRD-004", qty: 1 }] }, // 30k -> 33k

      // Jam 09.00 -> Total Rp198.000 (subtotal 180.000 + pajak 18.000)
      { invoiceNumber: "#TRX-1004", hour: 9, minute: 5, method: "QRIS", items: [{ sku: "PRD-001", qty: 2 }, { sku: "PRD-006", qty: 1 }] }, // 70k -> 77k
      { invoiceNumber: "#TRX-1005", hour: 9, minute: 22, method: "TUNAI", items: [{ sku: "PRD-002", qty: 2 }] }, // 56k -> 61.6k
      { invoiceNumber: "#TRX-1006", hour: 9, minute: 48, method: "QRIS", items: [{ sku: "PRD-001", qty: 1 }, { sku: "PRD-004", qty: 1 }] }, // 54k -> 59.4k

      // Jam 10.00 -> Total Rp338.800 (subtotal 308.000 + pajak 30.800)
      { invoiceNumber: "#TRX-1007", hour: 10, minute: 8, method: "QRIS", items: [{ sku: "PRD-001", qty: 2 }, { sku: "PRD-008", qty: 1 }] }, // 83k -> 91.3k
      { invoiceNumber: "#TRX-1008", hour: 10, minute: 24, method: "TUNAI", items: [{ sku: "PRD-002", qty: 1 }, { sku: "PRD-009", qty: 1 }] }, // 60k -> 66k
      { invoiceNumber: "#TRX-1009", hour: 10, minute: 39, method: "QRIS", items: [{ sku: "PRD-001", qty: 2 }, { sku: "PRD-006", qty: 2 }] }, // 92k -> 101.2k
      { invoiceNumber: "#TRX-1010", hour: 10, minute: 54, method: "TUNAI", items: [{ sku: "PRD-003", qty: 2 }, { sku: "PRD-005", qty: 1 }, { sku: "PRD-001", qty: 1 }], discount: 23000 }, // 96k - 23k = 73k -> 80.3k

      // Jam 11.00 -> Total Rp330.000 (subtotal 300.000 + pajak 30.000)
      { invoiceNumber: "#TRX-1011", hour: 11, minute: 4, method: "QRIS", items: [{ sku: "PRD-002", qty: 1 }, { sku: "PRD-004", qty: 1 }, { sku: "PRD-006", qty: 1 }] }, // 80k -> 88k
      { invoiceNumber: "#TRX-1012", hour: 11, minute: 27, method: "TUNAI", items: [{ sku: "PRD-008", qty: 1 }, { sku: "PRD-003", qty: 1 }] }, // 57k -> 62.7k (wait: adjust so exact sum!)
      { invoiceNumber: "#TRX-1013", hour: 11, minute: 41, method: "QRIS", items: [{ sku: "PRD-001", qty: 1 }, { sku: "PRD-003", qty: 1 }] }, // 46k
      { invoiceNumber: "#TRX-1014", hour: 11, minute: 18, method: "QRIS", items: [{ sku: "PRD-001", qty: 2 }, { sku: "PRD-005", qty: 1 }] }, // 76k -> 83.6k
      { invoiceNumber: "#TRX-1015", hour: 11, minute: 35, method: "TUNAI", items: [{ sku: "PRD-001", qty: 1 }] }, // 24k -> 26.4k
      { invoiceNumber: "#TRX-1016", hour: 11, minute: 52, method: "QRIS", items: [{ sku: "PRD-002", qty: 2 }] }, // 56k -> 61.6k

      // Jam 12.00 -> Total Rp264.000 (subtotal 240.000 + pajak 24.000)
      { invoiceNumber: "#TRX-1017", hour: 12, minute: 8, method: "TUNAI", items: [{ sku: "PRD-001", qty: 1 }, { sku: "PRD-007", qty: 1 }] }, // 44k -> 48.4k
      { invoiceNumber: "#TRX-1018", hour: 12, minute: 24, method: "QRIS", items: [{ sku: "PRD-002", qty: 2 }, { sku: "PRD-009", qty: 1 }] }, // 88k -> 96.8k
      { invoiceNumber: "#TRX-1019", hour: 12, minute: 40, method: "QRIS", items: [{ sku: "PRD-004", qty: 2 }] }, // 60k -> 66k
      { invoiceNumber: "#TRX-1020", hour: 12, minute: 56, method: "TUNAI", items: [{ sku: "PRD-001", qty: 2 }] }, // 48k -> 52.8k

      // Jam 13.00 -> Total Rp255.200 (subtotal 232.000 + pajak 23.200)
      { invoiceNumber: "#TRX-1021", hour: 13, minute: 15, method: "QRIS", items: [{ sku: "PRD-001", qty: 2 }, { sku: "PRD-001", qty: 1 }] }, // 72k -> 79.2k
      { invoiceNumber: "#TRX-1022", hour: 13, minute: 28, method: "TUNAI", items: [{ sku: "PRD-006", qty: 1 }, { sku: "PRD-004", qty: 1 }] }, // 52k -> 57.2k
      { invoiceNumber: "#TRX-1023", hour: 13, minute: 42, method: "QRIS", items: [{ sku: "PRD-001", qty: 1 }, { sku: "PRD-002", qty: 1 }, { sku: "PRD-006", qty: 1 }, { sku: "PRD-007", qty: 2 }], discount: 6000 }, // 114k - 6k = 108k -> 118.8k
    ];

    // Normalize jam 11 subtotal: 80+57+46+76+24+56 = 339k (need 300k, so adjust #TRX-1012 discount 39k)
    seedTransactions[11].discount = 39000;

    // Historical transactions (-2 days & -5 days) for 7-day & monthly reports
    const historical: SeedTxSpec[] = [
      { invoiceNumber: "#TRX-0998", hour: 10, minute: 15, daysOffset: -1, method: "QRIS", items: [{ sku: "PRD-001", qty: 3 }, { sku: "PRD-006", qty: 2 }] },
      { invoiceNumber: "#TRX-0999", hour: 14, minute: 20, daysOffset: -1, method: "TUNAI", items: [{ sku: "PRD-002", qty: 2 }, { sku: "PRD-008", qty: 1 }] },
      { invoiceNumber: "#TRX-0995", hour: 11, minute: 45, daysOffset: -3, method: "QRIS", items: [{ sku: "PRD-004", qty: 2 }, { sku: "PRD-009", qty: 1 }] },
      { invoiceNumber: "#TRX-0990", hour: 16, minute: 10, daysOffset: -8, method: "QRIS", items: [{ sku: "PRD-001", qty: 4 }, { sku: "PRD-007", qty: 2 }] },
    ];

    for (const spec of [...historical, ...seedTransactions]) {
      const createdAt = todayAt(spec.hour, spec.minute, spec.daysOffset ?? 0);
      const resolvedItems = spec.items.map((item) => {
        const prod = productMap.get(item.sku)!;
        return {
          productId: prod.id,
          productName: prod.name,
          variant: prod.defaultVariant,
          unitPrice: prod.price,
          quantity: item.qty,
          totalPrice: prod.price * item.qty,
        };
      });

      const subtotal = resolvedItems.reduce((s, i) => s + i.totalPrice, 0);
      const discount = spec.discount ?? 0;
      const taxable = Math.max(0, subtotal - discount);
      const taxAmount = Math.round(taxable * 0.1);
      const total = taxable + taxAmount;
      const orderId = `KS-${spec.invoiceNumber.replace("#", "")}-${createdAt.getTime()}`;

      await prisma.transaction.create({
        data: {
          invoiceNumber: spec.invoiceNumber,
          midtransOrderId: spec.method === "QRIS" ? orderId : null,
          customerName: "Pelanggan umum",
          orderType: "DINE_IN",
          subtotal,
          discount,
          taxAmount,
          total,
          paymentMethod: spec.method,
          paymentChannel: spec.method === "QRIS" ? "midtrans-qris" : "cash",
          paymentStatus: "SETTLEMENT",
          cashReceived: spec.method === "TUNAI" ? Math.ceil(total / 10000) * 10000 : null,
          changeAmount:
            spec.method === "TUNAI"
              ? Math.ceil(total / 10000) * 10000 - total
              : null,
          paidAt: createdAt,
          createdAt,
          updatedAt: createdAt,
          cashierId: kasir.id,
          items: {
            create: resolvedItems,
          },
          paymentLogs: {
            create: {
              provider: spec.method === "QRIS" ? "MIDTRANS" : "CASH",
              event: "SETTLEMENT",
              externalStatus: "settlement",
              rawPayload: JSON.stringify({
                order_id: orderId,
                payment_type: spec.method === "QRIS" ? "qris" : "cash",
                gross_amount: String(total),
                transaction_status: "settlement",
              }),
              createdAt,
            },
          },
        },
      });
    }
  }

  console.log("Seed Kasir Skuy selesai.");
}

main()
  .catch((e) => {
    console.error("Gagal seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
