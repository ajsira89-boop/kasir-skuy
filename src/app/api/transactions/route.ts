import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { calculateOrderTotals } from "@/lib/format";
import { checkoutSchema } from "@/lib/validation";
import { createMidtransTransaction } from "@/lib/payment";
import { getMidtransCredentials } from "@/lib/payment-config";
import {
  generateNextInvoiceNumber,
  toTransactionDTO,
} from "@/lib/transaction-service";

export async function GET(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  const paymentMethod = (searchParams.get("paymentMethod") || "").trim();
  const status = (searchParams.get("status") || "").trim();
  const dateScope = (searchParams.get("scope") || "today").trim();
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const pageSize = Math.min(
    50,
    Math.max(1, Number.parseInt(searchParams.get("pageSize") || "10", 10) || 10)
  );

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const where = {
    ...(dateScope === "today" ? { createdAt: { gte: startOfToday } } : {}),
    ...(paymentMethod && paymentMethod !== "ALL" ? { paymentMethod } : {}),
    ...(status && status !== "ALL" ? { paymentStatus: status } : {}),
    ...(q
      ? {
          OR: [
            { invoiceNumber: { contains: q } },
            { customerName: { contains: q } },
            { midtransOrderId: { contains: q } },
          ],
        }
      : {}),
  };

  const [totalCount, transactions, todaySettled] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      include: {
        items: true,
        paymentLogs: { orderBy: { createdAt: "desc" } },
        cashier: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.transaction.findMany({
      where: {
        createdAt: { gte: startOfToday },
        paymentStatus: "SETTLEMENT",
      },
      select: {
        total: true,
        paymentMethod: true,
      },
    }),
  ]);

  const todaySales = todaySettled.reduce((sum, t) => sum + t.total, 0);
  const uniqueMethods = Array.from(
    new Set(
      todaySettled.map((t) => (t.paymentMethod === "TUNAI" ? "Tunai" : "QRIS / Digital"))
    )
  );

  return NextResponse.json({
    transactions: transactions.map(toTransactionDTO),
    pagination: {
      page,
      pageSize,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    },
    summary: {
      settledCount: todaySettled.length,
      totalSales: todaySales,
      methodsLabel: uniqueMethods.length > 0 ? uniqueMethods.join(" & ") : "QRIS & Tunai",
    },
  });
}

