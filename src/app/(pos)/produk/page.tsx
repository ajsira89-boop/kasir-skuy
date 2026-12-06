import React from "react";
import { getCurrentSession } from "@/lib/auth";
import { getActiveProducts, getStoreSettings } from "@/lib/queries";
import { ProductManager } from "@/components/produk/ProductManager";

export const dynamic = "force-dynamic";

export default async function ProdukPage() {
  const session = await getCurrentSession();
  const [products, settings] = await Promise.all([
    getActiveProducts(),
    getStoreSettings(),
  ]);
  return (
    <ProductManager
      initialProducts={products}
      role={session?.role ?? "KASIR"}
      settings={settings}
    />
  );
}
