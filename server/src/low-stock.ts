// Daftar barang yang stoknya di batas minimum atau di bawahnya (daftar belanja).

export type LowStockProduct = { id: number; name: string; sku: string; minStock: number };

export type LowStockItem = {
  id: number;
  name: string;
  sku: string;
  stock: number;
  minStock: number;
  shortfall: number;
  suggestedOrder: number;
};

// Saran jumlah beli: isi sampai dua kali stok minimum, minimal 1.
export function suggestedOrderQuantity(stock: number, minStock: number): number {
  return Math.max(minStock * 2 - stock, 1);
}

export function buildLowStockList(
  products: readonly LowStockProduct[],
  stockById: ReadonlyMap<number, number>,
): LowStockItem[] {
  return products
    .map((p) => {
      const stock = stockById.get(p.id) ?? 0;
      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        stock,
        minStock: p.minStock,
        shortfall: p.minStock - stock,
        suggestedOrder: suggestedOrderQuantity(stock, p.minStock),
      };
    })
    .filter((p) => p.stock <= p.minStock)
    .sort((a, b) => b.shortfall - a.shortfall || a.name.localeCompare(b.name, 'id'));
}
