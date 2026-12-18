import assert from 'node:assert/strict';
import test from 'node:test';
import { generateQrCode, isQrCode, withUniqueQrCode } from './qr-code.js';

test('kode QR: format TAU- + 8 karakter tanpa huruf yang mirip angka', () => {
  for (let i = 0; i < 200; i++) {
    const code = generateQrCode();
    assert.match(code, /^TAU-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{8}$/);
    assert.ok(isQrCode(code));
  }
  assert.ok(!isQrCode('BDR-MP-60'));
  assert.ok(!isQrCode('TAU-0000OOOO'));
});

test('kode QR: 10.000 kode acak tidak ada yang kembar', () => {
  const codes = new Set(Array.from({ length: 10_000 }, generateQrCode));
  assert.equal(codes.size, 10_000);
});

test('kode QR: simpan diulang dengan kode baru bila bentrok', async () => {
  const tried: string[] = [];
  const saved = await withUniqueQrCode(async (code) => {
    tried.push(code);
    if (tried.length < 3) throw new Error('unique violation');
    return code;
  });
  assert.equal(tried.length, 3);
  assert.equal(saved, tried[2]);
  assert.equal(new Set(tried).size, 3);
});

test('kode QR: menyerah setelah batas percobaan', async () => {
  await assert.rejects(withUniqueQrCode(async () => { throw new Error('gagal'); }, 2), /gagal/);
});
