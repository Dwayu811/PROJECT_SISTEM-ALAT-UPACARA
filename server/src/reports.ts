import { Router } from 'express';
import { z } from 'zod';
import { db } from './prisma/db.js';
import { requireAuth, requireRole } from './middleware.js';
import { ReportError, buildSalesReport, reportRange } from './sales-report.js';

export const reportsRouter = Router();

const querySchema = z.object({ from: z.string(), to: z.string() });

// ---------- Laporan penjualan (khusus pemilik) ----------
reportsRouter.get('/reports/sales', requireAuth, requireRole('OWNER'), async (req, res) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'Isi tanggal awal dan akhir' });
  const { from, to } = parsed.data;

  try {
    const { start, end } = reportRange(from, to);
    const sales = await db.orm.public.Sale
      .where((s) => s.createdAt.gte(start))
      .where((s) => s.createdAt.lt(end))
      .all();
    const saleIds = sales.map((s) => s.id);
    const [items, products, categories, users] = await Promise.all([
      saleIds.length ? db.orm.public.SaleItem.where((i) => i.saleId.in(saleIds)).all() : Promise.resolve([]),
      db.orm.public.Product.all(),
      db.orm.public.Category.all(),
      db.orm.public.User.select('id', 'name').all(),
    ]);
    res.json(buildSalesReport({ from, to, sales, items, products, categories, users }));
  } catch (e) {
    if (e instanceof ReportError) return res.status(400).json({ message: e.message });
    console.error('Gagal membuat laporan penjualan', e);
    res.status(500).json({ message: 'Gagal membuat laporan penjualan' });
  }
});
