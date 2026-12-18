// Data contoh toko alat upacara: kategori, rak, barang, dan stok awal.
// Pemakaian:  npm run seed:demo   (di dalam container: docker compose exec api npm run seed:demo)
// Aman dijalankan berulang: kategori, rak, dan barang yang sudah ada (berdasarkan nama, kode, SKU)
// dilewati, dan stok awal hanya dicatat untuk barang yang baru dibuat.
import 'dotenv/config';
import { db } from './prisma/db.js';
import { withUniqueQrCode } from './qr-code.js';

type DemoProduct = {
  sku: string;
  name: string;
  category: string;
  rack: string;
  price: number;
  cost: number;
  minStock: number;
  stock: number;
};

const categories = [
  'Bendera',
  'Tiang & Aksesori Bendera',
  'Atribut Seragam',
  'Perlengkapan Paskibra',
  'Perlengkapan Upacara Lainnya',
];

const racks = [
  { code: 'A1', description: 'Bendera ukuran kecil dan sedang' },
  { code: 'A2', description: 'Bendera ukuran besar' },
  { code: 'B1', description: 'Tiang dan tali bendera' },
  { code: 'B2', description: 'Aksesori tiang' },
  { code: 'C1', description: 'Atribut seragam' },
  { code: 'C2', description: 'Perlengkapan paskibra' },
  { code: 'D1', description: 'Perlengkapan upacara lainnya' },
];

// Sebagian barang sengaja diberi stok di bawah minimum supaya daftar belanja terisi.
const products: DemoProduct[] = [
  { sku: 'BDR-MP-60', name: 'Bendera Merah Putih 60 x 90 cm', category: 'Bendera', rack: 'A1', price: 35_000, cost: 22_000, minStock: 10, stock: 24 },
  { sku: 'BDR-MP-90', name: 'Bendera Merah Putih 90 x 135 cm', category: 'Bendera', rack: 'A1', price: 55_000, cost: 36_000, minStock: 10, stock: 18 },
  { sku: 'BDR-MP-120', name: 'Bendera Merah Putih 120 x 180 cm', category: 'Bendera', rack: 'A2', price: 85_000, cost: 58_000, minStock: 6, stock: 4 },
  { sku: 'BDR-MP-200', name: 'Bendera Merah Putih 200 x 300 cm', category: 'Bendera', rack: 'A2', price: 175_000, cost: 120_000, minStock: 3, stock: 5 },
  { sku: 'BDR-UMBUL', name: 'Umbul-umbul Merah Putih 3 m', category: 'Bendera', rack: 'A2', price: 45_000, cost: 28_000, minStock: 12, stock: 30 },
  { sku: 'TNG-ALU-6', name: 'Tiang Bendera Aluminium 6 m', category: 'Tiang & Aksesori Bendera', rack: 'B1', price: 650_000, cost: 480_000, minStock: 2, stock: 3 },
  { sku: 'TNG-STL-7', name: 'Tiang Bendera Stainless 7 m', category: 'Tiang & Aksesori Bendera', rack: 'B1', price: 1_250_000, cost: 950_000, minStock: 1, stock: 1 },
  { sku: 'TAL-NYL-20', name: 'Tali Tiang Bendera Nilon 20 m', category: 'Tiang & Aksesori Bendera', rack: 'B1', price: 40_000, cost: 25_000, minStock: 8, stock: 15 },
  { sku: 'KTR-TIANG', name: 'Katrol Tiang Bendera', category: 'Tiang & Aksesori Bendera', rack: 'B2', price: 75_000, cost: 48_000, minStock: 5, stock: 2 },
  { sku: 'ATR-GRD-MP', name: 'Pin Garuda Merah Putih', category: 'Atribut Seragam', rack: 'C1', price: 12_000, cost: 6_500, minStock: 30, stock: 80 },
  { sku: 'ATR-DSI', name: 'Dasi Abu-abu SMA', category: 'Atribut Seragam', rack: 'C1', price: 15_000, cost: 8_000, minStock: 20, stock: 45 },
  { sku: 'ATR-TOPI-SD', name: 'Topi Upacara SD Merah', category: 'Atribut Seragam', rack: 'C1', price: 25_000, cost: 15_000, minStock: 20, stock: 12 },
  { sku: 'ATR-SBK', name: 'Sabuk Kopel Hitam', category: 'Atribut Seragam', rack: 'C1', price: 30_000, cost: 18_000, minStock: 15, stock: 26 },
  { sku: 'PSK-SRTG', name: 'Sarung Tangan Putih Paskibra', category: 'Perlengkapan Paskibra', rack: 'C2', price: 18_000, cost: 10_000, minStock: 20, stock: 40 },
  { sku: 'PSK-KPYH', name: 'Kopiah Paskibra Hitam', category: 'Perlengkapan Paskibra', rack: 'C2', price: 65_000, cost: 42_000, minStock: 10, stock: 7 },
  { sku: 'PSK-SPTU', name: 'Sepatu PDH Paskibra', category: 'Perlengkapan Paskibra', rack: 'C2', price: 185_000, cost: 130_000, minStock: 6, stock: 9 },
  { sku: 'LNN-TKS-PNC', name: 'Teks Pancasila Bingkai A3', category: 'Perlengkapan Upacara Lainnya', rack: 'D1', price: 60_000, cost: 38_000, minStock: 5, stock: 8 },
  { sku: 'LNN-MIMBAR', name: 'Taplak Mimbar Upacara', category: 'Perlengkapan Upacara Lainnya', rack: 'D1', price: 95_000, cost: 60_000, minStock: 3, stock: 0 },
];