export async function POST(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data transaksi tidak valid" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const settings = await prisma.storeSettings.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    });

    // Fetch authoritative product prices & validate stock
    const productIds = Array.from(new Set(input.items.map((i) => i.productId)));
    const dbProducts = await prisma.product.findMany({
      where: { id: { in: productIds }, isActive: true },
    });

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));
    const resolvedItems: {
      productId: string;
      productName: string;
      variant: string;
      unitPrice: number;
      quantity: number;
      totalPrice: number;
    }[] = [];

    for (const reqItem of input.items) {
      const prod = productMap.get(reqItem.productId);
      if (!prod) {
        return NextResponse.json(
          { error: "Salah satu produk tidak ditemukan atau nonaktif" },
          { status: 404 }
        );
      }
      if (prod.stock < reqItem.quantity) {
        return NextResponse.json(
          {
            error: `Stok "${prod.name}" tidak mencukupi (tersisa ${prod.stock})`,
          },
          { status: 409 }
        );
      }
      resolvedItems.push({
        productId: prod.id,
        productName: prod.name,
        variant: reqItem.variant || prod.defaultVariant,
        unitPrice: prod.price,
        quantity: reqItem.quantity,
        totalPrice: prod.price * reqItem.quantity,
      });
    }

    const calc = calculateOrderTotals(resolvedItems, input.discount, settings.taxRate);
    if (calc.total <= 0) {
      return NextResponse.json(
        { error: "Total pembayaran harus lebih besar dari Rp0" },
        { status: 400 }
      );
    }

    const invoiceNumber = await generateNextInvoiceNumber();

    // Cash payment: immediate atomic settlement + stock decrement
    if (input.paymentMethod === "TUNAI") {
      const cashReceived = input.cashReceived ?? calc.total;
      if (cashReceived < calc.total) {
        return NextResponse.json(
          { error: "Nominal tunai diterima kurang dari total pembayaran" },
          { status: 400 }
        );
      }

      const changeAmount = cashReceived - calc.total;
      const now = new Date();

      const created = await prisma.$transaction(async (db) => {
        for (const item of resolvedItems) {
          await db.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: item.quantity } },
          });
        }

        return db.transaction.create({
          data: {
            invoiceNumber,
            customerName: input.customerName,
            orderType: input.orderType,
            note: input.note || null,
            subtotal: calc.subtotal,
            discount: calc.discount,
            taxAmount: calc.taxAmount,
            total: calc.total,
            paymentMethod: "TUNAI",
            paymentChannel: "cash",
            paymentStatus: "SETTLEMENT",
            cashReceived,
            changeAmount,
            paidAt: now,
            cashierId: session.id,
            items: { create: resolvedItems },
            paymentLogs: {
              create: {
                provider: "CASH",
                event: "SETTLEMENT",
                externalStatus: "settlement",
                rawPayload: JSON.stringify({
                  payment_type: "cash",
                  cash_received: cashReceived,
                  change_amount: changeAmount,
                  gross_amount: calc.total,
                }),
              },
            },
          },
          include: {
            items: true,
            paymentLogs: true,
            cashier: { select: { name: true } },
          },
        });
      });

      return NextResponse.json(
        {
          transaction: toTransactionDTO(created),
          gatewayMode: "CASH",
        },
        { status: 201 }
      );
    }

    // Midtrans Digital Payment (QRIS / Snap / Virtual Account / E-Wallet)
    const midtransOrderId = `KS-${invoiceNumber.replace("#", "")}-${Date.now()}`;
    const midtransItems = [
      ...resolvedItems.map((i) => ({
        id: i.productId.slice(0, 48),
        name: `${i.productName} (${i.variant})`,
        price: i.unitPrice,
        quantity: i.quantity,
      })),
      ...(calc.taxAmount > 0
        ? [
            {
              id: "TAX",
              name: `Pajak (${settings.taxRate}%)`,
              price: calc.taxAmount,
              quantity: 1,
            },
          ]
        : []),
      ...(calc.discount > 0
        ? [
            {
              id: "DISCOUNT",
              name: "Diskon Pesanan",
              price: -calc.discount,
              quantity: 1,
            },
          ]
        : []),
    ];

    const chargeResult = await createMidtransTransaction(
      {
        orderId: midtransOrderId,
        invoiceNumber,
        grossAmount: calc.total,
        customerName: input.customerName,
        customerEmail: settings.email,
        customerPhone: settings.phone,
        paymentMethod: input.paymentMethod,
        vaBank: input.vaBank,
        ewalletType: input.ewalletType,
        items: midtransItems,
      },
      await getMidtransCredentials()
    );

    const created = await prisma.transaction.create({
      data: {
        invoiceNumber,
        midtransOrderId,
        customerName: input.customerName,
        orderType: input.orderType,
        note: input.note || null,
        subtotal: calc.subtotal,
        discount: calc.discount,
        taxAmount: calc.taxAmount,
        total: calc.total,
        paymentMethod: input.paymentMethod,
        paymentChannel: chargeResult.paymentChannel,
        paymentStatus: "PENDING",
        snapToken: chargeResult.snapToken ?? null,
        snapRedirectUrl: chargeResult.snapRedirectUrl ?? null,
        qrisString: chargeResult.qrisString ?? null,
        qrisUrl: chargeResult.qrisUrl ?? null,
        vaNumber: chargeResult.vaNumber ?? null,
        vaBank: chargeResult.vaBank ?? null,
        cashierId: session.id,
        items: { create: resolvedItems },
        paymentLogs: {
          create: {
            provider: "MIDTRANS",
            event: "CHARGE_CREATED",
            externalStatus: "pending",
            rawPayload: JSON.stringify(chargeResult.rawResponse),
          },
        },
      },
      include: {
        items: true,
        paymentLogs: true,
        cashier: { select: { name: true } },
      },
    });

    return NextResponse.json(
      {
        transaction: toTransactionDTO(created),
        gatewayMode: chargeResult.mode,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Checkout error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal membuat transaksi pembayaran",
      },
      { status: 500 }
    );
  }
}
