# Kasir Skuy — POS & Integrasi Payment Gateway Midtrans

Aplikasi **Point of Sale (POS)** fullstack berbasis **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, dan **Prisma + PostgreSQL**, dibangun dari desain Figma **Kasir Skuy (Drapag Coffee · Cabang Pamulang)** dengan integrasi **Midtrans Payment Gateway** (QRIS, Midtrans Snap, Virtual Account, E-Wallet) serta pembayaran **Tunai**.

## Fitur Utama

1. **Login Owner & Kasir (`/login`)**
   - Pemisahan peran **Owner** dan **Kasir** dengan sesi cookie HTTP-only bertanda tangan HMAC-SHA256.
   - Akun bawaan hasil seed:
     - **Owner:** `owner` / `owner123`
     - **Kasir:** `yuliana` / `kasir123`
   - Owner dapat membuat akun kasir dengan email, username, dan kata sandi.
     Kasir hanya melihat username; email disembunyikan dan kata sandi tidak
     dapat dilihat atau diubah setelah akun dibuat.
2. **Dashboard (`/dashboard`)**
   - Ringkasan KPI harian: Penjualan hari ini, Transaksi hari ini, Produk terjual.
   - Grafik batang penjualan per jam, daftar Produk terlaris, dan 5 Transaksi terakhir.
3. **Kasir POS (`/kasir`)**
   - Katalog produk dengan pencarian cepat (`Ctrl K`), scan/input SKU, filter kategori, dan pengurutan.
   - Panel pesanan lengkap: tipe pesanan (*Makan di tempat* / *Bawa pulang*), nama pelanggan, ubah varian item, catatan pesanan, diskon, kalkulasi pajak otomatis, dan tombol **Bayar**.
   - Modal checkout mendukung **QRIS**, **Midtrans Snap**, **Virtual Account** (BCA, BNI, BRI, Mandiri, Permata), **E-Wallet** (GoPay, ShopeePay), dan **Tunai** (kalkulator kembalian).
   - Mendukung **Mode Sandbox Simulator** otomatis jika `MIDTRANS_SERVER_KEY` belum diisi di `.env`.
4. **Produk (`/produk`)**
   - Manajemen katalog (tambah, ubah, nonaktifkan produk) dengan indikator stok menipis.
5. **Riwayat (`/riwayat`)**
   - Filter nomor transaksi, metode pembayaran, status transaksi (`Selesai`, `Menunggu`, `Kedaluwarsa`, `Dibatalkan`, `Gagal`), paginasi, log webhook Payment Gateway, dan cetak struk.
6. **Laporan (`/laporan`)**
   - Filter periode (*Hari ini*, *7 hari terakhir*, *Bulan ini*), grafik penjualan, proporsi metode pembayaran, dan peringkat produk terlaris.
7. **Pengaturan (`/pengaturan`)**
   - Pengaturan profil toko pada struk, persentase pajak penjualan, dan preferensi kasir.

## Struktur Direktori

```text
kasir-skuy/
├── prisma/
│   ├── schema.prisma               # Model PostgreSQL
│   ├── migrations/                 # Migrasi database
│   └── seed.ts                     # Seeder 2 akun, 9 produk, pengaturan toko, dan riwayat transaksi
├── public/
│   └── assets/
│       ├── icons/                  # Aset ikon SVG dari Figma
│       └── products/               # Foto produk PNG dari Figma (prd-001 .. prd-009)
├── src/
│   ├── app/
│   │   ├── (pos)/                  # Route terlindungi dengan Sidebar + Topbar
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── kasir/page.tsx
│   │   │   ├── produk/page.tsx
│   │   │   ├── riwayat/page.tsx
│   │   │   ├── laporan/page.tsx
│   │   │   └── pengaturan/page.tsx
│   │   ├── api/
│   │   │   ├── auth/               # login, logout, me
│   │   │   ├── dashboard/
│   │   │   ├── payments/midtrans/  # webhook (SHA-512 verification) & status polling
│   │   │   ├── products/
│   │   │   ├── users/              # Pembuatan akun kasir khusus Owner
│   │   │   ├── reports/
│   │   │   ├── settings/
│   │   │   └── transactions/
│   │   ├── login/page.tsx
│   │   └── page.tsx
│   ├── components/                 # Komponen UI modular per domain
│   ├── lib/
│   │   ├── auth.ts                 # Scrypt password hashing & HMAC session cookie
│   │   ├── format.ts               # Formatter Rupiah, tanggal Indonesia, kalkulator order
│   │   ├── payment/midtrans.ts     # Klien Midtrans Snap & Core API + Webhook verifier
│   │   ├── prisma.ts
│   │   ├── queries.ts              # Query server-side terpusat
│   │   ├── transaction-service.ts  # Pembaruan status & pengurangan stok atomik
│   │   └── validation.ts           # Skema validasi Zod
│   └── types/pos.ts
└── tests/                          # Unit test Vitest
```

## Cara Menjalankan Proyek

Pastikan **Node.js (v20+)** dan **npm** sudah terpasang di sistem Anda.

1. Masuk ke direktori proyek dan pasang dependensi:
   ```bash
   cd /Users/danielalikoo/.gemini/antigravity/scratch/kasir-skuy
   npm install
   ```
