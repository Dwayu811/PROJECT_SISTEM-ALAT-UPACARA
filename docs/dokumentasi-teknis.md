# Dokumentasi Teknis: Sistem Kasir & Gudang Toko Alat Upacara

Dokumen untuk developer yang akan menjalankan, merawat, atau mengembangkan aplikasi (issue #40).

## 1. Gambaran umum

Aplikasi web untuk toko alat upacara dengan tiga modul utama:
- **Stok:** data barang dan kategori, restok (barang masuk), barang keluar, koreksi, stok minimum, daftar belanja.
- **Gudang:** rak, penempatan barang, pencarian lokasi, cetak label rak.
- **Kasir:** keranjang, total, kembalian, konfirmasi, potong stok otomatis, nota digital.

Dua peran pengguna:

| Peran | Kode | Hak akses |
|---|---|---|
| Pemilik | `OWNER` | Semua fitur, termasuk menambah kategori, barang, rak, dan menempatkan barang di rak |
| Petugas | `STAFF` | Kasir, restok, barang keluar, koreksi stok, pencarian lokasi, melihat data |

## 2. Arsitektur

```
Browser ──► nginx (container web, port 8080)
              ├── /        → file statis React (hasil build Vite)
              └── /api/... → Express API (container api, port 3000, tidak dibuka ke luar)
                               └── PostgreSQL 16 (container db, hanya 127.0.0.1:5432)
```

- Frontend dan API berada di domain yang sama lewat nginx, jadi CORS tidak diperlukan.
- Data database disimpan di volume Docker `pgdata`.

## 3. Teknologi

| Bagian | Teknologi |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, komponen gaya shadcn/ui, React Router |
| Backend | Node.js 22, Express 5, TypeScript (dijalankan dengan `tsx`), Zod untuk validasi |
| Database | PostgreSQL 16, Prisma ORM 8 (`@prisma/orm-postgres`) |
| Keamanan | bcrypt (hash password), JWT (token login 8 jam), helmet, express-rate-limit |
| Infrastruktur | Docker Compose, nginx, GitHub Actions (CI) |

## 4. Struktur folder

```
.
├── client/                 Frontend React
│   ├── src/pages/          Halaman: Login, Dashboard, Products, Stock, Warehouse, Sales, Reports
│   ├── src/components/     AppLayout (navigasi) dan komponen UI
│   ├── src/components/QrScanner.tsx  Scan QR lewat kamera (BarcodeDetector, cadangan jsQR)
│   ├── src/lib/            api.ts (pemanggil API + token), print.ts (jendela cetak),
│   │                       shopping-list.ts (daftar belanja), qr-labels.ts (label QR barang),
│   │                       sales-report.ts (periode, CSV, dan cetak laporan penjualan)
│   └── nginx.conf          Konfigurasi nginx + header keamanan
├── server/                 Backend Express
│   ├── src/index.ts        Titik masuk: middleware keamanan, rate limit, router
│   ├── src/auth.ts         Login
│   ├── src/middleware.ts   requireAuth, requireRole
│   ├── src/catalog.ts      Kategori, barang (tambah, ubah, hapus/arsip), pergerakan stok
│   ├── src/product-status.ts  Aturan barang arsip
│   ├── src/purchases.ts    Restok / pembelian
│   ├── src/warehouse.ts    Rak, penempatan, pencarian lokasi, stok menipis
│   ├── src/sales.ts        Transaksi kasir dan nota
│   ├── src/reports.ts      Laporan penjualan (khusus pemilik)
│   ├── src/sales-report.ts Rumus laporan: omzet per hari, per barang, per kategori (WITA)
│   ├── src/stock.ts        Rumus saldo stok
│   ├── src/checkout.ts     Rumus total, kembalian, cek stok kasir
│   ├── src/low-stock.ts    Daftar belanja dan saran jumlah beli
│   ├── src/seed.ts         Membuat akun awal pemilik dan petugas
│   ├── src/seed-owner.ts   Isi data barang owner (kategori, barang, stok awal)
│   ├── src/data/barang-owner.ts  63 barang dari Dokumen Analisis Kebutuhan owner
│   ├── src/*.test.ts       Uji unit dan uji integrasi
│   └── src/prisma/         Skema database (contract.prisma) dan hasil generate
├── scripts/                backup-db.sh, restore-db.sh
├── docs/                   Dokumentasi
└── docker-compose.yml
```

## 5. Model data

Skema lengkap ada di `server/src/prisma/contract.prisma`.

| Tabel | Isi | Relasi |
|---|---|---|
| `User` | Akun, `role` = `OWNER` atau `STAFF`, password dalam bentuk hash bcrypt | |
| `Category` | Kategori barang, nama unik | punya banyak `Product` |
| `Rack` | Rak gudang, `code` unik | punya banyak `Product` |
| `Product` | Nama, `sku` unik, `qrCode` unik (kode label QR permanen), `unit`, `price`, `minStock`, `archivedAt` (terisi bila barang dihapus tetapi punya riwayat) | milik satu `Category`, boleh di satu `Rack` |
| `StockMovement` | Pergerakan stok: `type` `IN` / `OUT` / `ADJUST`, `quantity`, catatan | ke `Product`, `User`, opsional `Purchase` |
| `Purchase`, `PurchaseItem` | Transaksi restok dari pemasok dan barisnya | |
| `Sale`, `SaleItem` | Transaksi kasir (`total`, `paid`, `change`) dan barisnya | |

**Stok tidak disimpan sebagai angka di tabel barang.** Stok dihitung dari jumlah semua `StockMovement`:
- `IN` menambah stok (dari restok).
- `OUT` mengurangi stok (dari kasir atau barang keluar).
- `ADJUST` bisa positif atau negatif (koreksi).

**Barang dihapus.** Barang yang belum pernah punya pergerakan stok, penjualan, atau restok dihapus permanen. Barang yang sudah punya riwayat hanya diisi `archivedAt`, supaya nota, laporan, dan riwayat stok tetap utuh. Barang arsip tidak muncul di daftar barang, kasir, daftar belanja, dan pencarian lokasi, dan kasir, restok, serta pergerakan stok menolaknya. Laporan penjualan tetap memuatnya. Stoknya tetap tersimpan dan kembali saat barang diaktifkan lagi.

Dengan cara ini setiap perubahan stok tercatat siapa, kapan, dan kenapa. Transaksi kasir, restok, dan pergerakan stok dijalankan dalam transaksi database dengan penguncian baris barang (`FOR NO KEY UPDATE`, diurutkan berdasarkan ID) supaya dua kasir bersamaan tidak membuat stok minus.

Semua nilai uang disimpan sebagai bilangan bulat rupiah.

## 6. API

Semua endpoint diawali `/api`. Selain `/health` dan `/auth/login`, semua butuh header `Authorization: Bearer <token>`.

| Metode | Endpoint | Peran | Fungsi |
|---|---|---|---|
| GET | `/health` | publik | Cek API hidup |
| POST | `/auth/login` | publik | Login, mengembalikan token dan data user |
| GET | `/categories` | semua | Daftar kategori |
| POST | `/categories` | pemilik | Tambah kategori |
| GET | `/products` | semua | Daftar barang aktif beserta stok dan status `lowStock`, urut SKU. `?arsip=1` (pemilik) untuk barang yang dihapus |
| POST | `/products` | pemilik | Tambah barang |
| PATCH | `/products/:id` | pemilik | Ubah nama, satuan, harga, stok minimum, kategori, rak. SKU dan kode QR ditolak (tidak bisa diubah) |
| DELETE | `/products/:id` | pemilik | Hapus barang. Tanpa riwayat: dihapus permanen (`result: deleted`). Ada riwayat: diarsipkan (`result: archived`) |
| POST | `/products/:id/restore` | pemilik | Aktifkan lagi barang arsip |
| POST | `/stock-movements` | semua | Barang keluar (`OUT`) atau koreksi (`ADJUST`) |
| POST | `/purchases` | semua | Restok dari pemasok, menambah stok (`IN`) |
| GET | `/purchases` | semua | Riwayat restok |
| GET | `/racks` | semua | Daftar rak |
| POST | `/racks` | pemilik | Tambah rak |
| PATCH | `/products/:id/rack` | pemilik | Tempatkan barang di rak |
| GET | `/products/search?q=` | semua | Cari lokasi barang berdasarkan nama |
| GET | `/low-stock` | semua | Daftar belanja: barang dengan stok ≤ minimum, beserta saran jumlah beli |
| POST | `/sales` | semua | Transaksi kasir |
| GET | `/sales/:id` | semua | Data nota transaksi |
| GET | `/reports/sales?from=YYYY-MM-DD&to=YYYY-MM-DD` | pemilik | Laporan penjualan: ringkasan, per hari, per barang, per kategori, daftar transaksi |

Saran jumlah beli di daftar belanja = `2 × stok minimum − stok sekarang`, minimal 1.

Laporan penjualan memakai tanggal toko (WITA, UTC+8), bukan zona waktu server, dan periodenya maksimal 366 hari. Omzet per barang dihitung dari harga yang tersimpan di transaksi, jadi perubahan harga barang tidak mengubah laporan lama.

## 7. Konfigurasi (`.env`)

Salin `.env.example` menjadi `.env` di folder utama, lalu isi:

| Variabel | Wajib | Keterangan |
|---|---|---|
| `POSTGRES_PASSWORD` | ya | Password database. Huruf dan angka saja |
| `JWT_SECRET` | ya | Minimal 32 karakter acak |
| `OWNER_EMAIL`, `OWNER_PASSWORD` | ya | Akun pemilik awal. Password minimal 12 karakter |
| `STAFF_EMAIL`, `STAFF_PASSWORD` | ya | Akun petugas awal. Password minimal 12 karakter |
| `CORS_ORIGINS` | tidak | Domain lain yang boleh memanggil API, dipisah koma. Kosongkan untuk pemakaian normal |
| `TRUST_PROXY` | tidak | Jumlah proxy di depan API. Default `1` (nginx bawaan) |

Password akun hanya dipakai saat akun dibuat pertama kali. Mengubah `.env` setelahnya tidak mengganti password akun yang sudah ada.

## 8. Menjalankan aplikasi

Dengan Docker (cara utama):

```sh
docker compose up --build -d
```

Buka <http://localhost:8080>. Untuk berhenti: `docker compose down`. **Jangan pakai `docker compose down -v`**, karena itu menghapus seluruh data.

Saat container API start, ia otomatis membuat tabel yang belum ada (`npm run db:init`), membuat akun awal bila belum ada (`npm run seed`), lalu menjalankan server.

Mengisi data barang dari owner (tabel 2.3 Dokumen Analisis Kebutuhan dan Persetujuan Owner: 5 kategori, 63 barang dengan satuan, harga, stok awal, dan stok minimum). Datanya ada di `server/src/data/barang-owner.ts`.

```sh
docker compose exec api npm run seed:owner
```

Aman dijalankan berulang: barang dengan SKU yang sudah ada dilewati. Stok awal dicatat sebagai barang masuk dengan catatan "Stok awal dari data owner". Rak dibuat satu per kategori (R1 Dupa dan wangi-wangian, R2 Wadah dan perlengkapan sembahyang, R3 Sarana banten dan hiasan, R4 Kain dan wastra, R5 Bahan persembahan) sesuai usulan penataan di dokumen bagian 3.3, dan setiap barang ditempatkan di rak kategorinya. Barang yang sudah ada tetapi belum punya rak ikut ditempatkan; penempatan yang sudah diatur tidak diubah.

Untuk mengganti total (menghapus semua barang, kategori, rak, riwayat stok, restok, dan transaksi kasir, lalu mengisi ulang; akun login tetap), backup dulu lalu jalankan:

```sh
./scripts/backup-db.sh
docker compose exec api npm run seed:owner -- --ganti
```

Catatan data: KW-002 s.d. KW-009 (kain dan ider-ider) dijual per meter/lembar, tetapi stoknya di dokumen ditulis dalam gulung. Angkanya dimasukkan apa adanya dan perlu dikoreksi lewat Penyesuaian stok setelah isi per gulung diketahui.

Mode pengembangan tanpa Docker untuk API dan frontend (database tetap dari Docker):

```sh
docker compose up -d db
cd server && npm install && npm run dev     # API di http://localhost:3000
cd client && npm install && npm run dev     # frontend di http://localhost:5173
```

`server/.env` harus berisi `DATABASE_URL=postgresql://toko:<password>@localhost:5432/toko_upacara` dan variabel lain dari bagian 7. Vite meneruskan `/api` ke `localhost:3000`, jadi tidak perlu CORS.

## 9. Pengujian

```sh
cd server
npm test                 # uji unit: rumus stok, kasir, daftar belanja, kode QR, laporan
npm run test:integration # uji integrasi lewat API, butuh API_URL dan akun uji
npm exec tsc -- --noEmit # cek tipe
```

Detail kasus uji dan cara menjalankan uji integrasi ada di [rencana-uji.md](rencana-uji.md). CI GitHub Actions menjalankan cek tipe dan build Docker setiap push ke `main`.

## 10. QR barang dan scan di kasir

- Setiap barang punya **kode QR permanen** di kolom `Product.qrCode`, format `TAU-` + 8 karakter acak (tanpa 0, O, 1, I, L, U supaya mudah dibaca), misalnya `TAU-5TP3BHY4`. Kode unik di database.
- Kode dibuat sekali saat barang dibuat (`POST /products`, `seed:owner`) dan **tidak pernah diubah**. Barang yang dibuat sebelum fitur ini diberi kode otomatis oleh `npm run seed` saat container API start; barang yang sudah punya kode dilewati. Kode lepas dari SKU, nama, dan harga, jadi label yang sudah dicetak tetap berlaku walaupun data barang berubah.
- Kolom `qrCode` sengaja nullable supaya `prisma db init` bisa menambahkannya ke database yang sudah berisi data (hanya operasi tambah). Isinya selalu diisi oleh aplikasi.
- Isi QR = kode permanen tersebut. Kasir mencocokkan hasil scan dengan kode QR dulu, lalu SKU, tanpa membedakan huruf besar dan kecil. Jadi kolom **Kode QR / SKU** di kasir juga menerima SKU dari scanner barcode USB atau label lama.
- Label QR dibuat di browser dengan library `qrcode` sebagai SVG. Pembuatannya sinkron supaya jendela cetak terbuka langsung saat tombol diklik dan tidak diblokir sebagai pop-up.
- Scanner memakai `BarcodeDetector` bawaan browser bila tersedia (Chrome dan Edge), selain itu decoding dengan `jsQR` dari gambar kamera yang diperkecil ke lebar 640 px. Kode yang sama diabaikan selama 2 detik supaya tidak terbaca berkali-kali.
- **Batasan kamera:** browser hanya mengizinkan kamera di secure context, yaitu `localhost` atau HTTPS. Selama aplikasi hanya di localhost, scan kamera jalan di komputer yang menjalankan aplikasi. Untuk scan dengan HP, aplikasi harus dilayani lewat HTTPS.
- Header `Permissions-Policy` di nginx mengizinkan `camera=(self)`.

## 11. Keamanan

- Password di-hash dengan bcrypt. Token JWT berlaku 8 jam dan disimpan di `localStorage` browser.
- Login gagal dibatasi 10 kali per 15 menit per IP. Semua API dibatasi 300 request per menit per IP.
- Fitur cetak tidak memakai `<script>` inline di jendela cetak karena CSP memblokirnya. Dialog cetak dipanggil dari halaman utama lewat `printHtml` di `client/src/lib/print.ts`.
- Header keamanan dipasang di nginx (CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy) dan di API (helmet).
- Database hanya bisa diakses dari komputer yang menjalankan Docker (`127.0.0.1:5432`).
- Batasan saat ini: aplikasi masih HTTP dan hanya untuk localhost. Sebelum dibuka ke jaringan lain atau internet, pasang HTTPS dan aktifkan header HSTS yang sudah disiapkan (dikomentari) di `client/nginx.conf`.

## 12. Backup dan pemulihan

Backup manual:

```sh
./scripts/backup-db.sh
```

File tersimpan di folder `backups/` (tidak ikut Git) dengan nama `toko_upacara-YYYYMMDD-HHMMSS.dump`. Backup yang lebih tua dari 14 hari dihapus otomatis (atur dengan `KEEP_DAYS`).

Backup harian otomatis jam 21.00 di macOS atau Linux: jalankan `crontab -e`, lalu tambahkan baris berikut dengan path folder project yang benar:

```
0 21 * * * /path/ke/PROJECT_SISTEM-ALAT-UPACARA/scripts/backup-db.sh >> /path/ke/PROJECT_SISTEM-ALAT-UPACARA/backups/backup.log 2>&1
```

Komputer dan Docker harus menyala pada jam itu. Salin isi folder `backups/` secara berkala ke tempat lain (flashdisk atau cloud), karena backup di komputer yang sama ikut hilang bila komputernya rusak.

Pemulihan:

```sh
./scripts/restore-db.sh backups/toko_upacara-YYYYMMDD-HHMMSS.dump
```

Skrip meminta konfirmasi, membuat backup keadaan sekarang dulu, lalu mengganti isi database dengan isi file backup.

## 13. Hal yang belum dikerjakan

- Hosting produksi, domain, dan HTTPS (#39). Aplikasi sengaja masih di localhost.
- Stok kain KW-002 s.d. KW-009 masih dalam hitungan gulung (lihat catatan data di atas). Gudang fisik punya 4 rak sedangkan sistem memakai 5 (satu per kategori); kode rak perlu dicocokkan dengan rak sebenarnya.
- Ubah dan hapus kategori serta rak belum ada di antarmuka (ubah dan hapus barang sudah ada).
- Ganti password dan manajemen akun lewat aplikasi belum ada.
