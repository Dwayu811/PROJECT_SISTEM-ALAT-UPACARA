import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLowStockList, suggestedOrderQuantity } from './low-stock.js';

const products = [
  { id: 1, name: 'Bendera Merah Putih', sku: 'BDR-01', minStock: 10 },
  { id: 2, name: 'Tiang Bendera', sku: 'TNG-01', minStock: 5 },
  { id: 3, name: 'Tali Tiang', sku: 'TAL-01', minStock: 5 },
  { id: 4, name: 'Pita Upacara', sku: 'PIT-01', minStock: 0 },
];

test('gudang: barang di atas minimum tidak masuk daftar belanja', () => {
  const list = buildLowStockList(products, new Map([[1, 11], [2, 6], [3, 6], [4, 1]]));
  assert.deepEqual(list, []);
});

test('gudang: stok tepat di minimum masuk daftar belanja', () => {
  const list = buildLowStockList(products, new Map([[1, 11], [2, 5], [3, 6], [4, 1]]));
  assert.deepEqual(list.map((p) => p.sku), ['TNG-01']);
});

test('gudang: barang tanpa riwayat stok dihitung stok 0', () => {
  const list = buildLowStockList([products[0]!], new Map());
  assert.equal(list[0]?.stock, 0);
  assert.equal(list[0]?.shortfall, 10);
});

test('gudang: daftar diurutkan dari kekurangan terbesar, lalu nama', () => {
  const list = buildLowStockList(products, new Map([[1, 2], [2, 1], [3, 1], [4, 0]]));
  assert.deepEqual(list.map((p) => p.sku), ['BDR-01', 'TAL-01', 'TNG-01', 'PIT-01']);
});

test('gudang: saran beli mengisi sampai 2x minimum, minimal 1', () => {
  assert.equal(suggestedOrderQuantity(2, 10), 18);
  assert.equal(suggestedOrderQuantity(5, 5), 5);
  assert.equal(suggestedOrderQuantity(0, 0), 1);
  assert.equal(suggestedOrderQuantity(-3, 4), 11);
});