2. Buat database PostgreSQL (misalnya di Neon), salin `.env.example` menjadi `.env`,
   lalu isi `DATABASE_URL` (pooled) dan `DIRECT_URL` (direct) dari Neon.
3. Terapkan skema database dan jalankan seed:
   ```bash
   npx prisma generate
   npm run db:deploy
   npm run db:seed
   ```
4. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
5. Buka `http://localhost:3000` di browser.

Akun demo `owner` / `owner123` dan `yuliana` / `kasir123` hanya untuk
pengembangan lokal. Untuk seed pertama di production, set `INITIAL_OWNER_NAME`,
`INITIAL_OWNER_USERNAME`, `INITIAL_OWNER_EMAIL`, dan `INITIAL_OWNER_PASSWORD`
dengan nilai rahasia sendiri; jangan gunakan akun demo bawaan.

## Deploy ke Vercel + Neon

1. Buat project PostgreSQL di Neon, lalu import repository ini ke Vercel.
2. Tambahkan environment variables di Vercel: `DATABASE_URL` (pooled Neon URL),
   `DIRECT_URL` (direct Neon URL), `AUTH_SECRET`, dan
   `PAYMENT_CONFIG_ENCRYPTION_KEY`. Buat dua nilai secret dengan nilai acak;
   jangan commit `.env` atau mengirim secret melalui chat.
3. Build production Vercel menjalankan `prisma migrate deploy` sebelum build.
   Pastikan `DIRECT_URL` berisi URL koneksi langsung Neon.
4. Untuk seed pertama lewat Vercel, tambahkan `RUN_INITIAL_SEED=true` dan isi
   `INITIAL_OWNER_NAME`, `INITIAL_OWNER_USERNAME`, `INITIAL_OWNER_EMAIL`, serta
   `INITIAL_OWNER_PASSWORD` sebagai environment variables Production. Setelah
   deployment berhasil, hapus `RUN_INITIAL_SEED` dan semua `INITIAL_OWNER_*`
   dari Vercel lalu redeploy agar kredensial bootstrap tidak tersimpan.
   Alternatifnya, isi variabel `INITIAL_OWNER_*` pada environment lokal yang
   terhubung ke Neon, lalu jalankan:
   ```bash
   NODE_ENV=production npm run db:seed
   ```
5. Setelah deployment pertama, isi `NEXT_PUBLIC_APP_URL` di Vercel dengan URL
   `.vercel.app` yang diberikan Vercel, lalu redeploy.

Vercel memakai `vercel-build` untuk membuat Prisma Client, menerapkan migrasi
pada production, dan membangun Next.js. Seed tidak dijalankan otomatis saat
deploy agar akun dan data tidak diubah setiap kali ada deployment.

## Persiapan Aplikasi Android (APK)

Proyek ini memakai API Next.js, autentikasi server, dan PostgreSQL terkelola. Karena itu APK
menggunakan Capacitor sebagai WebView untuk membuka aplikasi Next.js yang sudah
di-host; APK bukan aplikasi offline dan backend harus tetap berjalan.

1. Host aplikasi pada server HTTPS yang memiliki penyimpanan database persisten.
   Jangan gunakan SQLite pada filesystem sementara.
2. Atur URL aplikasi yang di-host sebelum sinkronisasi Capacitor:
   ```bash
   export CAPACITOR_SERVER_URL="https://domain-aplikasi-anda"
   npm run android:sync
   ```
   Untuk pengujian di perangkat pada jaringan lokal, URL harus memakai alamat IP
   komputer yang dapat dijangkau perangkat, bukan `localhost`. HTTP hanya untuk
   pengembangan; gunakan HTTPS untuk rilis.
3. Buka proyek Android di Android Studio:
   ```bash
   npm run android:open
   ```
4. Pasang Java JDK dan Android SDK melalui Android Studio, lalu build APK debug:
   ```bash
   npm run android:build
   ```
   APK debug akan berada di `android/app/build/outputs/apk/debug/app-debug.apk`.

`CAPACITOR_SERVER_URL` harus tersedia untuk setiap `android:sync` dan `android:build`.
Folder Android berisi proyek native; setelah mengubah URL, jalankan sinkronisasi lagi.
Untuk rilis Play Store, atur signing key dan buat Android App Bundle (AAB) dari Android
Studio. Jangan memasukkan kredensial Midtrans atau rahasia server ke APK.

## Konfigurasi Midtrans (Opsional untuk Live Sandbox / Production)

Salin `.env.example` ke `.env` dan isi kredensial dari **Midtrans Dashboard → Settings → Access Keys**:

```env
MIDTRANS_SERVER_KEY="SB-Mid-server-xxxxxxxxxxxxxxxx"
MIDTRANS_CLIENT_KEY="SB-Mid-client-xxxxxxxxxxxxxxxx"
MIDTRANS_IS_PRODUCTION="false"
```

Atur **Payment Notification URL** di dashboard Midtrans ke:
`https://<domain-anda>/api/payments/midtrans/webhook`

Jika `MIDTRANS_SERVER_KEY` dikosongkan, aplikasi otomatis menjalankan **Mode Sandbox Simulator** lokal sehingga seluruh alur QRIS, Virtual Account, Snap, E-Wallet, dan pelunasan tetap dapat diuji tanpa koneksi ke Midtrans.

## Verifikasi Kode & Tes

```bash
npm run typecheck
npm test
npm run build
```
