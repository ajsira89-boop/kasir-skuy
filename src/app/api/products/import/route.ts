import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { parseProductSpreadsheet } from "@/lib/product-import";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_ERRORS_IN_RESPONSE = 20;

export async function POST(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Form upload tidak valid." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Pilih file .xlsx atau .csv untuk diimpor." },
      { status: 400 }
    );
  }
  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "Ukuran file harus lebih kecil dari 5 MB dan tidak kosong." },
      { status: 400 }
    );
  }

  let parsed;
  try {
    parsed = await parseProductSpreadsheet(
      file.name,
      Buffer.from(await file.arrayBuffer())
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "File tidak dapat dibaca.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const existingProducts = await prisma.product.findMany({
    where: { sku: { in: parsed.products.map(({ data }) => data.sku) } },
    select: { sku: true },
  });
  const existingSkuSet = new Set(existingProducts.map((product) => product.sku));
  const errors = [...parsed.errors];
  const productsToCreate: typeof parsed.products = [];

  for (const product of parsed.products) {
    if (existingSkuSet.has(product.data.sku)) {
      errors.push({
        row: product.row,
        message: `SKU ${product.data.sku} sudah ada di katalog.`,
      });
    } else {
      productsToCreate.push(product);
    }
  }

  if (productsToCreate.length === 0) {
    return NextResponse.json(
      {
        imported: 0,
        rejected: errors.length,
        errors: errors.slice(0, MAX_ERRORS_IN_RESPONSE),
        errorsTruncated: errors.length > MAX_ERRORS_IN_RESPONSE,
      },
      { status: 400 }
    );
  }

  try {
    const created = await prisma.$transaction(
      productsToCreate.map(({ data }) => prisma.product.create({ data }))
    );

    return NextResponse.json({
      imported: created.length,
      rejected: errors.length,
      errors: errors.slice(0, MAX_ERRORS_IN_RESPONSE),
      errorsTruncated: errors.length > MAX_ERRORS_IN_RESPONSE,
    });
  } catch (error) {
    console.error("Bulk product import error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan produk dari file. Periksa SKU duplikat." },
      { status: 500 }
    );
  }
}
