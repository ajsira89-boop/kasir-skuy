import { z } from "zod";
import { navigationConfigSchema } from "@/lib/appearance";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Username wajib diisi"),
  password: z.string().min(1, "Kata sandi wajib diisi"),
  role: z.enum(["OWNER", "KASIR"]).optional(),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email: z
    .string()
    .trim()
    .email("Format email tidak valid")
    .max(254)
    .transform((value) => value.toLowerCase()),
  username: z
    .string()
    .trim()
    .min(3, "Username minimal 3 karakter")
    .max(32)
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      "Username hanya boleh berisi huruf, angka, titik, garis bawah, dan tanda hubung"
    )
    .transform((value) => value.toLowerCase()),
  password: z.string().min(8, "Kata sandi minimal 8 karakter").max(128),
});

export const productCategorySchema = z.enum([
  "Frame",
  "Lensa",
  "Softlens",
  "Aksesori",
]);

export const productCreateSchema = z.object({
  sku: z.string().trim().min(2, "Kode produk minimal 2 karakter").max(32),
  name: z.string().trim().min(2, "Nama produk minimal 2 karakter").max(100),
  category: productCategorySchema,
  price: z.coerce.number().int().min(500, "Harga minimal Rp500"),
  stock: z.coerce.number().int().min(0, "Stok tidak boleh negatif"),
  imageUrl: z.string().trim().min(1).default("/assets/optics/frame.svg"),
  defaultVariant: z.string().trim().min(1).max(60).default("Original"),
  isActive: z.boolean().optional().default(true),
});

export const productUpdateSchema = productCreateSchema.partial();

export const checkoutItemSchema = z.object({
  productId: z.string().min(1),
  variant: z.string().trim().min(1).max(60).optional(),
  quantity: z.coerce.number().int().min(1).max(999),
});

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(1).max(80).default("Pelanggan umum"),
  orderType: z.enum(["DINE_IN", "TAKE_AWAY"]).default("DINE_IN"),
  note: z.string().trim().max(300).optional().nullable(),
  discount: z.coerce.number().int().min(0).default(0),
  paymentMethod: z.enum([
    "TUNAI",
    "QRIS",
    "MIDTRANS_SNAP",
    "VIRTUAL_ACCOUNT",
    "EWALLET",
  ]),
  vaBank: z.enum(["bca", "bni", "bri", "mandiri", "permata"]).optional(),
  ewalletType: z.enum(["gopay", "shopeepay"]).optional(),
  cashReceived: z.coerce.number().int().min(0).optional(),
  items: z.array(checkoutItemSchema).min(1, "Keranjang tidak boleh kosong"),
});

export const settingsUpdateSchema = z.object({
  storeName: z.string().trim().min(2).max(100),
  branchName: z.string().trim().min(2).max(100),
  address: z.string().trim().min(5).max(300),
  phone: z.string().trim().min(5).max(30),
  email: z.string().trim().email("Format email tidak valid"),
  receiptMessage: z.string().trim().min(1).max(300),
  currency: z.string().trim().min(1).max(40).default("Rupiah (IDR)"),
  taxRate: z.coerce.number().int().min(0).max(50),
  autoPrintReceipt: z.boolean(),
  showProductStock: z.boolean(),
  soundNotification: z.boolean(),
  brandLogoUrl: z
    .string()
    .max(2_800_000)
    .refine(
      (value) =>
        value.startsWith("/assets/") ||
        /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value),
      "Logo harus berupa aset lokal atau gambar PNG, JPEG, atau WebP"
    ),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Warna harus dalam format HEX"),
  navigationConfig: navigationConfigSchema,
  dashboardTitle: z.string().trim().min(1).max(80),
  dashboardDescription: z.string().trim().min(1).max(200),
  productPageTitle: z.string().trim().min(1).max(80),
  productPageDescription: z.string().trim().min(1).max(200),
  productGridColumns: z.coerce.number().int().min(2).max(4),
});

export const paymentGatewayUpdateSchema = z.object({
  serverKey: z.string().trim().max(512).optional().default(""),
  clientKey: z.string().trim().max(512).optional().default(""),
  isProduction: z.boolean(),
  clearStoredKeys: z.boolean().optional().default(false),
});
