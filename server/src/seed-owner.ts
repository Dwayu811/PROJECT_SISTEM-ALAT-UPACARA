// Isi data barang dari owner (src/data/barang-owner.ts): kategori, barang, dan stok awal.
//
//   npm run seed:owner             tambahkan barang yang belum ada (berdasarkan SKU); aman diulang
//   npm run seed:owner -- --ganti  HAPUS semua barang, kategori, rak, riwayat stok, restok, dan
//                                  transaksi kasir, lalu isi ulang dari data owner. Akun login tetap.
//
// Di Docker: docker compose exec api npm run seed:owner -- --ganti
// Backup dulu sebelum --ganti: ./scripts/backup-db.sh
import 'dotenv/config';
import { db } from './prisma/db.js';
import { ownerCategories, ownerProducts, ownerRacks } from './data/barang-owner.js';
import { withUniqueQrCode } from './qr-code.js';

const replaceAll = process.argv.includes('--ganti');

async function wipeInventory() {
  // Urutan mengikuti relasi: anak dulu, induk belakangan. Semua dalam satu transaksi.
  return db.transaction(async (tx) => {
    return {
      saleItems: await tx.orm.public.SaleItem.where((r) => r.id.gte(0)).deleteAndCount(),
      sales: await tx.orm.public.Sale.where((r) => r.id.gte(0)).deleteAndCount(),
      movements: await tx.orm.public.StockMovement.where((r) => r.id.gte(0)).deleteAndCount(),
      purchaseItems: await tx.orm.public.PurchaseItem.where((r) => r.id.gte(0)).deleteAndCount(),
      purchases: await tx.orm.public.Purchase.where((r) => r.id.gte(0)).deleteAndCount(),
      products: await tx.orm.public.Product.where((r) => r.id.gte(0)).deleteAndCount(),
      racks: await tx.orm.public.Rack.where((r) => r.id.gte(0)).deleteAndCount(),
      categories: await tx.orm.public.Category.where((r) => r.id.gte(0)).deleteAndCount(),
    };
  });
}

async function seedOwner() {
  const ownerEmail = process.env['OWNER_EMAIL'] || 'owner@toko.local';
  const owner =
    (await db.orm.public.User.where({ email: ownerEmail }).first()) ??
    (await db.orm.public.User.where({ role: 'OWNER' }).first());
  if (!owner) throw new Error('Akun pemilik belum ada. Jalankan npm run seed dulu.');

  if (replaceAll) {
    const removed = await wipeInventory();
    console.log(
      `Data lama dihapus: ${removed.products} barang, ${removed.categories} kategori, ${removed.racks} rak, ` +
        `${removed.movements} pergerakan stok, ${removed.purchases} restok, ${removed.sales} transaksi kasir.`,
    );
  }

  const categoryId = new Map<string, number>();
  for (const name of ownerCategories) {
    const existing = await db.orm.public.Category.where({ name }).first();
    categoryId.set(name, (existing ?? (await db.orm.public.Category.create({ name }))).id);
  }

  const rackIdByCategory = new Map<string, number>();
  for (const { code, category } of ownerRacks) {
    const existing = await db.orm.public.Rack.where({ code }).first();
    const rack = existing ?? (await db.orm.public.Rack.create({ code, description: category }));
    rackIdByCategory.set(category, rack.id);
  }

  let created = 0;
  let skipped = 0;
  let placed = 0;
  for (const item of ownerProducts) {
    const rackId = rackIdByCategory.get(item.category);
    const existing = await db.orm.public.Product.where({ sku: item.sku }).first();
    if (existing) {
      skipped++;
      // Barang lama yang belum punya rak ditempatkan; penempatan yang sudah diatur tidak diubah.
      if (existing.rackId == null && rackId != null) {
        await db.orm.public.Product.where({ id: existing.id }).update({ rackId });
        placed++;
      }
      continue;
    }
    await db.transaction(async (tx) => {
      const product = await withUniqueQrCode((qrCode) =>
        tx.orm.public.Product.create({
          sku: item.sku,
          name: item.name,
          unit: item.unit,
          price: item.price,
          minStock: item.minStock,
          categoryId: categoryId.get(item.category)!,
          rackId: rackId ?? null,
          qrCode,
        }),
      );
      if (item.stock > 0) {
        // Stok awal dicatat sebagai barang masuk tanpa transaksi pembelian,
        // karena harga beli belum ada di data owner.
        await tx.orm.public.StockMovement.create({
          type: 'IN',
          quantity: item.stock,
          note: 'Stok awal dari data owner',
          productId: product.id,
          userId: owner.id,
        });
      }
    });
    created++;
  }

  console.log(
    `Data owner: ${ownerCategories.length} kategori, ${ownerRacks.length} rak, ${created} barang dibuat, ` +
      `${skipped} sudah ada dan dilewati, ${placed} barang lama ditempatkan ke rak.`,
  );
}

seedOwner()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
