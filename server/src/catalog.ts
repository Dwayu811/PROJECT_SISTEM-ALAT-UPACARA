import { Router } from 'express';
import { z } from 'zod';
import { db } from './prisma/db.js';
import { requireAuth, requireRole, type AuthUser } from './middleware.js';
import { stockBalance, stockMovementDelta } from './stock.js';
import { withUniqueQrCode } from './qr-code.js';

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
catalogRouter.get('/products', async (_req, res) => {
  const [products, stock] = await Promise.all([
    db.orm.public.Product.all(),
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
