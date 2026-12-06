import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import {
  fetchMidtransTransactionStatus,
  mapMidtransStatus,
} from "@/lib/payment";
import {
  applyTransactionPaymentUpdate,
  toTransactionDTO,
} from "@/lib/transaction-service";
import { getMidtransCredentials } from "@/lib/payment-config";

export async function GET(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const orderId = new URL(request.url).searchParams.get("orderId");
  if (!orderId) {
    return NextResponse.json({ error: "orderId wajib diisi" }, { status: 400 });
  }

  const tx = await prisma.transaction.findUnique({
    where: { midtransOrderId: orderId },
    include: {
      items: true,
      paymentLogs: { orderBy: { createdAt: "desc" } },
      cashier: { select: { name: true } },
    },
  });

  if (!tx) {
    return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
  }

  if (tx.paymentStatus === "PENDING") {
    const liveStatus = await fetchMidtransTransactionStatus(
      orderId,
      await getMidtransCredentials()
    );
    if (liveStatus) {
      const mapped = mapMidtransStatus(
        liveStatus.transaction_status,
        liveStatus.fraud_status
      );
      if (mapped !== tx.paymentStatus) {
        const updated = await applyTransactionPaymentUpdate({
          transactionId: tx.id,
          nextStatus: mapped,
          provider: "MIDTRANS",
          event: "STATUS_SYNCED",
          externalStatus: liveStatus.transaction_status,
          rawPayload: liveStatus as unknown as Record<string, unknown>,
        });
        return NextResponse.json({ transaction: updated });
      }
    }
  }

  return NextResponse.json({ transaction: toTransactionDTO(tx) });
}
