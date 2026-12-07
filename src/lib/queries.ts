import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { formatPaymentMethodLabel } from "@/lib/format";
import { parseNavigationConfig } from "@/lib/appearance";
import type {
  DashboardSummary,
  PaymentMethodType,
  PaymentStatusType,
  ProductCategory,
  ProductDTO,
  ReportSummary,
  SalesChartPoint,
  StoreSettingsDTO,
  TopProductMetric,
} from "@/types/pos";

export const getStoreSettings = cache(async (): Promise<StoreSettingsDTO> => {
  const s =
    (await prisma.storeSettings.findUnique({ where: { id: "default" } })) ??
    (await prisma.storeSettings.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    }));

  return {
    id: s.id,
    storeName: s.storeName,
    branchName: s.branchName,
    address: s.address,
    phone: s.phone,
    email: s.email,
    receiptMessage: s.receiptMessage,
    currency: s.currency,
    taxRate: s.taxRate,
    autoPrintReceipt: s.autoPrintReceipt,
    showProductStock: s.showProductStock,
    soundNotification: s.soundNotification,
    brandLogoUrl: s.brandLogoUrl,
    primaryColor: s.primaryColor,
    navigationConfig: parseNavigationConfig(s.navigationConfig),
    dashboardTitle: s.dashboardTitle,
    dashboardDescription: s.dashboardDescription,
    productPageTitle: s.productPageTitle,
    productPageDescription: s.productPageDescription,
    productGridColumns: s.productGridColumns,
    updatedAt: s.updatedAt.toISOString(),
  };
});

