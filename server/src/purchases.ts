import { Router } from 'express';
import { z } from 'zod';
import { db } from './prisma/db.js';
import { requireAuth, type AuthUser } from './middleware.js';
import { orderProductQuantitiesForLock } from './stock.js';
import { archivedProductMessage, isActive } from './product-status.js';

export const purchasesRouter = Router();
purchasesRouter.use(requireAuth);

const MAX_DATABASE_INT = 2_147_483_647;

class PurchaseError extends Error {
  constructor(
    message: string,
    readonly statusCode: 400 | 404,
  ) {
    super(message);
  }
}

const purchaseSchema = z.object({
  supplierName: z.string().trim().min(1).max(120),
  referenceNumber: z.string().trim().max(80).optional(),
  note: z.string().trim().max(500).optional(),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(MAX_DATABASE_INT),
        unitCost: z.number().int().min(0).max(MAX_DATABASE_INT),
      }),
    )
    .min(1),
}).superRefine((purchase, ctx) => {
  const total = purchase.items.reduce((sum, item) => sum + item.quantity * item.unitCost, 0);
  if (!Number.isSafeInteger(total) || total > MAX_DATABASE_INT) {
    ctx.addIssue({
      code: 'custom',
      message: 'Total pembelian terlalu besar',
      path: ['items'],
    });
  }
});

purchasesRouter.post('/purchases', async (req, res) => {
  const parsed = purchaseSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Data transaksi pembelian tidak valid' });
  }

  const user = res.locals['user'] as AuthUser;
  const { supplierName, referenceNumber, note, items } = parsed.data;
  const total = items.reduce((sum, item) => sum + item.quantity * item.unitCost, 0);
  const quantitiesByProduct = new Map<number, number>();
  for (const item of items) {
    quantitiesByProduct.set(
      item.productId,
      (quantitiesByProduct.get(item.productId) ?? 0) + item.quantity,
    );
  }

  try {
    const result = await db.transaction(async (tx) => {
      for (const [productId] of orderProductQuantitiesForLock(quantitiesByProduct)) {
        const product = await tx.orm.public.Product
          .where({ id: productId })
          .forNoKeyUpdate()
          .first();
        if (!product) throw new PurchaseError(`Barang #${productId} tidak ditemukan`, 404);
        if (!isActive(product)) throw new PurchaseError(archivedProductMessage(product.name), 400);
      }

      const purchase = await tx.orm.public.Purchase.create({
        supplierName,
        total,
        userId: user.id,
        ...(referenceNumber ? { referenceNumber } : {}),
        ...(note ? { note } : {}),
      });

      for (const item of items) {
        await tx.orm.public.PurchaseItem.create({
          purchaseId: purchase.id,
          productId: item.productId,
          quantity: item.quantity,
          unitCost: item.unitCost,
        });
        await tx.orm.public.StockMovement.create({
          type: 'IN',
          quantity: item.quantity,
          note: `Restok pembelian #${purchase.id}`,
          productId: item.productId,
          purchaseId: purchase.id,
          userId: user.id,
        });
      }

      return { purchaseId: purchase.id, total, createdAt: purchase.createdAt };
    });

    res.status(201).json(result);
  } catch (error) {
    if (error instanceof PurchaseError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error('Gagal menyimpan transaksi pembelian', error);
    res.status(500).json({ message: 'Gagal menyimpan transaksi pembelian' });
  }
});

purchasesRouter.get('/purchases', async (_req, res) => {
  try {
    const purchases = await db.orm.public.Purchase
      .orderBy([(purchase) => purchase.createdAt.desc(), (purchase) => purchase.id.desc()])
      .limit(100)
      .all();
    const purchaseIds = purchases.map((purchase) => purchase.id);
    const [items, products, users, incomingMovements] = await Promise.all([
      purchaseIds.length
        ? db.orm.public.PurchaseItem.where((item) => item.purchaseId.in(purchaseIds)).all()
        : Promise.resolve([]),
      db.orm.public.Product.select('id', 'name').all(),
      db.orm.public.User.select('id', 'name').all(),
      db.orm.public.StockMovement.where({ type: 'IN' }).all(),
    ]);

    const productNames = new Map(products.map((product) => [product.id, product.name]));
    const userNames = new Map(users.map((user) => [user.id, user.name]));
    const itemsByPurchase = new Map<number, typeof items>();
    for (const item of items) {
      const purchaseItems = itemsByPurchase.get(item.purchaseId) ?? [];
      purchaseItems.push(item);
      itemsByPurchase.set(item.purchaseId, purchaseItems);
    }

    const purchaseHistory = purchases.map((purchase) => ({
      id: purchase.id,
      kind: 'PURCHASE' as const,
      supplierName: purchase.supplierName,
      referenceNumber: purchase.referenceNumber,
      note: purchase.note,
      total: purchase.total,
      createdAt: purchase.createdAt,
      userName: userNames.get(purchase.userId) ?? 'Pengguna',
      items: (itemsByPurchase.get(purchase.id) ?? []).map((item) => ({
        productId: item.productId,
        productName: productNames.get(item.productId) ?? `Barang #${item.productId}`,
        quantity: item.quantity,
        unitCost: item.unitCost,
        subtotal: item.quantity * item.unitCost,
      })),
    }));
    const manualHistory = incomingMovements
      .filter((movement) => movement.purchaseId === null)
      .map((movement) => ({
        id: movement.id,
        kind: 'MANUAL' as const,
        supplierName: null,
        referenceNumber: null,
        note: movement.note,
        total: null,
        createdAt: movement.createdAt,
        userName: userNames.get(movement.userId) ?? 'Pengguna',
        items: [{
          productId: movement.productId,
          productName: productNames.get(movement.productId) ?? `Barang #${movement.productId}`,
          quantity: movement.quantity,
          unitCost: null,
          subtotal: null,
        }],
      }));

    res.json(
      [...purchaseHistory, ...manualHistory]
        .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
        .slice(0, 100),
    );
  } catch (error) {
    console.error('Gagal memuat riwayat pembelian', error);
    res.status(500).json({ message: 'Gagal memuat riwayat pembelian' });
  }
});
