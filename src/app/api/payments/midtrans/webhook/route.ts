import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  mapMidtransStatus,
  verifyMidtransSignature,
  type MidtransNotificationPayload,
} from "@/lib/payment";
import { applyTransactionPaymentUpdate } from "@/lib/transaction-service";
import { getMidtransCredentials } from "@/lib/payment-config";

/**
 * Midtrans HTTP Payment Notification Webhook
 * URL to configure in Midtrans Dashboard: https://<your-domain>/api/payments/midtrans/webhook
 */
export async function POST(request: NextRequest) {
  try {
    const payload = (await request.json()) as MidtransNotificationPayload;

    if (!payload?.order_id || !payload?.transaction_status) {
      return NextResponse.json(
        { error: "Payload notifikasi Midtrans tidak lengkap" },
        { status: 400 }
      );
    }

    // Verify SHA-512 signature whenever MIDTRANS_SERVER_KEY is configured
    const credentials = await getMidtransCredentials();
    const hasServerKey = Boolean(credentials.serverKey);
    if (hasServerKey) {
      const valid = verifyMidtransSignature(payload, credentials.serverKey);
      if (!valid) {
        return NextResponse.json(
          { error: "Invalid Midtrans signature_key" },
          { status: 401 }
        );
      }
    }

    const tx = await prisma.transaction.findUnique({
      where: { midtransOrderId: payload.order_id },
      select: { id: true, total: true },
    });

    if (!tx) {
      return NextResponse.json(
        { error: `Order ${payload.order_id} tidak ditemukan` },
        { status: 404 }
      );
    }

    const grossAmount = Math.round(Number.parseFloat(payload.gross_amount || "0"));
    if (grossAmount !== tx.total) {
      return NextResponse.json(
        { error: "Gross amount mismatch" },
        { status: 400 }
      );
    }

    const mappedStatus = mapMidtransStatus(
      payload.transaction_status,
      payload.fraud_status
    );

    const updated = await applyTransactionPaymentUpdate({
      transactionId: tx.id,
      nextStatus: mappedStatus,
      provider: "MIDTRANS",
      event: "WEBHOOK_RECEIVED",
      externalStatus: payload.transaction_status,
      rawPayload: payload as unknown as Record<string, unknown>,
    });

    return NextResponse.json({
      ok: true,
      transactionId: updated?.id,
      paymentStatus: updated?.paymentStatus,
    });
  } catch (error) {
    console.error("Midtrans webhook error:", error);
    return NextResponse.json(
      { error: "Gagal memproses webhook Midtrans" },
      { status: 500 }
    );
  }
}
