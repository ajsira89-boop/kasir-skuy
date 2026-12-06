import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { mapMidtransStatus, verifyMidtransSignature } from "@/lib/payment";

describe("Midtrans payment utilities", () => {
  it("verifies valid Midtrans SHA-512 webhook signature", () => {
    const serverKey = "SB-Mid-server-test-key-123";
    const orderId = "KS-TRX-1024-1700000000";
    const statusCode = "200";
    const grossAmount = "129800.00";

    const signatureKey = crypto
      .createHash("sha512")
      .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
      .digest("hex");

    expect(
      verifyMidtransSignature(
        {
          order_id: orderId,
          status_code: statusCode,
          gross_amount: grossAmount,
          signature_key: signatureKey,
        },
        serverKey
      )
    ).toBe(true);

    expect(
      verifyMidtransSignature(
        {
          order_id: orderId,
          status_code: statusCode,
          gross_amount: "999999.00",
          signature_key: signatureKey,
        },
        serverKey
      )
    ).toBe(false);
  });

  it("maps Midtrans statuses to internal payment statuses", () => {
    expect(mapMidtransStatus("settlement")).toBe("SETTLEMENT");
    expect(mapMidtransStatus("capture", "accept")).toBe("SETTLEMENT");
    expect(mapMidtransStatus("capture", "challenge")).toBe("PENDING");
    expect(mapMidtransStatus("pending")).toBe("PENDING");
    expect(mapMidtransStatus("expire")).toBe("EXPIRED");
    expect(mapMidtransStatus("cancel")).toBe("CANCELLED");
    expect(mapMidtransStatus("deny")).toBe("FAILED");
  });
});
