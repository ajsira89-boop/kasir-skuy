import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { formatPaymentMethodLabel } from "@/lib/format";
import type { ReportSummary, SalesChartPoint, TopProductMetric } from "@/types/pos";

export async function GET(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const periodParam = new URL(request.url).searchParams.get("period");
  const period: "today" | "7d" | "month" =
    periodParam === "7d" || periodParam === "month" ? periodParam : "today";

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

  // Build chart series depending on period
  let chartPoints: SalesChartPoint[] = [];
  let chartTitle = "Grafik penjualan";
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
    chartSubtitle = period === "7d" ? "Per hari (7 hari)" : "Per hari (bulan ini)";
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

  const payload: ReportSummary = {
    period,
    totalSales,
    totalTransactions,
    totalItemsSold,
    averageTransaction,
    subtotalSum,
    discountSum,
    taxSum,
    chartTitle,
    chartSubtitle,
    chartPoints,
    peakLabel,
    peakAmount,
    paymentBreakdown,
    topProducts,
    otherProductsSold,
  };

  return NextResponse.json(payload);
}
