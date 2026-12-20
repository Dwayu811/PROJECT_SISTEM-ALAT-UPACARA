import assert from 'node:assert/strict';
import test from 'node:test';
import { ReportError, buildSalesReport, reportRange, storeDate } from './sales-report.js';

const products = [
  { id: 1, name: 'Dupa biasa', sku: 'DP-001', unit: 'pak', categoryId: 10 },
  { id: 2, name: 'Dulang', sku: 'WD-012', unit: 'pcs', categoryId: 20 },
  { id: 3, name: 'Canang', sku: 'DP-009', unit: null, categoryId: 10 },
];
const categories = [{ id: 10, name: 'Dupa dan wangi-wangian' }, { id: 20, name: 'Wadah dan perlengkapan sembahyang' }];
const users = [{ id: 7, name: 'Petugas' }];

test('laporan: tanggal mengikuti waktu toko WITA (UTC+8)', () => {
  // 23.30 UTC tanggal 1 = 07.30 WITA tanggal 2.
  assert.equal(storeDate(new Date('2026-12-01T23:30:00Z')), '2026-12-02');
  assert.equal(storeDate(new Date('2026-12-01T15:59:59Z')), '2026-12-01');
  const { start, end, dates } = reportRange('2026-12-01', '2026-12-03');
  assert.equal(start.toISOString(), '2026-11-30T16:00:00.000Z');
  assert.equal(end.toISOString(), '2026-12-03T16:00:00.000Z');
  assert.deepEqual(dates, ['2026-12-01', '2026-12-02', '2026-12-03']);
});

test('laporan: tanggal salah, terbalik, atau terlalu panjang ditolak', () => {
  assert.throws(() => reportRange('2026-02-30', '2026-03-01'), ReportError);
  assert.throws(() => reportRange('kemarin', '2026-03-01'), ReportError);
  assert.throws(() => reportRange('2026-03-02', '2026-03-01'), ReportError);
  assert.throws(() => reportRange('2025-01-01', '2026-12-31'), ReportError);
  assert.doesNotThrow(() => reportRange('2024-01-01', '2024-12-31')); // tahun kabisat: 366 hari
});

test('laporan: omzet, transaksi, barang terjual, per hari, per barang, per kategori', () => {
  const report = buildSalesReport({
    from: '2026-12-01',
    to: '2026-12-03',
    sales: [
      { id: 1, total: 170_000, createdAt: new Date('2026-12-01T01:00:00Z'), userId: 7 },
      { id: 2, total: 20_000, createdAt: new Date('2026-12-01T23:00:00Z'), userId: 7 }, // 07.00 WITA tgl 2
      { id: 3, total: 4_000, createdAt: new Date('2026-12-02T02:00:00Z'), userId: 99 },
    ],
    items: [
      { saleId: 1, productId: 1, quantity: 2, price: 10_000 },
      { saleId: 1, productId: 2, quantity: 1, price: 150_000 },
      { saleId: 2, productId: 1, quantity: 2, price: 10_000 },
      { saleId: 3, productId: 3, quantity: 4, price: 1_000 },
    ],
    products,
    categories,
    users,
  });

  assert.deepEqual(report.summary, { revenue: 194_000, transactions: 3, itemsSold: 9, averageSale: 64_667 });
  assert.deepEqual(report.days, [
    { date: '2026-12-01', revenue: 170_000, transactions: 1, itemsSold: 3 },
    { date: '2026-12-02', revenue: 24_000, transactions: 2, itemsSold: 6 },
    { date: '2026-12-03', revenue: 0, transactions: 0, itemsSold: 0 },
  ]);
  assert.deepEqual(report.products.map((p) => [p.sku, p.quantity, p.revenue]), [
    ['WD-012', 1, 150_000],
    ['DP-001', 4, 40_000],
    ['DP-009', 4, 4_000],
  ]);
  assert.deepEqual(report.categories, [
    { category: 'Wadah dan perlengkapan sembahyang', quantity: 1, revenue: 150_000 },
    { category: 'Dupa dan wangi-wangian', quantity: 8, revenue: 44_000 },
  ]);
  assert.deepEqual(report.transactions.map((t) => [t.id, t.itemCount, t.cashier]), [
    [3, 4, 'Pengguna #99'],
    [2, 2, 'Petugas'],
    [1, 3, 'Petugas'],
  ]);
});

test('laporan: periode tanpa transaksi berisi nol, bukan error', () => {
  const report = buildSalesReport({ from: '2026-12-05', to: '2026-12-05', sales: [], items: [], products, categories, users });
  assert.deepEqual(report.summary, { revenue: 0, transactions: 0, itemsSold: 0, averageSale: 0 });
  assert.equal(report.days.length, 1);
  assert.deepEqual(report.products, []);
});

test('laporan: barang yang sudah tidak ada tetap tercatat dengan namanya sendiri', () => {
  const report = buildSalesReport({
    from: '2026-12-01',
    to: '2026-12-01',
    sales: [{ id: 1, total: 5_000, createdAt: new Date('2026-12-01T02:00:00Z'), userId: 7 }],
    items: [{ saleId: 1, productId: 404, quantity: 1, price: 5_000 }],
    products,
    categories,
    users,
  });
  assert.equal(report.products[0]?.name, 'Barang #404');
  assert.equal(report.categories[0]?.category, 'Tanpa kategori');
});
