// Logika hitung kasir tanpa database, supaya bisa diuji terpisah.

export const MAX_DATABASE_INT = 2_147_483_647;

export class SaleError extends Error {}

export type SaleLine = { productId: number; name: string; price: number; quantity: number };

// Gabungkan baris keranjang dengan barang yang sama.
export function mergeSaleItems(
  items: Iterable<{ productId: number; quantity: number }>,
): Map<number, number> {
  const qtyById = new Map<number, number>();
  for (const item of items) {
    qtyById.set(item.productId, (qtyById.get(item.productId) ?? 0) + item.quantity);
  }
  return qtyById;
}

// Pastikan stok cukup untuk jumlah yang diminta.
export function assertStockAvailable(name: string, stock: number, quantity: number): void {
  if (stock < quantity) {
    throw new SaleError(`Stok ${name} tidak cukup (tersisa ${stock})`);
  }
}

// Hitung total dan kembalian. Gagal jika uang kurang atau total melebihi batas database.
export function calculateSale(lines: readonly SaleLine[], paid: number): { total: number; change: number } {
  const total = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  if (!Number.isSafeInteger(total) || total > MAX_DATABASE_INT) {
    throw new SaleError('Total transaksi terlalu besar');
  }
  if (paid < total) {
    throw new SaleError(`Uang kurang (total Rp ${total.toLocaleString('id-ID')})`);
  }
  return { total, change: paid - total };
}
