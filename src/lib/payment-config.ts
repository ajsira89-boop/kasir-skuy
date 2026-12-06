import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";

export interface MidtransCredentials {
  serverKey: string;
  clientKey: string;
  isProduction: boolean;
}

function getEncryptionKey(): Buffer {
  const value = process.env.PAYMENT_CONFIG_ENCRYPTION_KEY || "";
  if (!/^[0-9a-fA-F]{64}$/.test(value)) {
    throw new Error(
      "PAYMENT_CONFIG_ENCRYPTION_KEY harus diatur sebagai 64 karakter hexadecimal"
    );
  }
  return Buffer.from(value, "hex");
}

export function encryptPaymentCredential(value: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return [
    iv.toString("hex"),
    cipher.getAuthTag().toString("hex"),
    encrypted.toString("hex"),
  ].join(":");
}

function decryptPaymentCredential(value: string): string {
  const [ivHex, tagHex, encryptedHex] = value.split(":");
  if (!ivHex || !tagHex || !encryptedHex) {
    throw new Error("Format kredensial payment gateway tersimpan tidak valid");
  }

  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, "hex")),
    decipher.final(),
  ]).toString("utf8");
}

export async function getMidtransCredentials(): Promise<MidtransCredentials> {
  const settings = await prisma.storeSettings.findUnique({
    where: { id: "default" },
    select: {
      midtransServerKeyEncrypted: true,
      midtransClientKeyEncrypted: true,
      midtransIsProduction: true,
      midtransConfigManaged: true,
    },
  });

  return {
    serverKey: settings?.midtransServerKeyEncrypted
      ? decryptPaymentCredential(settings.midtransServerKeyEncrypted)
      : (process.env.MIDTRANS_SERVER_KEY || "").trim(),
    clientKey: settings?.midtransClientKeyEncrypted
      ? decryptPaymentCredential(settings.midtransClientKeyEncrypted)
      : (process.env.MIDTRANS_CLIENT_KEY || "").trim(),
    isProduction: settings?.midtransConfigManaged
      ? settings?.midtransIsProduction ?? false
      : process.env.MIDTRANS_IS_PRODUCTION === "true",
  };
}
