// Laporan penjualan: omzet dan barang terjual per periode.
// Tanggal dihitung dalam waktu toko (Denpasar, WITA = UTC+8, tanpa musim panas),
// bukan zona waktu server, supaya transaksi jam 06.00 pagi masuk ke hari yang benar.

export const STORE_UTC_OFFSET_HOURS = 8;
export const MAX_REPORT_DAYS = 366;

const OFFSET_MS = STORE_UTC_OFFSET_HOURS * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class ReportError extends Error {}

/** Tanggal toko (YYYY-MM-DD) untuk sebuah waktu. */
export function storeDate(at: Date): string {
  return new Date(at.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

function parseStoreDate(value: string, label: string): number {
  const ms = DATE_PATTERN.test(value) ? Date.parse(`${value}T00:00:00Z`) : NaN;
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== value) {
    throw new ReportError(`Tanggal ${label} tidak valid`);
  }
  return ms;
}

/**
 * Rentang waktu UTC untuk periode tanggal toko from..to (keduanya termasuk).
 * `end` eksklusif: awal hari setelah `to`.
 */
export function reportRange(from: string, to: string) {
  const fromMs = parseStoreDate(from, 'awal');
  const toMs = parseStoreDate(to, 'akhir');
  if (toMs < fromMs) throw new ReportError('Tanggal akhir sebelum tanggal awal');
  const days = (toMs - fromMs) / DAY_MS + 1;
  if (days > MAX_REPORT_DAYS) throw new ReportError(`Periode maksimal ${MAX_REPORT_DAYS} hari`);
  return {
    start: new Date(fromMs - OFFSET_MS),
    end: new Date(toMs + DAY_MS - OFFSET_MS),
    dates: Array.from({ length: days }, (_, i) => new Date(fromMs + i * DAY_MS).toISOString().slice(0, 10)),
  };
}

export type ReportSale = { id: number; total: number; createdAt: Date; userId: number };
export type ReportSaleItem = { saleId: number; productId: number; quantity: number; price: number };
export type ReportProduct = { id: number; name: string; sku: string; unit: string | null; categoryId: number };

export function buildSalesReport(input: {
  from: string;
  to: string;
  sales: readonly ReportSale[];
  items: readonly ReportSaleItem[];
  products: readonly ReportProduct[];
  categories: readonly { id: number; name: string }[];
  users: readonly { id: number; name: string }[];
}) {
  const { dates } = reportRange(input.from, input.to);
  const productById = new Map(input.products.map((p) => [p.id, p]));
  const categoryName = new Map(input.categories.map((c) => [c.id, c.name]));
  const userName = new Map(input.users.map((u) => [u.id, u.name]));
  const saleDate = new Map(input.sales.map((s) => [s.id, storeDate(s.createdAt)]));

  const days = new Map(dates.map((date) => [date, { date, revenue: 0, transactions: 0, itemsSold: 0 }]));
  for (const sale of input.sales) {
    const day = days.get(saleDate.get(sale.id)!);
    if (!day) continue;
    day.revenue += sale.total;
    day.transactions += 1;
  }

  const byProduct = new Map<number, { quantity: number; revenue: number }>();
  const itemCountBySale = new Map<number, number>();
  for (const item of input.items) {
    const date = saleDate.get(item.saleId);
    const day = date === undefined ? undefined : days.get(date);
    if (!day) continue;
    day.itemsSold += item.quantity;
    itemCountBySale.set(item.saleId, (itemCountBySale.get(item.saleId) ?? 0) + item.quantity);
    const row = byProduct.get(item.productId) ?? { quantity: 0, revenue: 0 };
    row.quantity += item.quantity;
    row.revenue += item.quantity * item.price;
    byProduct.set(item.productId, row);
  }

  const products = [...byProduct.entries()]
    .map(([productId, totals]) => {
      const product = productById.get(productId);
      return {
        productId,
        name: product?.name ?? `Barang #${productId}`,
        sku: product?.sku ?? '',
        unit: product?.unit ?? null,
        category: product ? (categoryName.get(product.categoryId) ?? '') : '',
        ...totals,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity || a.name.localeCompare(b.name, 'id'));

  const byCategory = new Map<string, { category: string; quantity: number; revenue: number }>();
  for (const row of products) {
    const key = row.category || 'Tanpa kategori';
    const cat = byCategory.get(key) ?? { category: key, quantity: 0, revenue: 0 };
    cat.quantity += row.quantity;
    cat.revenue += row.revenue;
    byCategory.set(key, cat);
  }

  const dayList = [...days.values()];
  const revenue = dayList.reduce((sum, d) => sum + d.revenue, 0);
  const transactions = dayList.reduce((sum, d) => sum + d.transactions, 0);

  return {
    from: input.from,
    to: input.to,
    summary: {
      revenue,
      transactions,
      itemsSold: dayList.reduce((sum, d) => sum + d.itemsSold, 0),
      averageSale: transactions ? Math.round(revenue / transactions) : 0,
    },
    days: dayList,
    products,
    categories: [...byCategory.values()].sort((a, b) => b.revenue - a.revenue),
    transactions: [...input.sales]
      .filter((s) => days.has(saleDate.get(s.id)!))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id)
      .map((s) => ({
        id: s.id,
        createdAt: s.createdAt.toISOString(),
        total: s.total,
        itemCount: itemCountBySale.get(s.id) ?? 0,
        cashier: userName.get(s.userId) ?? `Pengguna #${s.userId}`,
      })),
  };
}

export type SalesReport = ReturnType<typeof buildSalesReport>;
