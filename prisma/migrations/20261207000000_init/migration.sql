-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT,
    "name" TEXT NOT NULL,
    "initials" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'KASIR',
    "passwordHash" TEXT NOT NULL,
    "shiftStart" TEXT NOT NULL DEFAULT '08.00',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "storeName" TEXT NOT NULL DEFAULT 'Drapag Coffee',
    "branchName" TEXT NOT NULL DEFAULT 'Pamulang',
    "address" TEXT NOT NULL DEFAULT 'Jl. Siliwangi No. 24, Pamulang, Tangerang Selatan',
    "phone" TEXT NOT NULL DEFAULT '0812-3456-7890',
    "email" TEXT NOT NULL DEFAULT 'halo@drapagcoffee.id',
    "receiptMessage" TEXT NOT NULL DEFAULT 'Terima kasih! Sampai jumpa di Drapag Coffee.',
    "currency" TEXT NOT NULL DEFAULT 'Rupiah (IDR)',
    "taxRate" INTEGER NOT NULL DEFAULT 10,
    "autoPrintReceipt" BOOLEAN NOT NULL DEFAULT true,
    "showProductStock" BOOLEAN NOT NULL DEFAULT true,
    "soundNotification" BOOLEAN NOT NULL DEFAULT false,
    "brandLogoUrl" TEXT NOT NULL DEFAULT '/assets/icons/shopping-bag-brand.svg',
    "primaryColor" TEXT NOT NULL DEFAULT '#2563eb',
    "navigationConfig" TEXT NOT NULL DEFAULT '[{"href":"/dashboard","label":"Dashboard","visible":true},{"href":"/kasir","label":"Kasir","visible":true},{"href":"/produk","label":"Produk","visible":true},{"href":"/riwayat","label":"Riwayat","visible":true},{"href":"/laporan","label":"Laporan","visible":true},{"href":"/pengaturan","label":"Pengaturan","visible":true}]',
    "dashboardTitle" TEXT NOT NULL DEFAULT 'Dashboard',
    "dashboardDescription" TEXT NOT NULL DEFAULT 'Selamat datang, {nama}. Ini ringkasan tokomu hari ini.',
    "productPageTitle" TEXT NOT NULL DEFAULT 'Produk',
    "productPageDescription" TEXT NOT NULL DEFAULT 'Kelola nama, harga, dan stok produk tokomu.',
    "productGridColumns" INTEGER NOT NULL DEFAULT 3,
    "midtransServerKeyEncrypted" TEXT NOT NULL DEFAULT '',
    "midtransClientKeyEncrypted" TEXT NOT NULL DEFAULT '',
    "midtransIsProduction" BOOLEAN NOT NULL DEFAULT false,
    "midtransConfigManaged" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "imageUrl" TEXT NOT NULL,
    "defaultVariant" TEXT NOT NULL DEFAULT 'Original',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "midtransOrderId" TEXT,
    "customerName" TEXT NOT NULL DEFAULT 'Pelanggan umum',
    "orderType" TEXT NOT NULL DEFAULT 'DINE_IN',
    "note" TEXT,
    "subtotal" INTEGER NOT NULL,
    "discount" INTEGER NOT NULL DEFAULT 0,
    "taxAmount" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "paymentChannel" TEXT,
    "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "cashReceived" INTEGER,
    "changeAmount" INTEGER,
    "snapToken" TEXT,
    "snapRedirectUrl" TEXT,
    "qrisString" TEXT,
    "qrisUrl" TEXT,
    "vaNumber" TEXT,
    "vaBank" TEXT,
    "paidAt" TIMESTAMP(3),
    "cashierId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransactionItem" (
    "id" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "variant" TEXT NOT NULL DEFAULT 'Original',
    "unitPrice" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "totalPrice" INTEGER NOT NULL,

    CONSTRAINT "TransactionItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentLog" (
    "id" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'MIDTRANS',
    "event" TEXT NOT NULL,
    "externalStatus" TEXT,
    "rawPayload" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_invoiceNumber_key" ON "Transaction"("invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_midtransOrderId_key" ON "Transaction"("midtransOrderId");

-- CreateIndex
CREATE INDEX "Transaction_createdAt_idx" ON "Transaction"("createdAt");

-- CreateIndex
CREATE INDEX "Transaction_paymentStatus_idx" ON "Transaction"("paymentStatus");

-- CreateIndex
CREATE INDEX "Transaction_paymentMethod_idx" ON "Transaction"("paymentMethod");

-- CreateIndex
CREATE INDEX "TransactionItem_transactionId_idx" ON "TransactionItem"("transactionId");

-- CreateIndex
CREATE INDEX "TransactionItem_productId_idx" ON "TransactionItem"("productId");

-- CreateIndex
CREATE INDEX "PaymentLog_transactionId_idx" ON "PaymentLog"("transactionId");

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionItem" ADD CONSTRAINT "TransactionItem_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionItem" ADD CONSTRAINT "TransactionItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentLog" ADD CONSTRAINT "PaymentLog_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

