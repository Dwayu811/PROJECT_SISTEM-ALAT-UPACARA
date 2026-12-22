import { Router } from 'express';
import { z } from 'zod';
import { db } from './prisma/db.js';
import { requireAuth, requireRole, type AuthUser } from './middleware.js';
import { stockBalance, stockMovementDelta } from './stock.js';
import { withUniqueQrCode } from './qr-code.js';
import { archivedProductMessage, isActive } from './product-status.js';

export const catalogRouter = Router();
catalogRouter.use(requireAuth);

// Stok = jumlah semua pergerakan: IN menambah, OUT mengurangi, ADJUST bisa + atau -
export async function stockByProduct() {
  const moves = await db.orm.public.StockMovement
    .select('productId', 'type', 'quantity')
    .all();
  const map = new Map<number, number>();
  for (const m of moves) {
    const delta = stockMovementDelta(m.type, m.quantity);
    map.set(m.productId, (map.get(m.productId) ?? 0) + delta);
  }
  return map;
}

// ---------- Kategori ----------
catalogRouter.get('/categories', async (_req, res) => {
  res.json(await db.orm.public.Category.all());
});

const categorySchema = z.object({ name: z.string().trim().min(1) });

catalogRouter.post('/categories', requireRole('OWNER'), async (req, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Nama kategori wajib diisi' });
  try {
    const category = await db.orm.public.Category.create({ name: parsed.data.name });
    res.status(201).json(category);
  } catch {
    res.status(409).json({ message: 'Kategori sudah ada atau gagal disimpan' });
  }
});

// ---------- Barang ----------
// ?arsip=1 (khusus pemilik) mengembalikan barang yang sudah dihapus/diarsipkan.
catalogRouter.get('/products', async (req, res) => {
  const archived = req.query['arsip'] === '1';
  if (archived && (res.locals['user'] as AuthUser).role !== 'OWNER') {
    return res.status(403).json({ message: 'Tidak punya akses' });
  }
  const [products, stock] = await Promise.all([
    (archived
      ? db.orm.public.Product.where((p) => p.archivedAt.isNotNull())
      : db.orm.public.Product.where((p) => p.archivedAt.isNull())
    ).orderBy((p) => p.sku.asc()).all(),
    stockByProduct(),
  ]);
  res.json(
    products.map((p) => {
      const s = stock.get(p.id) ?? 0;
      return { ...p, stock: s, lowStock: s <= p.minStock };
    }),
  );
});

const productSchema = z.object({
  name: z.string().trim().min(1),
  sku: z.string().trim().min(1),
  unit: z.string().trim().min(1).max(20).optional(),
  price: z.number().int().min(0),
  minStock: z.number().int().min(0).default(0),
  categoryId: z.number().int(),
  rackId: z.number().int().optional(),
});

catalogRouter.post('/products', requireRole('OWNER'), async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Data barang tidak valid' });
  const { rackId, unit, ...fields } = parsed.data;
  const rest = { ...fields, unit: unit ?? null };
  if (await db.orm.public.Product.where({ sku: rest.sku }).first()) {
    return res.status(409).json({ message: 'SKU sudah dipakai' });
  }
  try {
    // Kode QR permanen dibuat sekali saat barang dibuat.
    const product = await withUniqueQrCode((qrCode) =>
      db.orm.public.Product.create(
        rackId === undefined ? { ...rest, qrCode } : { ...rest, rackId, qrCode },
      ),
    );
    res.status(201).json(product);
  } catch {
    res.status(409).json({ message: 'SKU sudah dipakai, atau kategori/rak tidak ditemukan' });
  }
});

// ---------- Ubah barang ----------
// Kode barang (SKU) dan kode QR tidak bisa diubah supaya label yang sudah dicetak tetap berlaku.
const productUpdateSchema = z
  .object({
    name: z.string().trim().min(1),
    unit: z.string().trim().max(20).nullable(),
    price: z.number().int().min(0),
    minStock: z.number().int().min(0),
    categoryId: z.number().int(),
    rackId: z.number().int().nullable(),
  })
  .partial()
  .strict();

function productIdParam(value: unknown) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

