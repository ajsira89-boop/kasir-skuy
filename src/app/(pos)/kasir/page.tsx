import React from "react";
import { getActiveProducts, getStoreSettings } from "@/lib/queries";
import { generateNextInvoiceNumber } from "@/lib/transaction-service";
import { PosWorkspace } from "@/components/kasir/PosWorkspace";

export const dynamic = "force-dynamic";

export default async function KasirPage() {
  const [products, settings, nextInvoiceNumber] = await Promise.all([
    getActiveProducts(),
    getStoreSettings(),
    generateNextInvoiceNumber(),
  ]);

  return (
    <PosWorkspace
      initialProducts={products}
      settings={settings}
      nextInvoiceNumber={nextInvoiceNumber}
    />
  );
}
