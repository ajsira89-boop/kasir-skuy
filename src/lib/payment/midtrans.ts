import crypto from "node:crypto";
import type {
  CreateMidtransPaymentInput,
  CreateMidtransPaymentResult,
  InternalPaymentStatus,
  MidtransNotificationPayload,
} from "./types";

interface MidtransConfigOverride {
  serverKey: string;
  clientKey: string;
  isProduction: boolean;
}

function getMidtransConfig(override?: MidtransConfigOverride) {
  const serverKey =
    override?.serverKey ?? (process.env.MIDTRANS_SERVER_KEY || "").trim();
  const clientKey =
    override?.clientKey ?? (process.env.MIDTRANS_CLIENT_KEY || "").trim();
  const isProduction =
    override?.isProduction ?? process.env.MIDTRANS_IS_PRODUCTION === "true";

  const snapBaseUrl = isProduction
    ? "https://app.midtrans.com/snap/v1"
    : "https://app.sandbox.midtrans.com/snap/v1";

  const coreBaseUrl = isProduction
    ? "https://api.midtrans.com/v2"
    : "https://api.sandbox.midtrans.com/v2";

  return {
    serverKey,
    clientKey,
    isProduction,
    snapBaseUrl,
    coreBaseUrl,
    isConfigured: serverKey.length > 0,
  };
}

function getBasicAuthHeader(serverKey: string): string {
  return `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`;
}

/**
 * Verifies Midtrans webhook notification SHA-512 signature:
 * SHA512(order_id + status_code + gross_amount + serverKey)
 */
