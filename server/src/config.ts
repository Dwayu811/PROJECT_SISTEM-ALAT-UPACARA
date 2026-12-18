function getJwtSecret(): string {
  const secret = process.env['JWT_SECRET'];
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be set to a unique value with at least 32 characters');
  }
  return secret;
}

export const jwtSecret = getJwtSecret();

// Daftar origin yang boleh memanggil API dari domain lain, dipisah koma.
// Kosongkan jika frontend dan API berada di domain yang sama (default Docker).
export const corsOrigins = (process.env['CORS_ORIGINS'] ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// Jumlah proxy tepercaya di depan API (nginx = 1).
export const trustProxy = Number(process.env['TRUST_PROXY'] ?? 1);
