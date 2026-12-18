import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_DATABASE_INT,
  SaleError,
  assertStockAvailable,
  calculateSale,
  mergeSaleItems,
} from './checkout.js';

const bendera = { productId: 1, name: 'Bendera Merah Putih', price: 45_000, quantity: 2 };
const tiang = { productId: 2, name: 'Tiang Bendera', price: 120_000, quantity: 1 };

test('kasir: total adalah jumlah harga x qty semua baris', () => {
  assert.equal(calculateSale([bendera, tiang], 210_000).total, 210_000);
});

test('kasir: kembalian = uang dibayar - total', () => {
  assert.deepEqual(calculateSale([bendera, tiang], 250_000), { total: 210_000, change: 40_000 });
});

test('kasir: uang pas menghasilkan kembalian 0', () => {
  assert.equal(calculateSale([bendera], 90_000).change, 0);
});

test('kasir: uang kurang ditolak dengan pesan yang jelas', () => {
  assert.throws(() => calculateSale([bendera, tiang], 209_999), (err: unknown) =>
    err instanceof SaleError && /Uang kurang/.test(err.message));
});

test('kasir: total yang melebihi batas database ditolak', () => {
  const mahal = { ...tiang, price: MAX_DATABASE_INT, quantity: 2 };
  assert.throws(() => calculateSale([mahal], Number.MAX_SAFE_INTEGER), /terlalu besar/);
});

test('kasir: barang yang sama di keranjang digabung', () => {
  const merged = mergeSaleItems([
    { productId: 3, quantity: 1 },
    { productId: 1, quantity: 2 },
    { productId: 3, quantity: 4 },
  ]);
  assert.deepEqual([...merged], [[3, 5], [1, 2]]);
});

test('kasir: stok kurang ditolak, stok pas diterima', () => {
  assert.doesNotThrow(() => assertStockAvailable('Tiang Bendera', 3, 3));
  assert.throws(() => assertStockAvailable('Tiang Bendera', 2, 3), /Stok Tiang Bendera tidak cukup \(tersisa 2\)/);
});
