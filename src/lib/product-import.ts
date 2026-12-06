import ExcelJS from "exceljs";
import { Readable } from "node:stream";
import { productCreateSchema } from "@/lib/validation";

const PRODUCT_CATEGORIES = ["Frame", "Lensa", "Softlens", "Aksesori"] as const;

const CATEGORY_IMAGES: Record<(typeof PRODUCT_CATEGORIES)[number], string> = {
  Frame: "/assets/optics/frame.svg",
  Lensa: "/assets/optics/lens.svg",
  Softlens: "/assets/optics/contact-lens.svg",
  Aksesori: "/assets/optics/accessory.svg",
};

const REQUIRED_HEADERS = {
  sku: ["sku", "kodeproduk"],
  name: ["namaproduk", "name"],
  category: ["kategori", "category"],
  price: ["harga", "price"],
  stock: ["stok", "stock"],
  defaultVariant: ["varian", "defaultvariant"],
} as const;

export interface ProductImportError {
  row: number;
  message: string;
}

export interface ProductImportResult {
  products: Array<{
    row: number;
    data: {
      sku: string;
      name: string;
      category: (typeof PRODUCT_CATEGORIES)[number];
      price: number;
      stock: number;
      imageUrl: string;
      defaultVariant: string;
    };
  }>;
  errors: ProductImportError[];
}

function normalizeHeader(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

function readCellText(cell: ExcelJS.Cell): string {
  const value = cell.value;
  if (value === null || value === undefined) return "";

  if (typeof value === "object") {
    if ("formula" in value || "sharedFormula" in value) {
      throw new Error("Rumus tidak didukung; masukkan nilai akhirnya.");
    }
    if ("text" in value && typeof value.text === "string") {
      return value.text.trim();
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("").trim();
    }
    if ("result" in value) return String(value.result ?? "").trim();
  }

  return String(value).trim();
}

function parseInteger(value: string) {
  const normalized = value.replace(/^Rp\s*/i, "").replace(/\s/g, "");
  if (!/^\d+$|^\d{1,3}(?:[.,]\d{3})+$/.test(normalized)) return undefined;
  const parsed = Number(normalized.replace(/[.,]/g, ""));
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

function categoryFor(value: string) {
  return PRODUCT_CATEGORIES.find(
    (category) => category.toLowerCase() === value.trim().toLowerCase()
  );
}

export async function parseProductSpreadsheet(
  fileName: string,
  buffer: Buffer
): Promise<ProductImportResult> {
  const workbook = new ExcelJS.Workbook();
  const extension = fileName.toLowerCase().split(".").pop();

  if (extension === "xlsx") {
    await workbook.xlsx.load(
      buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]
    );
  } else if (extension === "csv") {
    await workbook.csv.read(Readable.from([buffer]));
  } else {
    throw new Error("Gunakan file Excel .xlsx atau spreadsheet .csv.");
  }

  const worksheet = workbook.worksheets[0];
  if (!worksheet) throw new Error("File spreadsheet tidak memiliki lembar data.");
  if (worksheet.rowCount > 1001) {
    throw new Error("Maksimal 1.000 baris produk per file.");
  }

  const headerRow = worksheet.getRow(1);
  const columnByField = new Map<string, number>();
  headerRow.eachCell((cell, columnNumber) => {
    const header = normalizeHeader(readCellText(cell));
    for (const [field, aliases] of Object.entries(REQUIRED_HEADERS)) {
      if (aliases.some((alias) => normalizeHeader(alias) === header)) {
        columnByField.set(field, columnNumber);
      }
    }
  });

  const missingHeaders = Object.entries(REQUIRED_HEADERS)
    .filter(([field]) => field !== "defaultVariant" && !columnByField.has(field))
    .map(([, aliases]) => aliases[0]);
  if (missingHeaders.length > 0) {
    throw new Error(
      `Kolom wajib tidak ditemukan: ${missingHeaders.join(", ")}.`
    );
  }

  const products: ProductImportResult["products"] = [];
  const errors: ProductImportError[] = [];
  const seenSkus = new Set<string>();

  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    try {
      const readField = (field: keyof typeof REQUIRED_HEADERS) => {
        const column = columnByField.get(field);
        return column ? readCellText(row.getCell(column)) : "";
      };

      const sku = readField("sku");
      const name = readField("name");
      const category = categoryFor(readField("category"));
      const price = parseInteger(readField("price"));
      const stock = parseInteger(readField("stock"));

      if (!sku && !name && !category && price === undefined && stock === undefined) {
        continue;
      }

      if (category && sku) {
        if (seenSkus.has(sku)) {
          errors.push({ row: rowNumber, message: `SKU ${sku} duplikat di file.` });
          continue;
        }
        seenSkus.add(sku);
      }

      const parsed = productCreateSchema.safeParse({
        sku,
        name,
        category,
        price,
        stock,
        defaultVariant: readField("defaultVariant") || "Original",
        imageUrl: category ? CATEGORY_IMAGES[category] : "",
      });

      if (!parsed.success) {
        errors.push({
          row: rowNumber,
          message:
            parsed.error.issues[0]?.message ?? "Data produk tidak valid.",
        });
        continue;
      }

      products.push({ row: rowNumber, data: parsed.data });
    } catch (error) {
      errors.push({
        row: rowNumber,
        message:
          error instanceof Error ? error.message : "Data baris tidak valid.",
      });
    }
  }

  return { products, errors };
}
