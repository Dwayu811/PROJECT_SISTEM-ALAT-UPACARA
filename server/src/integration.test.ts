// Uji integrasi antar-modul (stok, gudang, kasir, laporan) lewat HTTP ke API yang sedang jalan.
// Dilewati kecuali API_URL diisi. Contoh:
//   API_URL=http://localhost:8080/api OWNER_EMAIL=... OWNER_PASSWORD=... \
//   STAFF_EMAIL=... STAFF_PASSWORD=... npm run test:integration
// Jalankan HANYA ke database uji: tes ini membuat kategori, rak, barang, dan transaksi.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';

const API_URL = process.env['API_URL'];
const skip = API_URL ? false : 'API_URL tidak diisi';

type Json = Record<string, unknown>;

async function call(path: string, init: { method?: string; token?: string; body?: unknown } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
    headers: {
      'Content-Type': 'application/json',
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
    },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as Json & Json[] };
}

async function login(emailVar: string, passwordVar: string) {
  const res = await call('/auth/login', {
    body: { email: process.env[emailVar], password: process.env[passwordVar] },
  });
  assert.equal(res.status, 200, `login ${emailVar} gagal`);
  return res.body['token'] as string;
}

describe('integrasi stok, gudang, dan kasir', { skip }, () => {
  const tag = `UJI-${Date.now()}`;
  let owner = '';
  let staff = '';
  let productId = 0;
  let rackId = 0;

  const stockOf = async () => {
    const res = await call('/products', { token: staff });
    return (res.body as unknown as { id: number; stock: number }[]).find((p) => p.id === productId)!.stock;
  };
  const lowStock = async () =>
    (await call('/low-stock', { token: staff })).body as unknown as { id: number; suggestedOrder: number }[];

  before(async () => {
    owner = await login('OWNER_EMAIL', 'OWNER_PASSWORD');
    staff = await login('STAFF_EMAIL', 'STAFF_PASSWORD');
  });

  test('akses: tanpa login 401, petugas tidak boleh menambah kategori', async () => {
    assert.equal((await call('/products')).status, 401);
    assert.equal((await call('/categories', { token: staff, body: { name: tag } })).status, 403);
    const wrong = await call('/auth/login', { body: { email: process.env['STAFF_EMAIL'], password: 'salah-sekali' } });
    assert.equal(wrong.status, 401);
  });

  test('pemilik menyiapkan kategori, rak, dan barang baru (stok 0)', async () => {
    const category = await call('/categories', { token: owner, body: { name: tag } });
    assert.equal(category.status, 201);
    const rack = await call('/racks', { token: owner, body: { code: tag } });
    assert.equal(rack.status, 201);
    rackId = rack.body['id'] as number;
    const product = await call('/products', {
      token: owner,
      body: { name: `Bendera ${tag}`, sku: tag, price: 15_000, minStock: 5, categoryId: category.body['id'] },
    });
    assert.equal(product.status, 201);
    assert.match(String(product.body['qrCode']), /^TAU-[23456789A-Z]{8}$/, 'barang baru harus punya kode QR permanen');
    productId = product.body['id'] as number;
    assert.equal(await stockOf(), 0);
    assert.ok((await lowStock()).some((p) => p.id === productId), 'barang baru harus masuk daftar belanja');
  });

  test('restok menambah stok dan mengeluarkan barang dari daftar belanja', async () => {
    const res = await call('/purchases', {
      token: staff,
      body: { supplierName: 'Pemasok Uji', items: [{ productId, quantity: 10, unitCost: 9_000 }] },
    });
    assert.equal(res.status, 201);
    assert.equal(res.body['total'], 90_000);
    assert.equal(await stockOf(), 10);
    assert.ok(!(await lowStock()).some((p) => p.id === productId));
  });

  test('kasir: total, kembalian, potong stok, dan nota konsisten', async () => {
    const sale = await call('/sales', {
      token: staff,
      body: { items: [{ productId, quantity: 2 }, { productId, quantity: 1 }], paid: 50_000 },
    });
    assert.equal(sale.status, 201);
    assert.equal(sale.body['total'], 45_000);
    assert.equal(sale.body['change'], 5_000);
    assert.equal(await stockOf(), 7);

    const receipt = await call(`/sales/${sale.body['saleId']}`, { token: staff });
    assert.equal(receipt.status, 200);
    assert.equal(receipt.body['total'], 45_000);
    assert.equal(receipt.body['paid'], 50_000);
    assert.equal(receipt.body['change'], 5_000);
    const items = receipt.body['items'] as unknown as { quantity: number; subtotal: number }[];
    assert.equal(items.reduce((n, i) => n + i.subtotal, 0), 45_000);
  });

  test('kasir: uang kurang dan stok kurang ditolak tanpa mengubah stok', async () => {
    const shortPay = await call('/sales', { token: staff, body: { items: [{ productId, quantity: 1 }], paid: 14_999 } });
    assert.equal(shortPay.status, 400);
    const tooMany = await call('/sales', { token: staff, body: { items: [{ productId, quantity: 8 }], paid: 1_000_000 } });
    assert.equal(tooMany.status, 400);
    assert.equal(await stockOf(), 7);
  });

  test('barang keluar dan koreksi stok, termasuk batas stok negatif', async () => {
    const out = await call('/stock-movements', { token: staff, body: { type: 'OUT', quantity: 3, productId } });
    assert.equal(out.status, 201);
    assert.equal(await stockOf(), 4);
    const minus = await call('/stock-movements', { token: staff, body: { type: 'ADJUST', quantity: -5, productId } });
    assert.equal(minus.status, 400);
    const fix = await call('/stock-movements', { token: staff, body: { type: 'ADJUST', quantity: -1, note: 'Rusak', productId } });
    assert.equal(fix.status, 201);
    assert.equal(await stockOf(), 3);
    const item = (await lowStock()).find((p) => p.id === productId);
    assert.equal(item?.suggestedOrder, 7, 'saran beli = 2 x minimum - stok');
  });

  test('gudang: barang ditempatkan di rak dan bisa dicari lokasinya', async () => {
    const place = await call(`/products/${productId}/rack`, { method: 'PATCH', token: owner, body: { rackId } });
    assert.equal(place.status, 200);
    const search = await call(`/products/search?q=${encodeURIComponent(tag)}`, { token: staff });
    assert.equal(search.status, 200);
    const found = (search.body as unknown as { id: number; rackCode: string | null; stock: number }[])
      .find((p) => p.id === productId);
    assert.equal(found?.rackCode, tag);
    assert.equal(found?.stock, 3);
  });

  test('laporan penjualan: khusus pemilik dan memuat transaksi hari ini', async () => {
    const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10); // tanggal WITA
    const path = `/reports/sales?from=${today}&to=${today}`;
    assert.equal((await call(path, { token: staff })).status, 403);
    assert.equal((await call(`/reports/sales?from=${today}&to=2000-01-01`, { token: owner })).status, 400);
    const report = await call(path, { token: owner });
    assert.equal(report.status, 200);
    const row = (report.body['products'] as unknown as { productId: number; quantity: number; revenue: number }[])
      .find((p) => p.productId === productId);
    assert.deepEqual([row?.quantity, row?.revenue], [3, 45_000]);
    const summary = report.body['summary'] as unknown as { revenue: number; transactions: number };
    assert.ok(summary.revenue >= 45_000 && summary.transactions >= 1);
  });

  test('ubah barang: nama, harga, satuan berubah; SKU tidak bisa diubah; petugas ditolak', async () => {
    const path = `/products/${productId}`;
    assert.equal((await call(path, { method: 'PATCH', token: staff, body: { price: 1 } })).status, 403);
    assert.equal((await call(path, { method: 'PATCH', token: owner, body: { sku: 'GANTI' } })).status, 400);
    assert.equal((await call(path, { method: 'PATCH', token: owner, body: { price: -1 } })).status, 400);
    const edit = await call(path, {
      method: 'PATCH',
      token: owner,
      body: { name: `Bendera Baru ${tag}`, price: 17_500, unit: 'lembar', rackId: null },
    });
    assert.equal(edit.status, 200);
    assert.equal(edit.body['sku'], tag);
    const product = ((await call('/products', { token: staff })).body as unknown as Json[]).find((p) => p['id'] === productId)!;
    assert.deepEqual([product['name'], product['price'], product['unit'], product['rackId'], product['stock']], [`Bendera Baru ${tag}`, 17_500, 'lembar', null, 3]);
    assert.match(String(product['qrCode']), /^TAU-/);
  });

  test('hapus barang yang punya riwayat: diarsipkan, hilang dari kasir dan stok, bisa diaktifkan lagi', async () => {
    const del = await call(`/products/${productId}`, { method: 'DELETE', token: owner });
    assert.equal(del.status, 200);
    assert.equal(del.body['result'], 'archived');
    const active = (await call('/products', { token: staff })).body as unknown as Json[];
    assert.ok(!active.some((p) => p['id'] === productId));
    assert.equal((await call('/products?arsip=1', { token: staff })).status, 403);
    const archived = (await call('/products?arsip=1', { token: owner })).body as unknown as Json[];
    assert.equal(archived.find((p) => p['id'] === productId)?.['stock'], 3);
    const sale = await call('/sales', { token: staff, body: { items: [{ productId, quantity: 1 }], paid: 100_000 } });
    assert.equal(sale.status, 400);
    const restock = await call('/purchases', { token: staff, body: { supplierName: 'X', items: [{ productId, quantity: 1, unitCost: 1 }] } });
    assert.equal(restock.status, 400);
    const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
    const report = await call(`/reports/sales?from=${today}&to=${today}`, { token: owner });
    assert.ok((report.body['products'] as unknown as Json[]).some((p) => p['productId'] === productId), 'tetap ada di laporan');

    assert.equal((await call(`/products/${productId}/restore`, { token: owner, body: {} })).status, 200);
    assert.ok(((await call('/products', { token: staff })).body as unknown as Json[]).some((p) => p['id'] === productId));
  });

  test('hapus barang tanpa riwayat: terhapus permanen', async () => {
    const categories = (await call('/categories', { token: staff })).body as unknown as Json[];
    const categoryId = categories.find((c) => c['name'] === tag)!['id'];
    const created = await call('/products', { token: owner, body: { name: `Salah ketik ${tag}`, sku: `${tag}-X`, price: 1, categoryId } });
    assert.equal(created.status, 201);
    const id = created.body['id'];
    assert.equal((await call(`/products/${id}`, { method: 'DELETE', token: staff })).status, 403);
    const del = await call(`/products/${id}`, { method: 'DELETE', token: owner });
    assert.deepEqual([del.status, del.body['result']], [200, 'deleted']);
    assert.equal((await call(`/products/${id}`, { method: 'DELETE', token: owner })).status, 404);
    const again = await call('/products', { token: owner, body: { name: 'Lagi', sku: `${tag}-X`, price: 1, categoryId } });
    assert.equal(again.status, 201, 'SKU barang yang terhapus permanen boleh dipakai lagi');
  });
});
