# Panduan Penggunaan dan SOP: Sistem Kasir & Gudang Toko Alat Upacara

Panduan untuk pemilik dan petugas toko (issue #41).

## 1. Membuka aplikasi

1. Pastikan komputer toko menyala dan Docker Desktop sudah berjalan.
2. Buka browser, lalu ketik alamat <http://localhost:8080>.
3. Masukkan email dan password, lalu klik masuk.
4. Selesai bekerja, klik **Keluar** di kanan atas.

Kalau salah password 10 kali, login dikunci 15 menit. Tunggu, lalu coba lagi.

**Siapa boleh apa:**

| Pekerjaan | Pemilik | Petugas |
|---|---|---|
| Melayani pembeli di kasir | ✓ | ✓ |
| Mencatat restok, barang keluar, koreksi stok | ✓ | ✓ |
| Mencari lokasi barang dan cetak label | ✓ | ✓ |
| Menambah kategori, barang, dan rak | ✓ | |
| Menempatkan barang di rak | ✓ | |

## 2. Menu

| Menu | Isi |
|---|---|
| **Ringkasan** | Jumlah barang, total stok, barang yang perlu direstok, persediaan per kategori |
| **Barang** | Daftar barang, cari barang, tambah kategori dan barang, ubah dan hapus barang (pemilik) |
| **Stok** | Restok dari pemasok, barang keluar, koreksi, daftar belanja. Angka oranye di menu ini = jumlah barang yang perlu direstok |
| **Gudang** | Kartu rak beserta isinya, pindah barang antar rak, cari lokasi barang, cetak label barang dan label rak |
| **Kasir** | Melayani pembeli dan mencetak nota |
| **Laporan** | Laporan penjualan: omzet, transaksi, barang terjual. Hanya terlihat oleh pemilik |

## 3. Pekerjaan pemilik

### Menambah kategori dan barang
1. Buka **Barang**.
2. Di **Kategori Baru**, ketik nama kategori, klik **Tambah**.
3. Klik **Tambah barang** di kanan atas daftar. Di form **Tambah Barang**, isi **Nama**, **SKU** (kode barang, tidak boleh sama dengan barang lain), **Harga**, dan **Stok min.**
4. Pilih **Kategori** dari daftar. Kalau kategorinya belum ada, tambahkan dulu di langkah 2.
5. Pilih **Rak** bila sudah ada, lalu klik **Simpan Barang**.

Barang baru stoknya 0. Masukkan stok awal lewat restok (bagian 4).

### Mengubah barang
1. Buka **Barang**. Cari barangnya lewat kolom **Cari nama atau kode barang** bila perlu.
2. Klik **Ubah** di baris barang. Form di kiri (di HP: di atas) berubah menjadi **Ubah Barang**.
3. Ubah nama, satuan, harga, stok minimum, kategori, atau rak, lalu klik **Simpan Perubahan**. Klik **Batal** untuk kembali tanpa menyimpan.

Kode barang (SKU) dan kode QR tidak bisa diubah, supaya label yang sudah ditempel tetap berlaku. Mengubah harga tidak mengubah nota dan laporan yang sudah ada. Jumlah stok tidak diubah di sini, tetapi lewat menu **Stok**.

### Menghapus barang
1. Klik **Hapus** di baris barang, lalu **Ya, hapus**.
2. Barang yang belum pernah punya stok, penjualan, atau restok (misalnya salah ketik) dihapus permanen.
3. Barang yang sudah punya riwayat dipindahkan ke tab **Dihapus**. Barang itu tidak muncul lagi di kasir, stok, dan gudang, tetapi nota dan laporannya tetap tersimpan.
4. Untuk menjual lagi, buka tab **Dihapus** lalu klik **Aktifkan lagi**. Stok dan kode QR-nya kembali seperti semula.

### Mencetak label QR barang
1. Buka **Barang**.
2. Klik **QR** di baris barang untuk mencetak satu label, atau **Cetak semua QR** untuk semua barang sekaligus (3 label per baris di kertas A4).
3. Gunting dan tempel label di barang atau di raknya.

Setiap barang punya **kode QR permanen** yang tampil di bawah SKU di daftar barang, misalnya `TAU-5TP3BHY4`. Kode ini dibuat otomatis, tersimpan di database, dan tidak pernah berubah. Jadi label yang sudah ditempel tetap bisa dipakai selamanya, walaupun nama atau harga barang diubah. Kalau label rusak, cetak ulang saja; hasilnya kode yang sama.

**Stok min.** adalah batas stok terendah. Kalau stok sama atau di bawah angka ini, barang masuk daftar belanja.

### Menambah rak dan menempatkan barang
1. Buka **Gudang**.
2. Klik **Rak baru**, isi **Kode rak** (misalnya `R6`) dan **Keterangan** (misalnya "Rak kaca depan, kain dan wastra"), klik **Simpan rak**.
3. Setiap rak tampil sebagai kartu berisi jumlah barang dan barang yang stoknya menipis. Kartu **Belum ditempatkan** berisi barang yang belum punya rak.
4. Klik sebuah kartu untuk melihat isi rak. Untuk memindahkan barang, pilih rak tujuan di **Pindah ke…** pada baris barang itu.
5. Klik **Cetak label rak** untuk mencetak papan nama rak (kode besar, keterangan, dan daftar isinya) untuk ditempel di rak.

Di halaman **Barang**, daftar bisa disaring per kategori atau **Stok menipis**, dan kolom **Lokasi** menunjukkan rak tiap barang. **Cetak QR** mencetak label QR untuk barang yang sedang tampil saja.

## 4. Pekerjaan harian petugas

### Restok (barang datang dari pemasok)
1. Buka **Stok**, bagian **Transaksi Restok / Pembelian**.
2. Isi **Pemasok**. **Nomor nota / referensi** dan **Catatan** boleh dikosongkan.
3. Untuk setiap barang: pilih **Barang**, isi **Jumlah** dan **Harga beli / unit**. Klik **Tambah barang** bila barangnya lebih dari satu.
4. Klik **Simpan Transaksi Restok**. Stok langsung bertambah, dan transaksinya muncul di **Riwayat Transaksi Restok**.

### Barang keluar dan koreksi stok
Dipakai untuk barang yang keluar **bukan karena dijual**, misalnya rusak, hilang, atau dipinjam.
1. Buka **Stok**, bagian **Barang Keluar / Penyesuaian**.
2. Pilih barang dan jenisnya:
   - **Barang keluar:** isi jumlah yang keluar.
   - **Penyesuaian (+/-):** isi selisihnya. Angka negatif untuk mengurangi (misalnya `-2`), positif untuk menambah.
3. Selalu isi catatan alasannya, misalnya "Rusak saat dipajang" atau "Hasil hitung fisik 18 Des".

Stok tidak bisa dibuat minus. Kalau ditolak, periksa lagi jumlah stok di aplikasi.

### Mencari lokasi barang
1. Buka **Gudang**, lalu ketik sebagian nama atau kode barang di kolom cari, misalnya `dupa` atau `WD-012`. Hasilnya langsung muncul tanpa perlu menekan tombol.
2. Setiap hasil menampilkan kode rak di sebelah kiri, beserta stoknya. Rak yang berisi barang itu ikut ditandai **cocok**, sedangkan rak lain dibuat pudar.
3. Klik kode rak di hasil pencarian untuk membuka isi rak itu. Klik **Label** untuk mencetak label barang beserta lokasinya.

### Tips mencari barang
Kolom cari di **Barang**, **Gudang**, dan **Kasir** bekerja dengan cara yang sama:
- Urutan kata bebas dan huruf besar/kecil tidak berpengaruh. `kain putih` dan `putih kain` memberi hasil yang sama.
- Kode boleh diketik tanpa tanda hubung: `wd012` sama dengan `WD-012`.
- Bisa juga mencari nama kategori atau satuan, misalnya `wastra` atau `botol`.
- Hasil yang paling mirip tampil paling atas, dan bagian yang cocok diberi warna.
- Kalau salah ketik dan tidak ada hasil, muncul saran **Mungkin maksudnya …?**. Klik sarannya untuk mencari ulang.
- Di komputer, tekan `/` untuk langsung mengetik di kolom cari, dan `Esc` untuk mengosongkannya.
- Di halaman **Barang**, kalau ada barang cocok yang tersembunyi oleh filter kategori, muncul tombol **Cari di semua barang**.

## 5. Melayani pembeli di kasir

1. Buka **Kasir**.
2. Masukkan barang dengan salah satu cara berikut, lalu ulangi untuk barang lain:
   - **Scan QR:** klik **Scan QR**, izinkan kamera bila diminta, lalu arahkan kamera ke label QR barang. Barang otomatis terpilih dan kursor pindah ke **Jumlah**. Ketik jumlahnya lalu tekan Enter. Kamera tetap terbuka untuk barang berikutnya; klik **Tutup kamera** bila sudah selesai.
   - **Kode QR / SKU:** ketik kode QR (misalnya `TAU-5TP3BHY4`) atau SKU barang, atau scan dengan scanner barcode USB, lalu tekan Enter. Setelah itu isi **Jumlah** dan tekan Enter.
   - **Cari nama:** ketik sebagian nama di kolom **Barang**, misalnya `dupa 4`. Pilih hasilnya dengan klik, atau dengan panah atas/bawah lalu Enter. Isi **Jumlah**, lalu tekan Enter atau klik **Tambahkan**. Setelah itu kursor kembali ke kolom **Barang** untuk barang berikutnya.
   - Barang yang stoknya habis tidak bisa dipilih.
   - Salah masukkan barang? Klik **×** di baris keranjang untuk menghapusnya.
3. Periksa **Total**.
4. Ketik **Uang dibayar**. **Kembalian** langsung tampil di bawahnya. Kalau pembeli membayar pas, klik **Uang pas**.
5. Klik **Proses Pembayaran**. Muncul kotak **Konfirmasi pembayaran** berisi total, tunai, dan kembalian.
6. Cocokkan dengan uang di tangan, lalu klik **Ya, proses**. Kalau ada yang salah, klik **Kembali** dan perbaiki.
7. Nota tampil. Klik **Cetak nota** untuk dicetak atau **Unduh nota** untuk disimpan atau dikirim ke pembeli.

Stok barang langsung berkurang setelah **Ya, proses** diklik. Transaksi yang sudah diproses tidak bisa dibatalkan dari aplikasi. Kalau terjadi kesalahan, laporkan ke pemilik dan catat koreksi stok dengan alasannya.

## 6. Daftar belanja

1. Buka **Stok**, lihat bagian **Stok Menipis / Daftar Belanja**.
2. Kolom **Saran beli** menunjukkan jumlah yang disarankan untuk dibeli, yaitu sampai stok menjadi dua kali stok minimum.
3. Klik **Cetak** untuk mencetak daftar dengan kotak centang, atau **Unduh CSV** untuk dibuka di Excel.

### Laporan penjualan (pemilik)
1. Buka **Laporan**.
2. Pilih periode: **Hari ini**, **Kemarin**, **7 hari terakhir**, **Bulan ini**, **Bulan lalu**, atau **Pilih tanggal** untuk rentang sendiri.
3. Bagian atas menampilkan **Omzet**, jumlah **Transaksi**, **Barang terjual**, dan **Rata-rata per transaksi**. Untuk periode lebih dari satu hari ada grafik dan tabel omzet per hari.
4. Di bawahnya ada **Barang terjual** (urut dari omzet terbesar), **Per kategori**, dan daftar **Transaksi**.
5. Klik **Unduh CSV** untuk dibuka di Excel, atau **Cetak** untuk mencetak ringkasan.

Tanggal mengikuti jam toko (WITA). Menjelang hari raya, bandingkan laporan **Bulan ini** dengan **Bulan lalu**, atau pilih tanggal hari raya tahun lalu, untuk memperkirakan stok yang perlu disiapkan.

## 7. SOP

### SOP harian

| Waktu | Kegiatan | Petugas |
|---|---|---|
| Buka toko | Nyalakan komputer dan Docker Desktop, buka aplikasi, login | Petugas |
| Buka toko | Lihat **Ringkasan** dan angka di menu **Stok**. Laporkan barang yang perlu direstok ke pemilik | Petugas |
| Setiap penjualan | Catat lewat **Kasir**, jangan dicatat manual saja | Petugas |
| Barang datang | Catat restok di hari yang sama, sesuai nota pemasok | Petugas |
| Barang rusak / hilang | Catat barang keluar atau koreksi dengan alasan | Petugas |
| Tutup toko | Klik **Keluar** | Petugas |

### SOP mingguan

| Kegiatan | Petugas |
|---|---|
| Cetak daftar belanja dan putuskan barang yang dibeli | Pemilik |
| Lihat **Laporan** 7 hari terakhir: barang terlaris dan omzet | Pemilik |
| Jalankan checklist verifikasi lokasi barang (di bawah) untuk satu atau dua rak | Petugas |
| Salin folder `backups/` ke flashdisk atau penyimpanan cloud | Pemilik |

### Checklist verifikasi lokasi barang

Lakukan bergiliran per rak, supaya semua rak terperiksa setiap bulan.

1. Di **Gudang**, catat semua barang yang tercatat di rak yang diperiksa.
2. Datangi rak tersebut dan centang setiap barang:

| ☐ | Pemeriksaan |
|---|---|
| ☐ | Barang ada di rak sesuai catatan aplikasi |
| ☐ | Label rak terpasang dan terbaca |
| ☐ | Jumlah fisik sama dengan stok di aplikasi |
| ☐ | Tidak ada barang lain di rak ini yang belum tercatat |

3. Kalau barang ada di rak lain: pemilik memperbarui lokasinya lewat **Tempatkan Barang**.
4. Kalau jumlah fisik berbeda: catat **Penyesuaian** sebesar selisihnya, dengan catatan "Verifikasi rak <kode>, <tanggal>".
5. Kalau label rusak: cetak ulang lewat **Cetak label**.

### Masa percobaan

Selama masa percobaan, aplikasi dijalankan berdampingan dengan catatan manual yang biasa dipakai toko. Setiap akhir hari, cocokkan total penjualan di aplikasi dengan catatan manual. Kalau ada perbedaan, catat dan laporkan ke tim pengembang.

## 8. Kalau ada masalah

| Masalah | Yang dilakukan |
|---|---|
| Halaman tidak terbuka | Pastikan Docker Desktop berjalan. Tunggu 1 menit setelah komputer dinyalakan, lalu muat ulang halaman |
| "Belum login" atau "Token tidak valid" | Login ulang. Token login berlaku 8 jam |
| "Terlalu banyak percobaan login" | Tunggu 15 menit |
| Kamera tidak bisa dibuka di kasir | Kamera hanya bisa dipakai di komputer yang menjalankan aplikasi (alamat `localhost`). Di HP lewat alamat IP Wi-Fi, browser menolak kamera. Pakai kolom **Kode QR / SKU** atau cari nama barang di kolom **Barang** |
| "Izin kamera ditolak" | Klik ikon gembok di address bar, izinkan Kamera, lalu muat ulang halaman |
| Jendela cetak tidak muncul | Izinkan pop-up di browser untuk `localhost:8080` |
| Lupa password | Hubungi tim pengembang. Ganti password belum bisa dilakukan dari aplikasi |
| Data hilang atau salah | Jangan input apa-apa lagi. Hubungi tim pengembang untuk memulihkan dari backup |
