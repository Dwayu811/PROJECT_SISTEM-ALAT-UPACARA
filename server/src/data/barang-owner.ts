// Data barang dari owner: Dokumen Analisis Kebutuhan dan Persetujuan Owner v1.0,
// tabel 2.3 "Data Barang (Sampel)", 63 barang di 5 kategori.
// Catatan: KW-002 s.d. KW-009 di dokumen dijual per meter/lembar tetapi stoknya ditulis
// dalam gulung. Angkanya dimasukkan apa adanya dan perlu dikoreksi owner lewat
// Penyesuaian stok setelah isi per gulung diketahui.

export type OwnerProduct = {
  sku: string;
  name: string;
  category: string;
  unit: string;
  price: number;
  stock: number;
  minStock: number;
};

export const ownerCategories = [
  "Dupa dan wangi-wangian",
  "Wadah dan perlengkapan sembahyang",
  "Sarana banten dan hiasan",
  "Kain dan wastra",
  "Bahan persembahan",
];

// Usulan penataan gudang (dokumen bagian 3.3): satu rak untuk satu kategori.
// Gudang fisik punya 4 rak sedangkan kategorinya 5, jadi kode rak ini perlu
// dicocokkan dengan rak sebenarnya oleh owner.
export const ownerRacks: { code: string; category: string }[] = [
  { code: "R1", category: "Dupa dan wangi-wangian" },
  { code: "R2", category: "Wadah dan perlengkapan sembahyang" },
  { code: "R3", category: "Sarana banten dan hiasan" },
  { code: "R4", category: "Kain dan wastra" },
  { code: "R5", category: "Bahan persembahan" },
];