export function verifyMidtransSignature(
  payload: Pick<
    MidtransNotificationPayload,
    "order_id" | "status_code" | "gross_amount" | "signature_key"
  >,
  serverKeyOverride?: string
): boolean {
  const serverKey = serverKeyOverride ?? (process.env.MIDTRANS_SERVER_KEY || "").trim();
  if (!serverKey || !payload.signature_key) return false;

  const raw = `${payload.order_id}${payload.status_code}${payload.gross_amount}${serverKey}`;
  const expected = crypto.createHash("sha512").update(raw).digest("hex");

  const actualBuf = Buffer.from(payload.signature_key.toLowerCase(), "utf8");
  const expectedBuf = Buffer.from(expected.toLowerCase(), "utf8");
  if (actualBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * Maps Midtrans transaction_status + fraud_status into internal PaymentStatus.
 */
export function mapMidtransStatus(
  transactionStatus: string,
  fraudStatus?: string
): InternalPaymentStatus {
  const status = transactionStatus.toLowerCase();
  const fraud = (fraudStatus || "").toLowerCase();

  if (status === "capture") {
    if (fraud === "challenge") return "PENDING";
    if (fraud === "accept" || fraud === "") return "SETTLEMENT";
    return "FAILED";
  }

  if (status === "settlement") return "SETTLEMENT";
  if (status === "pending") return "PENDING";
  if (status === "expire") return "EXPIRED";
  if (status === "cancel") return "CANCELLED";
  if (status === "deny" || status === "failure") return "FAILED";

  return "PENDING";
}

/**
 * Builds deterministic EMVCo-style QRIS payload for local sandbox/demo mode
 * when MIDTRANS_SERVER_KEY is not configured yet.
 */
function buildDemoQrisPayload(orderId: string, amount: number): string {
  const sanitized = orderId.replace(/[^A-Za-z0-9-]/g, "").slice(0, 24);
  return `00020101021226590014ID.CO.QRIS.WWW01189360091431234567890215${sanitized}520458125303360540${amount}5802ID5913DRAPAG COFFEE6010TANGERANG6304A1B2`;
}

function buildDemoVaNumber(bank: string): string {
  const prefixMap: Record<string, string> = {
    bca: "39010",
    bni: "88088",
    bri: "26215",
    mandiri: "70012",
    permata: "85280",
  };
  const prefix = prefixMap[bank] || "88000";
  const suffix = String(Math.floor(100000000 + Math.random() * 899999999));
  return `${prefix}${suffix}`;
}

export async function createMidtransTransaction(
  input: CreateMidtransPaymentInput,
  config?: MidtransConfigOverride
): Promise<CreateMidtransPaymentResult> {
  const cfg = getMidtransConfig(config);

  // If MIDTRANS_SERVER_KEY is not configured, provide a clean Local Sandbox Simulator response
  // so every UI flow (QRIS, Snap, Virtual Account, E-Wallet, Webhook) works seamlessly out-of-the-box.
  if (!cfg.isConfigured) {
    if (input.paymentMethod === "QRIS") {
      const qrisString = buildDemoQrisPayload(input.orderId, input.grossAmount);
      return {
        mode: "LOCAL_SIMULATOR",
        orderId: input.orderId,
        qrisString,
        paymentChannel: "midtrans-qris-sandbox",
        rawResponse: {
          simulator: true,
          payment_type: "qris",
          order_id: input.orderId,
          gross_amount: input.grossAmount,
          qr_string: qrisString,
          transaction_status: "pending",
        },
      };
    }

    if (input.paymentMethod === "VIRTUAL_ACCOUNT") {
      const bank = input.vaBank || "bca";
      const vaNumber = buildDemoVaNumber(bank);
      return {
        mode: "LOCAL_SIMULATOR",
        orderId: input.orderId,
        vaBank: bank.toUpperCase(),
        vaNumber,
        paymentChannel: `midtrans-${bank}-va-sandbox`,
        rawResponse: {
          simulator: true,
          payment_type: "bank_transfer",
          bank,
          va_number: vaNumber,
          order_id: input.orderId,
          gross_amount: input.grossAmount,
          transaction_status: "pending",
        },
      };
    }

    if (input.paymentMethod === "EWALLET") {
      const wallet = input.ewalletType || "gopay";
      const qrisString = buildDemoQrisPayload(input.orderId, input.grossAmount);
      return {
        mode: "LOCAL_SIMULATOR",
        orderId: input.orderId,
        qrisString,
        snapRedirectUrl: `https://simulator.sandbox.midtrans.com/qris/index?order_id=${encodeURIComponent(
          input.orderId
        )}`,
        paymentChannel: `midtrans-${wallet}-sandbox`,
        rawResponse: {
          simulator: true,
          payment_type: wallet,
          order_id: input.orderId,
          gross_amount: input.grossAmount,
          transaction_status: "pending",
        },
      };
    }

    const demoToken = `snap-demo-${crypto.randomBytes(8).toString("hex")}`;
    return {
      mode: "LOCAL_SIMULATOR",
      orderId: input.orderId,
      snapToken: demoToken,
      snapRedirectUrl: `https://app.sandbox.midtrans.com/snap/v2/vtweb/${demoToken}`,
      paymentChannel: "midtrans-snap-sandbox",
      rawResponse: {
        simulator: true,
        token: demoToken,
        order_id: input.orderId,
        gross_amount: input.grossAmount,
      },
    };
  }

  // Real Midtrans API integration
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
    Authorization: getBasicAuthHeader(cfg.serverKey),
  };

  if (input.paymentMethod === "MIDTRANS_SNAP") {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const body = {
      transaction_details: {
        order_id: input.orderId,
        gross_amount: input.grossAmount,
      },
      item_details: input.items.map((item) => ({
        id: item.id,
        price: item.price,
        quantity: item.quantity,
        name: item.name.slice(0, 50),
      })),
      customer_details: {
        first_name: input.customerName,
        email: input.customerEmail || "pelanggan@drapagcoffee.id",
        phone: input.customerPhone || "081234567890",
      },
      callbacks: {
        finish: `${appUrl}/riwayat?order_id=${encodeURIComponent(input.orderId)}`,
      },
    };

    const res = await fetch(`${cfg.snapBaseUrl}/transactions`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(
        `Midtrans Snap error (${res.status}): ${JSON.stringify(data)}`
      );
    }

    return {
      mode: "LIVE_SANDBOX",
      orderId: input.orderId,
      snapToken: String(data.token || ""),
      snapRedirectUrl: String(data.redirect_url || ""),
      paymentChannel: "midtrans-snap",
      rawResponse: data,
    };
  }

  // Core API v2 (QRIS / Virtual Account / E-Wallet)
  let corePayload: Record<string, unknown>;
  let paymentChannel = "midtrans-core";

  if (input.paymentMethod === "QRIS") {
    paymentChannel = "midtrans-qris";
    corePayload = {
      payment_type: "qris",
      transaction_details: {
        order_id: input.orderId,
        gross_amount: input.grossAmount,
      },
      item_details: input.items,
      customer_details: {
        first_name: input.customerName,
      },
      qris: {
        acquirer: "gopay",
      },
    };
  } else if (input.paymentMethod === "VIRTUAL_ACCOUNT") {
    const bank = input.vaBank || "bca";
    paymentChannel = `midtrans-${bank}-va`;
    corePayload = {
      payment_type: bank === "permata" ? "permata" : bank === "mandiri" ? "echannel" : "bank_transfer",
      transaction_details: {
        order_id: input.orderId,
        gross_amount: input.grossAmount,
      },
      item_details: input.items,
      customer_details: {
        first_name: input.customerName,
      },
      ...(bank === "permata" || bank === "mandiri"
        ? {}
        : { bank_transfer: { bank } }),
      ...(bank === "mandiri"
        ? {
            echannel: {
              bill_info1: "Pembayaran:",
              bill_info2: input.invoiceNumber,
            },
          }
        : {}),
    };
  } else {
    const wallet = input.ewalletType || "gopay";
    paymentChannel = `midtrans-${wallet}`;
    corePayload = {
      payment_type: wallet,
      transaction_details: {
        order_id: input.orderId,
        gross_amount: input.grossAmount,
      },
      item_details: input.items,
      customer_details: {
        first_name: input.customerName,
      },
    };
  }

  const res = await fetch(`${cfg.coreBaseUrl}/charge`, {
    method: "POST",
    headers,
    body: JSON.stringify(corePayload),
  });

  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      `Midtrans Core API error (${res.status}): ${JSON.stringify(data)}`
    );
  }

  const actions = Array.isArray(data.actions)
    ? (data.actions as { name: string; url: string }[])
    : [];
  const qrAction = actions.find((a) => a.name === "generate-qr-code");
  const deeplinkAction = actions.find((a) => a.name === "deeplink-redirect");
  const vaNumbers = Array.isArray(data.va_numbers)
    ? (data.va_numbers as { bank: string; va_number: string }[])
    : [];

  return {
    mode: "LIVE_SANDBOX",
    orderId: input.orderId,
    qrisString: typeof data.qr_string === "string" ? data.qr_string : undefined,
    qrisUrl: qrAction?.url,
    snapRedirectUrl: deeplinkAction?.url,
    vaNumber:
      vaNumbers[0]?.va_number ||
      (typeof data.permata_va_number === "string" ? data.permata_va_number : undefined) ||
      (typeof data.bill_key === "string" ? `${data.biller_code}-${data.bill_key}` : undefined),
    vaBank: vaNumbers[0]?.bank?.toUpperCase() || input.vaBank?.toUpperCase(),
    paymentChannel,
    rawResponse: data,
  };
}

export async function fetchMidtransTransactionStatus(
  orderId: string,
  config?: MidtransConfigOverride
): Promise<MidtransNotificationPayload | null> {
  const cfg = getMidtransConfig(config);
  if (!cfg.isConfigured) return null;

  const res = await fetch(
    `${cfg.coreBaseUrl}/${encodeURIComponent(orderId)}/status`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: getBasicAuthHeader(cfg.serverKey),
      },
    }
  );

  if (!res.ok) return null;
  return (await res.json()) as MidtransNotificationPayload;
}
