import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { authRouter } from './auth.js';
import { catalogRouter } from './catalog.js';
import { warehouseRouter } from './warehouse.js';
import { salesRouter } from './sales.js';
import { purchasesRouter } from './purchases.js';
import { reportsRouter } from './reports.js';
import { corsOrigins, trustProxy } from './config.js';

const app = express();
app.disable('x-powered-by');
// Di belakang nginx: pakai IP asli dari X-Forwarded-For untuk rate limit.
app.set('trust proxy', trustProxy);
// CSP dan HSTS diatur di nginx (client/nginx.conf), agar tidak dobel.
app.use(helmet({ contentSecurityPolicy: false, strictTransportSecurity: false }));
// Frontend memanggil API lewat nginx di domain yang sama, jadi CORS hanya
// diaktifkan untuk origin yang didaftarkan di CORS_ORIGINS.
if (corsOrigins.length > 0) {
  app.use(cors({ origin: corsOrigins }));
}
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { message: 'Terlalu banyak percobaan login. Coba lagi dalam 15 menit.' },
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.' },
});

app.use('/api', apiLimiter);
app.use('/api/auth/login', loginLimiter);
app.use('/api/auth', authRouter);
app.use('/api', catalogRouter);
app.use('/api', warehouseRouter);
app.use('/api', salesRouter);
app.use('/api', purchasesRouter);
app.use('/api', reportsRouter);

const port = 3000;
app.listen(port, () => {
  console.log(`Server jalan di http://localhost:${port}`);
});