export const ownerProducts: OwnerProduct[] = [
  { sku: "DP-001", name: "Dupa biasa", category: "Dupa dan wangi-wangian", unit: "pak", price: 10000, stock: 30, minStock: 25 },
  { sku: "DP-002", name: "Dupa 2 jam", category: "Dupa dan wangi-wangian", unit: "pak", price: 5000, stock: 5, minStock: 3 },
  { sku: "DP-003", name: "Dupa 4 jam", category: "Dupa dan wangi-wangian", unit: "pak", price: 8000, stock: 5, minStock: 3 },
  { sku: "DP-004", name: "Dupa 8 jam", category: "Dupa dan wangi-wangian", unit: "pak", price: 11000, stock: 5, minStock: 3 },
  { sku: "DP-005", name: "Minyak canang", category: "Dupa dan wangi-wangian", unit: "botol", price: 10000, stock: 5, minStock: 2 },
  { sku: "WD-001", name: "Kukusan", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 15000, stock: 100, minStock: 50 },
  { sku: "WD-002", name: "Tempat arak berem", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 4000, stock: 30, minStock: 28 },
  { sku: "WD-003", name: "Tangkih klemik", category: "Wadah dan perlengkapan sembahyang", unit: "bks", price: 5000, stock: 25, minStock: 10 },
  { sku: "WD-004", name: "Carat biasa", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 3000, stock: 100, minStock: 50 },
  { sku: "WD-005", name: "Carat keramik", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 5000, stock: 20, minStock: 10 },
  { sku: "WD-006", name: "Coblong", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 3000, stock: 100, minStock: 50 },
  { sku: "WD-007", name: "Tempat dupa", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 8000, stock: 30, minStock: 25 },
  { sku: "WD-008", name: "Pengetisan", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 1000, stock: 100, minStock: 80 },
  { sku: "WD-009", name: "Toples", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 5000, stock: 48, minStock: 24 },
  { sku: "WD-010", name: "Pengasepan", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 5000, stock: 20, minStock: 15 },
  { sku: "WD-011", name: "Besek", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 6000, stock: 80, minStock: 40 },
  { sku: "WD-012", name: "Dulang", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 150000, stock: 5, minStock: 2 },
  { sku: "WD-013", name: "Keben", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 100000, stock: 20, minStock: 10 },
  { sku: "WD-014", name: "Sangku", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 16000, stock: 120, minStock: 100 },
  { sku: "WD-015", name: "Rantasan", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 12000, stock: 100, minStock: 50 },
  { sku: "WD-016", name: "Gelas biasa", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 5000, stock: 50, minStock: 25 },
  { sku: "WD-017", name: "Gelas sloki", category: "Wadah dan perlengkapan sembahyang", unit: "pcs", price: 5000, stock: 50, minStock: 25 },
  { sku: "SB-001", name: "Lis", category: "Sarana banten dan hiasan", unit: "ikat", price: 6000, stock: 15, minStock: 10 },
  { sku: "SB-002", name: "Tatak segehan", category: "Sarana banten dan hiasan", unit: "pcs", price: 5000, stock: 20, minStock: 15 },
  { sku: "SB-003", name: "Sampian gantung", category: "Sarana banten dan hiasan", unit: "pcs", price: 7000, stock: 20, minStock: 15 },
  { sku: "SB-004", name: "Sampian jrimpen", category: "Sarana banten dan hiasan", unit: "pcs", price: 9000, stock: 10, minStock: 5 },
  { sku: "SB-005", name: "Sampian gebog", category: "Sarana banten dan hiasan", unit: "pcs", price: 12000, stock: 36, minStock: 24 },
  { sku: "SB-006", name: "Lamak sampian", category: "Sarana banten dan hiasan", unit: "pcs", price: 8000, stock: 100, minStock: 75 },
  { sku: "SB-007", name: "Tamas ental", category: "Sarana banten dan hiasan", unit: "pcs", price: 2000, stock: 100, minStock: 75 },
  { sku: "SB-008", name: "Tamas sodan", category: "Sarana banten dan hiasan", unit: "pcs", price: 8000, stock: 200, minStock: 100 },
  { sku: "SB-009", name: "Benang wol", category: "Sarana banten dan hiasan", unit: "gulung", price: 3000, stock: 20, minStock: 10 },
  { sku: "SB-010", name: "Benang tebus putih", category: "Sarana banten dan hiasan", unit: "gulung", price: 2000, stock: 20, minStock: 10 },
  { sku: "SB-011", name: "Benang tebus hitam", category: "Sarana banten dan hiasan", unit: "gulung", price: 2000, stock: 20, minStock: 10 },
  { sku: "SB-012", name: "Benang tebus merah", category: "Sarana banten dan hiasan", unit: "gulung", price: 2000, stock: 20, minStock: 10 },
  { sku: "SB-013", name: "Cili besar", category: "Sarana banten dan hiasan", unit: "pcs", price: 10000, stock: 30, minStock: 20 },
  { sku: "SB-014", name: "Cili kecil", category: "Sarana banten dan hiasan", unit: "pcs", price: 7000, stock: 60, minStock: 50 },
  { sku: "SB-015", name: "Semat", category: "Sarana banten dan hiasan", unit: "pcs", price: 1000, stock: 60, minStock: 50 },
  { sku: "KW-001", name: "Lamak kain", category: "Kain dan wastra", unit: "lembar", price: 7000, stock: 30, minStock: 15 },
  { sku: "KW-002", name: "Kain parasut", category: "Kain dan wastra", unit: "meter", price: 12000, stock: 2, minStock: 1 },
  { sku: "KW-003", name: "Kain kasa", category: "Kain dan wastra", unit: "meter", price: 7000, stock: 30, minStock: 15 },
  { sku: "KW-004", name: "Kain bludru", category: "Kain dan wastra", unit: "meter", price: 20000, stock: 2, minStock: 1 },
  { sku: "KW-005", name: "Ider-ider putih kuning", category: "Kain dan wastra", unit: "lembar", price: 12000, stock: 2, minStock: 1 },
  { sku: "KW-006", name: "Ider-ider poleng", category: "Kain dan wastra", unit: "lembar", price: 12000, stock: 2, minStock: 1 },
  { sku: "KW-007", name: "Ider-ider kuning", category: "Kain dan wastra", unit: "lembar", price: 8000, stock: 2, minStock: 1 },
  { sku: "KW-008", name: "Ider-ider merah", category: "Kain dan wastra", unit: "lembar", price: 8000, stock: 2, minStock: 1 },
  { sku: "KW-009", name: "Ider-ider putih", category: "Kain dan wastra", unit: "lembar", price: 8000, stock: 2, minStock: 1 },
  { sku: "KW-010", name: "Wastra pelinggih putih kuning 1 M", category: "Kain dan wastra", unit: "pcs", price: 65000, stock: 30, minStock: 15 },
  { sku: "KW-011", name: "Wastra pelinggih putih kuning 2M", category: "Kain dan wastra", unit: "pcs", price: 75000, stock: 30, minStock: 15 },
  { sku: "KW-012", name: "Wastra pelinggih putih kuning 3M", category: "Kain dan wastra", unit: "pcs", price: 85000, stock: 30, minStock: 15 },
  { sku: "KW-013", name: "Wastra pelinggih poleng 1M", category: "Kain dan wastra", unit: "pcs", price: 65000, stock: 30, minStock: 15 },
  { sku: "KW-014", name: "Wastra pelinggih poleng 2M", category: "Kain dan wastra", unit: "pcs", price: 75000, stock: 30, minStock: 15 },
  { sku: "KW-015", name: "Wastra pelinggih poleng 3M", category: "Kain dan wastra", unit: "pcs", price: 85000, stock: 30, minStock: 15 },
  { sku: "KW-016", name: "Tedung besar putih", category: "Kain dan wastra", unit: "pcs", price: 35000, stock: 5, minStock: 3 },
  { sku: "KW-017", name: "Tedung besar kuning", category: "Kain dan wastra", unit: "pcs", price: 35000, stock: 5, minStock: 3 },
  { sku: "KW-018", name: "Tedung besar hitam", category: "Kain dan wastra", unit: "pcs", price: 35000, stock: 5, minStock: 3 },
  { sku: "KW-019", name: "Tedung besar poleng", category: "Kain dan wastra", unit: "pcs", price: 35000, stock: 5, minStock: 3 },
  { sku: "BP-001", name: "Nasin sodan", category: "Bahan persembahan", unit: "pcs", price: 5000, stock: 50, minStock: 30 },
  { sku: "BP-002", name: "Tumpeng", category: "Bahan persembahan", unit: "pcs", price: 5000, stock: 50, minStock: 30 },
  { sku: "BP-003", name: "Penek", category: "Bahan persembahan", unit: "pcs", price: 5000, stock: 50, minStock: 30 },
  { sku: "BP-004", name: "Tape", category: "Bahan persembahan", unit: "bungkus", price: 3000, stock: 200, minStock: 100 },
  { sku: "BP-005", name: "Bantal", category: "Bahan persembahan", unit: "pcs", price: 2000, stock: 200, minStock: 100 },
  { sku: "BP-006", name: "Arak", category: "Bahan persembahan", unit: "botol", price: 7000, stock: 20, minStock: 10 },
  { sku: "BP-007", name: "Berem", category: "Bahan persembahan", unit: "botol", price: 7000, stock: 20, minStock: 10 },
];