export async function getActiveProducts(): Promise<ProductDTO[]> {
  const rows = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { sku: "asc" },
  });

  return rows.map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    category: p.category as ProductCategory,
    price: p.price,
    stock: p.stock,
    imageUrl: p.imageUrl,
    defaultVariant: p.defaultVariant,
    isActive: p.isActive,
  }));
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [todaySettled, products, recentTx] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        createdAt: { gte: startOfToday },
        paymentStatus: "SETTLEMENT",
      },
      select: {
        createdAt: true,
        total: true,
        items: { select: { productId: true, quantity: true } },
      },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      select: { id: true, name: true, category: true, price: true, imageUrl: true },
    }),
    prisma.transaction.findMany({
      where: { createdAt: { gte: startOfToday } },
      select: {
        id: true,
        invoiceNumber: true,
        createdAt: true,
        total: true,
        paymentMethod: true,
        paymentStatus: true,
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  const productLookup = new Map(products.map((p) => [p.id, p]));
  const todaySales = todaySettled.reduce((sum, tx) => sum + tx.total, 0);
  const todayTransactionsCount = todaySettled.length;
  const totalCatalogProducts = products.length;
  let todayItemsSold = 0;

  const hourBuckets = new Map<number, number>([
    [8, 0],
    [9, 0],
    [10, 0],
    [11, 0],
    [12, 0],
    [13, 0],
  ]);
  const soldByProduct = new Map<string, number>();

  for (const tx of todaySettled) {
    const hour = tx.createdAt.getHours();
    hourBuckets.set(hour, (hourBuckets.get(hour) ?? 0) + tx.total);

    for (const item of tx.items) {
      todayItemsSold += item.quantity;
      soldByProduct.set(
        item.productId,
        (soldByProduct.get(item.productId) ?? 0) + item.quantity
      );
    }
  }

  const sortedHours = Array.from(hourBuckets.entries())
    .sort((a, b) => a[0] - b[0])
    .slice(-6);

  let peakHourAmount = 0;
  let peakHourLabel = "10.00";
  for (const [hr, amt] of sortedHours) {
    if (amt >= peakHourAmount) {
      peakHourAmount = amt;
      peakHourLabel = `${String(hr).padStart(2, "0")}.00`;
    }
  }

  const hourlySales: SalesChartPoint[] = sortedHours.map(([hr, amt]) => ({
    label: `${String(hr).padStart(2, "0")}.00`,
    amount: amt,
    isPeak: amt > 0 && amt === peakHourAmount,
  }));

  const topProducts: TopProductMetric[] = Array.from(soldByProduct.entries())
    .map(([productId, quantitySold]) => {
      const prod = productLookup.get(productId);
      return {
        productId,
        name: prod?.name ?? "Produk",
        category: prod?.category ?? "-",
        price: prod?.price ?? 0,
        imageUrl: prod?.imageUrl ?? "/assets/optics/frame.svg",
        quantitySold,
      };
    })
    .sort((a, b) => b.quantitySold - a.quantitySold)
    .slice(0, 4);

  return {
    todaySales,
    todayTransactionsCount,
    todayItemsSold,
    totalCatalogProducts,
    hourlySales,
    peakHourLabel,
    peakHourAmount,
    topProducts,
    recentTransactions: recentTx.map((tx) => ({
      id: tx.id,
      invoiceNumber: tx.invoiceNumber,
      createdAt: tx.createdAt.toISOString(),
      total: tx.total,
      paymentMethod: tx.paymentMethod as PaymentMethodType,
      paymentStatus: tx.paymentStatus as PaymentStatusType,
    })),
  };
}

export async function getReportSummary(
  period: "today" | "7d" | "month"
): Promise<ReportSummary> {
  const now = new Date();
  const startDate = new Date(now);
  startDate.setHours(0, 0, 0, 0);

  if (period === "7d") {
    startDate.setDate(startDate.getDate() - 6);
  } else if (period === "month") {
    startDate.setDate(1);
  }

  const [transactions, products] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        createdAt: { gte: startDate },
        paymentStatus: "SETTLEMENT",
      },
      include: { items: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.product.findMany({ where: { isActive: true } }),
  ]);

  const productLookup = new Map(products.map((p) => [p.id, p]));
  const totalSales = transactions.reduce((s, t) => s + t.total, 0);
  const totalTransactions = transactions.length;
  const subtotalSum = transactions.reduce((s, t) => s + t.subtotal, 0);
  const discountSum = transactions.reduce((s, t) => s + t.discount, 0);
  const taxSum = transactions.reduce((s, t) => s + t.taxAmount, 0);
  const averageTransaction =
    totalTransactions > 0 ? Math.round(totalSales / totalTransactions) : 0;

  let totalItemsSold = 0;
  const soldByProduct = new Map<string, number>();
  const methodTotals = new Map<string, { count: number; amount: number }>();

  for (const tx of transactions) {
    const methodKey = tx.paymentMethod === "TUNAI" ? "TUNAI" : "QRIS";
    const prev = methodTotals.get(methodKey) ?? { count: 0, amount: 0 };
    methodTotals.set(methodKey, {
      count: prev.count + 1,
      amount: prev.amount + tx.total,
    });

    for (const item of tx.items) {
      totalItemsSold += item.quantity;
      soldByProduct.set(
        item.productId,
        (soldByProduct.get(item.productId) ?? 0) + item.quantity
      );
    }
  }

  let chartPoints: SalesChartPoint[] = [];
  let chartSubtitle = "Per jam";

  if (period === "today") {
    const buckets = new Map<number, number>([
      [8, 0],
      [9, 0],
      [10, 0],
      [11, 0],
      [12, 0],
      [13, 0],
    ]);
    for (const tx of transactions) {
      const hr = tx.createdAt.getHours();
      buckets.set(hr, (buckets.get(hr) ?? 0) + tx.total);
    }
    const entries = Array.from(buckets.entries())
      .sort((a, b) => a[0] - b[0])
      .slice(-6);
    const maxVal = Math.max(0, ...entries.map(([, v]) => v));
    chartPoints = entries.map(([hr, amount]) => ({
      label: `${String(hr).padStart(2, "0")}.00`,
      amount,
      isPeak: amount > 0 && amount === maxVal,
    }));
  } else {
    chartSubtitle =
      period === "7d" ? "Per hari (7 hari)" : "Per hari (bulan ini)";
    const dayMap = new Map<string, number>();
    const daysCount = period === "7d" ? 7 : Math.min(10, now.getDate());
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = `${d.getDate()}/${d.getMonth() + 1}`;
      dayMap.set(key, 0);
    }
    for (const tx of transactions) {
      const key = `${tx.createdAt.getDate()}/${tx.createdAt.getMonth() + 1}`;
      if (dayMap.has(key)) {
        dayMap.set(key, (dayMap.get(key) ?? 0) + tx.total);
      }
    }
    const entries = Array.from(dayMap.entries());
    const maxVal = Math.max(0, ...entries.map(([, v]) => v));
    chartPoints = entries.map(([label, amount]) => ({
      label,
      amount,
      isPeak: amount > 0 && amount === maxVal,
    }));
  }

  let peakLabel = "-";
  let peakAmount = 0;
  for (const pt of chartPoints) {
    if (pt.amount >= peakAmount) {
      peakAmount = pt.amount;
      peakLabel = pt.label;
    }
  }

  const rankedProducts: TopProductMetric[] = Array.from(soldByProduct.entries())
    .map(([productId, quantitySold]) => {
      const prod = productLookup.get(productId);
      return {
        productId,
        name: prod?.name ?? "Produk",
        category: prod?.category ?? "-",
        price: prod?.price ?? 0,
        imageUrl: prod?.imageUrl ?? "/assets/optics/frame.svg",
        quantitySold,
      };
    })
    .sort((a, b) => b.quantitySold - a.quantitySold);

  const topProducts = rankedProducts.slice(0, 5);
  const otherProductsSold = rankedProducts
    .slice(5)
    .reduce((sum, p) => sum + p.quantitySold, 0);

  const paymentBreakdown = ["QRIS", "TUNAI"].map((method) => {
    const stat = methodTotals.get(method) ?? { count: 0, amount: 0 };
    return {
      method,
      label: formatPaymentMethodLabel(method),
      count: stat.count,
      amount: stat.amount,
      percentage: totalSales > 0 ? Math.round((stat.amount / totalSales) * 100) : 0,
    };
  });

  return {
    period,
    totalSales,
    totalTransactions,
    totalItemsSold,
    averageTransaction,
    subtotalSum,
    discountSum,
    taxSum,
    chartTitle: "Grafik penjualan",
    chartSubtitle,
    chartPoints,
    peakLabel,
    peakAmount,
    paymentBreakdown,
    topProducts,
    otherProductsSold,
  };
}
