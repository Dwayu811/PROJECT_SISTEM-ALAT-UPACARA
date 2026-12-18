// Kode QR permanen per barang. Dicetak di label dan dipakai kasir untuk mengenali barang.
// Kode tidak bergantung pada SKU, nama, atau harga, jadi label lama tetap berlaku
// walaupun data barang berubah. Kode tidak pernah diubah setelah dibuat.
import { randomInt } from 'node:crypto';

export const QR_CODE_PREFIX = 'TAU-';
// Tanpa 0/O, 1/I/L, dan U supaya mudah dibaca dan diketik manual.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const LENGTH = 8;

export function generateQrCode(): string {
  let code = QR_CODE_PREFIX;
  for (let i = 0; i < LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

export function isQrCode(value: string): boolean {
  return new RegExp(`^${QR_CODE_PREFIX}[${ALPHABET}]{${LENGTH}}$`).test(value);
}

// Coba simpan dengan kode baru; ulangi bila kebetulan bentrok dengan kode yang sudah ada.
export async function withUniqueQrCode<T>(save: (qrCode: string) => Promise<T>, attempts = 5): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await save(generateQrCode());
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}
