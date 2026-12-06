import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { toTransactionDTO } from "@/lib/transaction-service";
import type { DashboardSummary, SalesChartPoint, TopProductMetric } from "@/types/pos";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [todaySettled, totalCatalogProducts, products, recentTx] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        createdAt: { gte: startOfToday },
        paymentStatus: "SETTLEMENT",
      },
      include: { items: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.product.count({ where: { isActive: true } }),
    prisma.product.findMany({ where: { isActive: true } }),
    prisma.transaction.findMany({
      where: { createdAt: { gte: startOfToday } },
      include: {
        items: true,
        paymentLogs: true,
        cashier: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  const productLookup = new Map(products.map((p) => [p.id, p]));

  const todaySales = todaySettled.reduce((sum, tx) => sum + tx.total, 0);
  const todayTransactionsCount = todaySettled.length;
  let todayItemsSold = 0;

  // Build hourly buckets 08.00 .. 13.00 (or up to latest hour today)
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

  // Keep 6 clean bars matching the dashboard layout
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

  const hourlySales: SalesChartPoint[] = sortedHours.map(([hr, amt]) => {
    const label = `${String(hr).padStart(2, "0")}.00`;
    return {
      label,
      amount: amt,
      isPeak: amt > 0 && amt === peakHourAmount,
    };
  });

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

  const summary: DashboardSummary = {
    todaySales,
    todayTransactionsCount,
    todayItemsSold,
    totalCatalogProducts,
    hourlySales,
    peakHourLabel,
    peakHourAmount,
    topProducts,
    recentTransactions: recentTx.map(toTransactionDTO),
  };

  return NextResponse.json(summary);
}
