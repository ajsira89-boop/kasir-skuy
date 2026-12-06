import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type {
  InternalPaymentStatus,
} from "@/lib/payment";
import type {
  OrderType,
  PaymentMethodType,
  PaymentStatusType,
  TransactionDTO,
} from "@/types/pos";

type TransactionWithRelations = Prisma.TransactionGetPayload<{
  include: {
    items: true;
    paymentLogs: true;
    cashier: { select: { name: true } };
  };
}>;

export function toTransactionDTO(tx: TransactionWithRelations): TransactionDTO {
  return {
    id: tx.id,
    invoiceNumber: tx.invoiceNumber,
    midtransOrderId: tx.midtransOrderId,
    customerName: tx.customerName,
    orderType: tx.orderType as OrderType,
    note: tx.note,
    subtotal: tx.subtotal,
    discount: tx.discount,
    taxAmount: tx.taxAmount,
    total: tx.total,
    paymentMethod: tx.paymentMethod as PaymentMethodType,
    paymentChannel: tx.paymentChannel,
    paymentStatus: tx.paymentStatus as PaymentStatusType,
    cashReceived: tx.cashReceived,
    changeAmount: tx.changeAmount,
    snapToken: tx.snapToken,
    snapRedirectUrl: tx.snapRedirectUrl,
    qrisString: tx.qrisString,
    qrisUrl: tx.qrisUrl,
    vaNumber: tx.vaNumber,
    vaBank: tx.vaBank,
    paidAt: tx.paidAt ? tx.paidAt.toISOString() : null,
    createdAt: tx.createdAt.toISOString(),
    cashierName: tx.cashier?.name ?? null,
    items: tx.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      variant: item.variant,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      totalPrice: item.totalPrice,
    })),
    paymentLogs: tx.paymentLogs.map((log) => ({
      id: log.id,
      provider: log.provider,
      event: log.event,
      externalStatus: log.externalStatus,
      rawPayload: log.rawPayload,
      createdAt: log.createdAt.toISOString(),
    })),
  };
}

/**
 * Generates the next sequential invoice number like #TRX-1024.
 */
export async function generateNextInvoiceNumber(): Promise<string> {
  const latest = await prisma.transaction.findFirst({
    orderBy: { createdAt: "desc" },
    select: { invoiceNumber: true },
  });

  if (!latest) return "#TRX-1001";
  const match = latest.invoiceNumber.match(/(\d+)$/);
  const nextNum = match ? Number.parseInt(match[1], 10) + 1 : 1001;
  return `#TRX-${nextNum}`;
}

/**
 * Idempotently transitions a transaction to a new PaymentStatus.
 * When transitioning into SETTLEMENT for the first time, deducts product stock atomically.
 */
export async function applyTransactionPaymentUpdate(params: {
  transactionId: string;
  nextStatus: InternalPaymentStatus;
  provider: string;
  event: string;
  externalStatus?: string;
  rawPayload: Record<string, unknown>;
}): Promise<TransactionDTO | null> {
  const updated = await prisma.$transaction(async (db) => {
    const current = await db.transaction.findUnique({
      where: { id: params.transactionId },
      include: {
        items: true,
        paymentLogs: true,
        cashier: { select: { name: true } },
      },
    });

    if (!current) return null;

    if (params.nextStatus === "SETTLEMENT") {
      const settlement = await db.transaction.updateMany({
        where: {
          id: current.id,
          paymentStatus: { not: "SETTLEMENT" },
        },
        data: {
          paymentStatus: "SETTLEMENT",
          paidAt: current.paidAt ?? new Date(),
        },
      });

      if (settlement.count > 0) {
        for (const item of current.items) {
          await db.product.update({
            where: { id: item.productId },
            data: {
              stock: {
                decrement: item.quantity,
              },
            },
          });
        }
      }
    } else {
      await db.transaction.updateMany({
        where: {
          id: current.id,
          paymentStatus: { not: "SETTLEMENT" },
        },
        data: { paymentStatus: params.nextStatus },
      });
    }

    const result = await db.transaction.update({
      where: { id: current.id },
      data: {
        paymentLogs: {
          create: {
            provider: params.provider,
            event: params.event,
            externalStatus: params.externalStatus ?? params.nextStatus.toLowerCase(),
            rawPayload: JSON.stringify(params.rawPayload),
          },
        },
      },
      include: {
        items: true,
        paymentLogs: { orderBy: { createdAt: "desc" } },
        cashier: { select: { name: true } },
      },
    });

    return result;
  });

  return updated ? toTransactionDTO(updated) : null;
}
