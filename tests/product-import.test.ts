import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { parseProductSpreadsheet } from "../src/lib/product-import";

async function createWorkbook(rows: Array<Array<string | number>>) {
  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet("Produk").addRows(rows);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

describe("parseProductSpreadsheet", () => {
  it("parses an Excel workbook with Indonesian headers and Rupiah values", async () => {
    const file = await createWorkbook([
      ["SKU", "Nama Produk", "Kategori", "Harga", "Stok", "Varian"],
      ["OPT-001", "Frame Acetate", "Frame", "Rp 499.000", 12, "Hitam"],
    ]);

    const result = await parseProductSpreadsheet("produk.xlsx", file);

    expect(result.errors).toEqual([]);
    expect(result.products).toHaveLength(1);
    expect(result.products[0].data).toMatchObject({
      sku: "OPT-001",
      category: "Frame",
      price: 499000,
      stock: 12,
      imageUrl: "/assets/optics/frame.svg",
    });
  });

  it("reports invalid categories and duplicate SKUs with their row numbers", async () => {
    const file = await createWorkbook([
      ["SKU", "Nama Produk", "Kategori", "Harga", "Stok"],
      ["OPT-001", "Frame Acetate", "Frame", 499000, 12],
      ["OPT-001", "Frame Metal", "Frame", 599000, 8],
      ["OPT-003", "Kopi", "Kopi", 25000, 4],
    ]);

    const result = await parseProductSpreadsheet("produk.xlsx", file);

    expect(result.products).toHaveLength(1);
    expect(result.errors[0]).toEqual({
      row: 3,
      message: "SKU OPT-001 duplikat di file.",
    });
    expect(result.errors[1]).toMatchObject({ row: 4 });
    expect(result.errors[1].message).not.toBe("");
  });

  it("reads CSV files exported from spreadsheet apps", async () => {
    const csv = Buffer.from(
      "SKU,Nama Produk,Kategori,Harga,Stok,Varian\nOPT-004,Cairan,Aksesori,35000,20,60 ml",
      "utf8"
    );

    const result = await parseProductSpreadsheet("produk.csv", csv);

    expect(result.errors).toEqual([]);
    expect(result.products[0].data).toMatchObject({
      sku: "OPT-004",
      category: "Aksesori",
      imageUrl: "/assets/optics/accessory.svg",
    });
  });
});
