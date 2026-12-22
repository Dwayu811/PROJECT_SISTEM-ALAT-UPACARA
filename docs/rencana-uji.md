# Rencana Uji: Sistem Kasir & Gudang Toko Alat Upacara

Dokumen ini adalah rencana dan kasus uji untuk Phase 5 (issue #32). Hasil pelaksanaannya dicatat di kolom **Hasil** dan **Catatan**, lalu dirangkum di laporan hasil pengujian (#37).

## 1. Ruang lingkup

| Modul | Fitur yang diuji |
|---|---|
| Akses | Login, logout, pembatasan peran pemilik dan petugas, pembatasan percobaan login |
| Barang | Kategori, data barang, harga, stok minimum |
| Stok | Restok (barang masuk), barang keluar, koreksi stok, riwayat restok |
| Gudang | Rak, penempatan barang, pencarian lokasi, cetak label rak, daftar belanja |
| Kasir | Keranjang, total, kembalian, konfirmasi, potong stok, nota (tampil, unduh, cetak) |
| Ringkasan | Dashboard status stok per kategori, notifikasi stok minimum |

Di luar ruang lingkup: hosting publik, HTTPS, dan domain. Aplikasi saat ini hanya dijalankan di localhost.

## 2. Jenis pengujian

| Jenis | Issue | Cara | Pelaksana |
|---|---|---|---|
| Uji unit otomatis | #33 | `npm test` di folder `server` | Backend |
| Uji integrasi otomatis lewat API | #34 | `npm run test:integration` ke stack Docker uji | Backend |
| Uji fungsional manual per modul | #33 | Kasus uji bagian 5, lewat browser | Frontend dan Backend |
| Uji penerimaan pengguna (UAT) | #35 | Skenario bagian 6 bersama pemilik dan petugas | PM, pemilik, petugas |

## 3. Lingkungan uji

- Aplikasi dijalankan dengan `docker compose up --build`, dibuka di <http://localhost:8080>.
- **Gunakan database uji, bukan data toko asli.** Uji integrasi membuat kategori, rak, barang, dan transaksi baru. Cara aman: jalankan stack dengan nama project lain (lihat bagian 7).
- Perangkat: satu laptop (Chrome atau Edge terbaru) dan satu HP (Chrome Android), untuk menguji tampilan kasir.
- Akun: satu akun pemilik dan satu akun petugas dari `.env`.

## 4. Kriteria

**Mulai uji:** semua issue Phase 4 sudah selesai dikembangkan, `npm test` lulus, dan aplikasi bisa dijalankan dengan Docker.

**Selesai uji:**
- Semua uji otomatis lulus.
- Semua kasus uji prioritas **Tinggi** lulus.
- Tidak ada bug terbuka yang membuat hitungan uang atau stok salah.
- Pemilik menyetujui hasil UAT.

## 5. Kasus uji fungsional

Prioritas: T = tinggi, S = sedang, R = rendah. Hasil diisi: Lulus / Gagal / Tidak diuji.

### 5.1 Akses

| ID | Prioritas | Langkah | Hasil yang diharapkan | Hasil | Catatan |
|---|---|---|---|---|---|
| AK-01 | T | Login dengan email dan password pemilik yang benar | Masuk ke halaman Ringkasan, nama dan peran tampil di kanan atas | | |
| AK-02 | T | Login dengan password salah | Pesan "Email atau password salah", tetap di halaman login | | |
| AK-03 | S | Login gagal 11 kali berturut-turut | Percobaan ke-11 ditolak dengan pesan "Terlalu banyak percobaan login" | | |
| AK-04 | T | Login sebagai petugas, buka halaman Barang | Form tambah kategori dan barang tidak tampil | | |
| AK-05 | T | Login sebagai petugas, buka halaman Gudang | Form tambah rak dan penempatan barang tidak tampil | | |
| AK-06 | S | Klik Keluar, lalu buka `/sales` langsung dari address bar | Diarahkan ke halaman login | | |

### 5.2 Barang

| ID | Prioritas | Langkah | Hasil yang diharapkan | Hasil | Catatan |
|---|---|---|---|---|---|
| BR-01 | T | Pemilik menambah kategori baru | Kategori muncul di pilihan kategori | | |
| BR-02 | S | Tambah kategori dengan nama yang sudah ada | Ditolak dengan pesan kategori sudah ada | | |
| BR-03 | T | Tambah barang dengan memilih kategori dari daftar | Barang muncul di daftar dengan stok 0 | | |
| BR-04 | S | Tambah barang dengan SKU yang sudah dipakai | Ditolak dengan pesan SKU sudah dipakai | | |
| BR-05 | S | Klik **QR** di satu barang, lalu **Cetak semua QR** | Jendela cetak berisi label dengan QR, kode QR, nama, SKU, dan harga | | |
| BR-06 | T | Tambah barang baru, lalu lihat daftar barang | Barang punya kode QR `TAU-...` di bawah SKU | | |
| BR-07 | T | Catat kode QR satu barang, restart aplikasi (`docker compose restart api`), lihat lagi | Kode QR tidak berubah | | |
| BR-08 | T | Klik **Ubah**, ganti harga dan nama, simpan | Daftar barang dan kasir memakai data baru; SKU dan kode QR tetap | | |
| BR-09 | S | Ubah harga barang yang pernah terjual, buka nota lama dan laporan | Nota dan laporan lama tetap memakai harga lama | | |
| BR-10 | T | Hapus barang yang sudah pernah terjual | Pindah ke tab **Dihapus**, hilang dari kasir dan daftar belanja, tetap ada di laporan | | |
| BR-11 | T | Di tab **Dihapus**, klik **Aktifkan lagi** | Barang kembali ke daftar dan kasir dengan stok yang sama | | |
| BR-12 | S | Tambah barang baru lalu langsung hapus | Barang hilang permanen (tidak masuk tab **Dihapus**) | | |
| BR-13 | T | Login sebagai petugas | Tombol **Ubah**, **Hapus**, dan tab **Dihapus** tidak ada | | |

### 5.3 Stok

| ID | Prioritas | Langkah | Hasil yang diharapkan | Hasil | Catatan |
|---|---|---|---|---|---|
| ST-01 | T | Catat restok 10 unit untuk satu barang | Stok barang bertambah 10, transaksi muncul di riwayat restok | | |
| ST-02 | T | Catat barang keluar 3 unit | Stok berkurang 3 | | |
| ST-03 | T | Catat barang keluar melebihi stok | Ditolak dengan pesan "Stok tidak cukup" | | |
| ST-04 | T | Koreksi stok −1 dengan catatan "Rusak" | Stok berkurang 1 | | |
| ST-05 | S | Koreksi stok sampai stok negatif | Ditolak | | |

### 5.4 Gudang dan daftar belanja

| ID | Prioritas | Langkah | Hasil yang diharapkan | Hasil | Catatan |
|---|---|---|---|---|---|
| GD-01 | T | Pemilik menambah rak, membuka rak lain, lalu memindahkan satu barang lewat **Pindah ke…** | Jumlah barang di kedua kartu rak berubah; kolom Lokasi di halaman Barang ikut berubah | | |
| GD-02 | T | Ketik sebagian nama barang di kolom cari Gudang | Barang ditemukan beserta kode rak dan stok; kartu rak yang berisi barang itu ditandai **cocok** | | |
| GD-03 | S | Cetak label barang dan **Cetak label rak** | Jendela cetak berisi nama barang dan lokasi; label rak berisi kode, keterangan, dan daftar isi | | |
| GD-07 | S | Pindahkan semua barang dari kartu **Belum ditempatkan** | Kartu itu hilang | | |
| GD-08 | S | Di halaman Barang, klik filter kategori dan **Stok menipis** | Daftar hanya berisi barang yang sesuai; **Cetak QR** hanya mencetak barang yang tampil | | |
| GD-04 | T | Turunkan stok barang sampai sama dengan stok minimum | Barang muncul di "Stok Menipis / Daftar Belanja" dan angka di menu Stok bertambah | | |
| GD-05 | S | Klik Cetak di daftar belanja | Jendela cetak berisi semua barang, kolom saran beli = 2 × minimum − stok | | |
| GD-06 | S | Klik Unduh CSV, buka file di Excel | File terbuka rapi per kolom | | |

### 5.5 Kasir

| ID | Prioritas | Langkah | Hasil yang diharapkan | Hasil | Catatan |
|---|---|---|---|---|---|
| KS-01 | T | Tambah 2 barang berbeda ke keranjang | Subtotal per barang dan total benar | | |
| KS-02 | T | Tambah barang yang sama dua kali | Jumlahnya digabung dalam satu baris | | |
| KS-03 | T | Tambah jumlah melebihi stok | Ditolak dengan pesan stok tidak cukup | | |
| KS-04 | T | Ketik uang dibayar lebih dari total | Kembalian tampil langsung dan benar | | |
| KS-05 | T | Ketik uang dibayar kurang dari total, klik Proses Pembayaran | Tampil "Uang kurang" dan transaksi tidak diproses | | |
| KS-06 | T | Klik Proses Pembayaran dengan uang cukup | Muncul ringkasan konfirmasi berisi total, tunai, kembalian | | |
| KS-07 | T | Di konfirmasi klik Kembali | Transaksi tidak tersimpan, stok tidak berubah | | |
| KS-08 | T | Di konfirmasi klik Ya, proses | Nota tampil, stok barang berkurang sesuai jumlah | | |
| KS-09 | S | Klik Uang pas | Uang dibayar terisi sama dengan total, kembalian Rp 0 | | |
| KS-10 | S | Unduh nota dan cetak nota | File nota terunduh, jendela cetak berisi isi nota yang sama | | |
| KS-12 | T | Klik **Scan QR** di komputer yang menjalankan aplikasi, arahkan ke label QR | Barang terpilih, kursor di kolom Jumlah; Enter menambahkan ke keranjang | | |
| KS-14 | T | Di kolom **Barang** kasir ketik `dupa 4`, tekan Enter, isi jumlah 2, tekan Enter | Dupa 4 jam masuk keranjang 2 pak, kursor kembali ke kolom Barang | | |
| KS-15 | S | Di kolom **Barang** kasir ketik `tumpng` | Tidak ditemukan, muncul saran "tumpeng"; klik sarannya menampilkan Tumpeng | | |
| KS-16 | S | Di halaman Barang tekan `/`, ketik `putih kain` | Kursor langsung ke kolom cari; barang berisi kata putih dan kain tampil, kata yang cocok diberi warna | | |
| KS-17 | S | Pilih filter kategori Dupa, lalu cari `putih` | Muncul keterangan barang lain tersembunyi oleh filter dan tombol **Cari di semua barang** | | |
| KS-13 | S | Ketik kode QR (`TAU-...`) lalu Enter, ulangi dengan SKU, dan dengan kode yang tidak ada | Barang terpilih untuk kode QR dan SKU; kode tidak ada ditolak dengan pesan jelas | | |
| KS-14 | S | Tolak izin kamera, lalu klik **Scan QR** | Tampil pesan izin kamera ditolak, kasir tetap bisa dipakai | | |
| KS-11 | T | Ulangi KS-01 sampai KS-08 di HP | Semua tombol dan kolom bisa dipakai tanpa geser ke samping | | |

### 5.6 Ringkasan

| ID | Prioritas | Langkah | Hasil yang diharapkan | Hasil | Catatan |
|---|---|---|---|---|---|
| RG-01 | S | Buka Ringkasan setelah ada beberapa kategori dan transaksi | Jumlah jenis barang, total unit, dan barang perlu diperhatikan sesuai data | | |
| RG-02 | S | Lihat "Persediaan per kategori" | Tiap kategori tampil dengan bar stok aman | | |

### 5.7 Laporan penjualan

| ID | Prioritas | Langkah | Hasil yang diharapkan | Hasil | Catatan |
|---|---|---|---|---|---|
| LP-01 | T | Pemilik membuka Laporan, periode Hari ini, setelah 3 transaksi kasir | Omzet = jumlah total ketiga nota, Transaksi = 3, Barang terjual sesuai | | |
| LP-02 | T | Login sebagai petugas | Menu Laporan tidak muncul; membuka /reports menampilkan pesan khusus pemilik; API menjawab 403 | | |
| LP-03 | T | Pilih 7 hari terakhir | Grafik dan tabel per hari tampil 7 baris, hari tanpa transaksi bernilai 0 | | |
| LP-04 | S | Transaksi jam 06.00–08.00 pagi WITA | Masuk ke tanggal hari itu, bukan hari sebelumnya | | |
| LP-05 | S | Ubah harga barang lalu buka laporan kemarin | Omzet kemarin tidak berubah | | |
| LP-06 | S | Pilih tanggal: akhir sebelum awal | Muncul pesan tanggal tidak valid, tidak ada data yang dimuat | | |
| LP-07 | S | Unduh CSV dan Cetak | CSV terbuka di Excel dengan angka yang sama; dialog cetak muncul | | |
| LP-08 | R | Buka Laporan di HP | Tidak perlu geser ke samping | | |

## 6. Skenario UAT (#35)

Dijalankan bersama pemilik dan petugas, memakai contoh barang asli toko.

1. Pemilik menambah 3 kategori, 5 barang, dan 2 rak, lalu menempatkan barang di rak.
2. Petugas mencatat restok dari satu pemasok untuk semua barang.
3. Petugas mencari lokasi 2 barang dan mencetak labelnya.
4. Petugas melayani 3 pembeli di kasir, termasuk satu dengan uang pas dan satu dengan kembalian, lalu mencetak nota.
5. Pemilik membandingkan stok di aplikasi dengan hitungan fisik.
6. Pemilik mencetak daftar belanja.
7. Pemilik membuka Laporan hari ini dan mencocokkan omzet dengan nota-nota dari langkah 4.

Catat setiap kebingungan atau permintaan perubahan dari pengguna, meskipun bukan bug.

## 7. Menjalankan uji otomatis

Uji unit (tidak butuh database):

```sh
cd server
npm test
```

Uji integrasi butuh stack yang sedang jalan dengan database uji. Stack uji memakai port yang sama (8080 dan 5432), jadi hentikan dulu stack utama dengan `docker compose down` (tanpa `-v`, supaya data toko tidak terhapus). Lalu jalankan stack uji dengan nama project lain agar databasenya terpisah:

```sh
docker compose down
docker compose -p toko_uji up --build -d
cd server
API_URL=http://localhost:8080/api \
OWNER_EMAIL=owner@toko.local OWNER_PASSWORD=<password owner uji> \
STAFF_EMAIL=staff@toko.local STAFF_PASSWORD=<password staff uji> \
npm run test:integration
```

Setelah selesai, hapus stack uji beserta datanya:

```sh
docker compose -p toko_uji down -v
```

Uji integrasi mencakup: pembatasan akses, restok, hitungan total dan kembalian, nota, penolakan uang kurang dan stok kurang, barang keluar, koreksi stok, daftar belanja, dan pencarian lokasi.

## 8. Pencatatan bug (#36)

Setiap kasus yang **Gagal** dibuat issue baru di GitHub dengan isi:
- ID kasus uji dan langkah yang dilakukan
- Hasil yang diharapkan dan hasil sebenarnya
- Tangkapan layar bila ada
- Label `bug` dan milestone Phase 5
