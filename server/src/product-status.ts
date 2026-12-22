// Barang yang dihapus tetapi sudah punya riwayat (penjualan, restok, pergerakan stok)
// tidak dihapus dari database, melainkan diarsipkan supaya laporan dan riwayat tetap utuh.

export const ARCHIVED_PRODUCT_MESSAGE = 'sudah dihapus. Aktifkan lagi di halaman Barang bila masih dijual.';

export const isActive = (product: { archivedAt: Date | null }) => product.archivedAt === null;

export function archivedProductMessage(name: string) {
  return `${name} ${ARCHIVED_PRODUCT_MESSAGE}`;
}