catalogRouter.patch('/products/:id', requireRole('OWNER'), async (req, res) => {
  const id = productIdParam(req.params['id']);
  const parsed = productUpdateSchema.safeParse(req.body);
  if (id === null || !parsed.success) {
    const sku = parsed.success ? false : parsed.error.issues.some((i) => i.code === 'unrecognized_keys');
    return res.status(400).json({ message: sku ? 'Kode barang (SKU) dan kode QR tidak bisa diubah' : 'Data barang tidak valid' });
  }
  const changes = Object.fromEntries(
    Object.entries(parsed.data)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, key === 'unit' && value === '' ? null : value]),
  );
  if (Object.keys(changes).length === 0) return res.status(400).json({ message: 'Tidak ada yang diubah' });
  try {
    const updated = await db.orm.public.Product.where({ id }).update(changes);
    if (!updated) return res.status(404).json({ message: 'Barang tidak ditemukan' });
    res.json(updated);
  } catch {
    res.status(400).json({ message: 'Kategori atau rak tidak ditemukan' });
  }
});

// ---------- Hapus barang ----------
// Barang tanpa riwayat dihapus permanen. Barang yang sudah pernah dijual, direstok,
// atau punya pergerakan stok diarsipkan, supaya laporan dan riwayat tetap utuh.
catalogRouter.delete('/products/:id', requireRole('OWNER'), async (req, res) => {
  const id = productIdParam(req.params['id']);
  if (id === null) return res.status(400).json({ message: 'ID tidak valid' });
  try {
    const result = await db.transaction(async (tx) => {
      const product = await tx.orm.public.Product.where({ id }).forUpdate().first();
      if (!product) return null;
      const [movement, saleItem, purchaseItem] = await Promise.all([
        tx.orm.public.StockMovement.where({ productId: id }).first(),
        tx.orm.public.SaleItem.where({ productId: id }).first(),
        tx.orm.public.PurchaseItem.where({ productId: id }).first(),
      ]);
      if (movement || saleItem || purchaseItem) {
        if (isActive(product)) {
          await tx.orm.public.Product.where({ id }).update({ archivedAt: new Date() });
        }
        return { result: 'archived' as const, name: product.name };
      }
      await tx.orm.public.Product.where({ id }).delete();
      return { result: 'deleted' as const, name: product.name };
    });
    if (!result) return res.status(404).json({ message: 'Barang tidak ditemukan' });
    res.json(result);
  } catch (error) {
    console.error('Gagal menghapus barang', error);
    res.status(500).json({ message: 'Gagal menghapus barang' });
  }
});

// ---------- Aktifkan lagi barang arsip ----------
catalogRouter.post('/products/:id/restore', requireRole('OWNER'), async (req, res) => {
  const id = productIdParam(req.params['id']);
  if (id === null) return res.status(400).json({ message: 'ID tidak valid' });
  const updated = await db.orm.public.Product.where({ id }).update({ archivedAt: null });
  if (!updated) return res.status(404).json({ message: 'Barang tidak ditemukan' });
  res.json(updated);
});

// ---------- Pergerakan stok ----------
const movementSchema = z
  .object({
    type: z.enum(['OUT', 'ADJUST']),
    quantity: z.number().int(),
    note: z.string().optional(),
    productId: z.number().int(),
  })
  .refine((m) => (m.type === 'ADJUST' ? m.quantity !== 0 : m.quantity > 0), {
    message: 'Jumlah tidak valid',
  });

catalogRouter.post('/stock-movements', async (req, res) => {
  const parsed = movementSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Data pergerakan stok tidak valid' });
  const { type, quantity, note, productId } = parsed.data;
  const user = res.locals['user'] as AuthUser;
  try {
    const result = await db.transaction(async (tx) => {
      const product = await tx.orm.public.Product
        .where({ id: productId })
        .forNoKeyUpdate()
        .first();
      if (!product) throw new StockMovementError('Barang tidak ditemukan', 404);
      if (!isActive(product)) throw new StockMovementError(archivedProductMessage(product.name), 400);

      const movements = await tx.orm.public.StockMovement
        .select('type', 'quantity')
        .where({ productId })
        .all();
      const current = stockBalance(movements);
      const delta = stockMovementDelta(type, quantity);
      if (current + delta < 0) {
        throw new StockMovementError(`Stok tidak cukup (tersisa ${current})`, 400);
      }

      const movement = await tx.orm.public.StockMovement.create(
        note === undefined
          ? { type, quantity, productId, userId: user.id }
          : { type, quantity, note, productId, userId: user.id },
      );
      return { movement, stock: current + delta };
    });
    res.status(201).json(result);
  } catch (error) {
    if (error instanceof StockMovementError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error('Gagal menyimpan pergerakan stok', error);
    res.status(500).json({ message: 'Gagal menyimpan pergerakan stok' });
  }
});

class StockMovementError extends Error {
  constructor(
    message: string,
    readonly statusCode: 400 | 404,
  ) {
    super(message);
  }
}
