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

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const tx = await prisma.transaction.findUnique({
    where: { id },
    include: {
      items: true,
      paymentLogs: { orderBy: { createdAt: "desc" } },
      cashier: { select: { name: true } },
    },
  });

  if (!tx) {
    return NextResponse.json(
      { error: "Transaksi tidak ditemukan" },
      { status: 404 }
    );
  }

  return NextResponse.json({ transaction: toTransactionDTO(tx) });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      action: "simulate_settlement" | "simulate_expire" | "cancel" | "sync_midtrans";
    };

    const existing = await prisma.transaction.findUnique({
      where: { id },
      include: {
        items: true,
        paymentLogs: true,
        cashier: { select: { name: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Transaksi tidak ditemukan" },
        { status: 404 }
      );
    }

    if (body.action === "sync_midtrans" && existing.midtransOrderId) {
      const credentials = await getMidtransCredentials();
      const liveStatus = await fetchMidtransTransactionStatus(
        existing.midtransOrderId,
        credentials
      );
      if (liveStatus) {
        const mapped = mapMidtransStatus(
          liveStatus.transaction_status,
          liveStatus.fraud_status
        );
        const updated = await applyTransactionPaymentUpdate({
          transactionId: existing.id,
          nextStatus: mapped,
          provider: "MIDTRANS",
          event: "STATUS_SYNCED",
          externalStatus: liveStatus.transaction_status,
          rawPayload: liveStatus as unknown as Record<string, unknown>,
        });
        return NextResponse.json({ transaction: updated });
      }
      return NextResponse.json({ transaction: toTransactionDTO(existing) });
    }

    if (body.action === "simulate_settlement") {
      if ((await getMidtransCredentials()).isProduction) {
        return NextResponse.json(
          { error: "Simulasi tidak diizinkan pada mode Midtrans Production" },
          { status: 403 }
        );
      }

      const updated = await applyTransactionPaymentUpdate({
        transactionId: existing.id,
        nextStatus: "SETTLEMENT",
        provider: "MIDTRANS",
        event: "SANDBOX_SIMULATED",
        externalStatus: "settlement",
        rawPayload: {
          simulator: true,
          order_id: existing.midtransOrderId,
          transaction_status: "settlement",
          gross_amount: String(existing.total),
          settlement_time: new Date().toISOString(),
        },
      });
      return NextResponse.json({ transaction: updated });
    }

    if (body.action === "simulate_expire" || body.action === "cancel") {
      const nextStatus =
        body.action === "simulate_expire" ? "EXPIRED" : "CANCELLED";
      const updated = await applyTransactionPaymentUpdate({
        transactionId: existing.id,
        nextStatus,
        provider: "MIDTRANS",
        event: body.action === "simulate_expire" ? "SANDBOX_EXPIRED" : "CANCELLED",
        externalStatus: nextStatus.toLowerCase(),
        rawPayload: {
          order_id: existing.midtransOrderId,
          transaction_status: nextStatus.toLowerCase(),
        },
      });
      return NextResponse.json({ transaction: updated });
    }

    return NextResponse.json({ error: "Aksi tidak dikenal" }, { status: 400 });
  } catch (error) {
    console.error("Update transaction error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status transaksi" },
      { status: 500 }
    );
  }
}
