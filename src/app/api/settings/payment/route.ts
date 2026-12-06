import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { encryptPaymentCredential } from "@/lib/payment-config";
import { paymentGatewayUpdateSchema } from "@/lib/validation";

async function requireOwner() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return null;
}

export async function GET() {
  const denied = await requireOwner();
  if (denied) return denied;

  const settings = await prisma.storeSettings.findUnique({
    where: { id: "default" },
    select: {
      midtransServerKeyEncrypted: true,
      midtransClientKeyEncrypted: true,
      midtransIsProduction: true,
      midtransConfigManaged: true,
    },
  });

  return NextResponse.json({
    serverKeyConfigured:
      Boolean(settings?.midtransServerKeyEncrypted) ||
      Boolean((process.env.MIDTRANS_SERVER_KEY || "").trim()),
    clientKeyConfigured:
      Boolean(settings?.midtransClientKeyEncrypted) ||
      Boolean((process.env.MIDTRANS_CLIENT_KEY || "").trim()),
    isProduction: settings?.midtransConfigManaged
      ? settings?.midtransIsProduction ?? false
      : process.env.MIDTRANS_IS_PRODUCTION === "true",
  });
}

export async function PUT(request: NextRequest) {
  const denied = await requireOwner();
  if (denied) return denied;

  try {
    const parsed = paymentGatewayUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Konfigurasi Midtrans tidak valid" },
        { status: 400 }
      );
    }

    const current = await prisma.storeSettings.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
      select: {
        midtransServerKeyEncrypted: true,
        midtransClientKeyEncrypted: true,
      },
    });

    const serverKeyEncrypted = parsed.data.clearStoredKeys
      ? ""
      : parsed.data.serverKey
        ? encryptPaymentCredential(parsed.data.serverKey)
        : current.midtransServerKeyEncrypted;
    const clientKeyEncrypted = parsed.data.clearStoredKeys
      ? ""
      : parsed.data.clientKey
        ? encryptPaymentCredential(parsed.data.clientKey)
        : current.midtransClientKeyEncrypted;

    const updated = await prisma.storeSettings.update({
      where: { id: "default" },
      data: {
        midtransServerKeyEncrypted: serverKeyEncrypted,
        midtransClientKeyEncrypted: clientKeyEncrypted,
        midtransIsProduction: parsed.data.isProduction,
        midtransConfigManaged: !parsed.data.clearStoredKeys,
      },
      select: {
        midtransServerKeyEncrypted: true,
        midtransClientKeyEncrypted: true,
        midtransIsProduction: true,
      },
    });

    return NextResponse.json({
      serverKeyConfigured: Boolean(updated.midtransServerKeyEncrypted),
      clientKeyConfigured: Boolean(updated.midtransClientKeyEncrypted),
      isProduction: updated.midtransIsProduction,
    });
  } catch (error) {
    console.error("Save Midtrans settings error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan konfigurasi Midtrans. Periksa kunci enkripsi server." },
      { status: 500 }
    );
  }
}