async function findOrCreateCategory(name: string) {
  const existing = await db.orm.public.Category.where({ name }).first();
  return existing ?? (await db.orm.public.Category.create({ name }));
}

async function findOrCreateRack(code: string, description: string) {
  const existing = await db.orm.public.Rack.where({ code }).first();
  return existing ?? (await db.orm.public.Rack.create({ code, description }));
}

async function seedDemo() {
  const ownerEmail = process.env['OWNER_EMAIL'] || 'owner@toko.local';
  const owner =
    (await db.orm.public.User.where({ email: ownerEmail }).first()) ??
    (await db.orm.public.User.where({ role: 'OWNER' }).first());
  if (!owner) throw new Error('Akun pemilik belum ada. Jalankan npm run seed dulu.');

  const categoryId = new Map<string, number>();
  for (const name of categories) categoryId.set(name, (await findOrCreateCategory(name)).id);
  const rackId = new Map<string, number>();
  for (const rack of racks) rackId.set(rack.code, (await findOrCreateRack(rack.code, rack.description)).id);

  const created: { product: DemoProduct; id: number }[] = [];
  for (const product of products) {
    if (await db.orm.public.Product.where({ sku: product.sku }).first()) continue;
    const row = await withUniqueQrCode((qrCode) => db.orm.public.Product.create({
      sku: product.sku,
      name: product.name,
      price: product.price,
      minStock: product.minStock,
      categoryId: categoryId.get(product.category)!,
      rackId: rackId.get(product.rack)!,
      qrCode,
    }));
    created.push({ product, id: row.id });
  }

  const withStock = created.filter(({ product }) => product.stock > 0);
  if (withStock.length > 0) {
    await db.transaction(async (tx) => {
      const total = withStock.reduce((sum, { product }) => sum + product.stock * product.cost, 0);
      const purchase = await tx.orm.public.Purchase.create({
        supplierName: 'Stok awal (data contoh)',
        note: 'Dibuat otomatis oleh npm run seed:demo',
        total,
        userId: owner.id,
      });
      for (const { product, id } of withStock) {
        await tx.orm.public.PurchaseItem.create({
          purchaseId: purchase.id,
          productId: id,
          quantity: product.stock,
          unitCost: product.cost,
        });
        await tx.orm.public.StockMovement.create({
          type: 'IN',
          quantity: product.stock,
          note: `Stok awal (restok #${purchase.id})`,
          productId: id,
          purchaseId: purchase.id,
          userId: owner.id,
        });
      }
    });
  }

  console.log(
    `Data contoh: ${categories.length} kategori, ${racks.length} rak siap. ` +
      `${created.length} barang baru dibuat, ${products.length - created.length} sudah ada dan dilewati.`,
  );
}

seedDemo()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
