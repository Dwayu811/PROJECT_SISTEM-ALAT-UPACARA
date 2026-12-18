// Daftar belanja dari barang yang stoknya menipis: cetak atau unduh CSV.

export type ShoppingItem = {
  name: string
  sku: string
  stock: number
  minStock: number
  suggestedOrder: number
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char] ?? char)
}

function csvCell(value: string | number) {
  const text = String(value)
  // Cegah formula spreadsheet dan tangani tanda kutip/koma.
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text
  return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function shoppingListCsv(items: readonly ShoppingItem[]) {
  const header = ['Barang', 'SKU', 'Stok', 'Minimum', 'Saran beli']
  const rows = items.map((item) => [item.name, item.sku, item.stock, item.minStock, item.suggestedOrder])
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n')
}

export function downloadShoppingList(items: readonly ShoppingItem[], date = new Date()) {
  const url = URL.createObjectURL(new Blob(['﻿' + shoppingListCsv(items)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `daftar-belanja-${date.toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

// Mengembalikan false jika jendela cetak diblokir browser.
export function printShoppingList(items: readonly ShoppingItem[], date = new Date()) {
  const printWindow = window.open('', '_blank', 'width=720,height=800')
  if (!printWindow) return false
  const rows = items.map((item) =>
    `<tr><td><input type="checkbox"></td><td>${escapeHtml(item.name)}<br><small>${escapeHtml(item.sku)}</small></td><td>${item.stock}</td><td>${item.minStock}</td><td><strong>${item.suggestedOrder}</strong></td></tr>`,
  ).join('')
  printWindow.document.write(`<!doctype html><html lang="id"><meta charset="utf-8"><title>Daftar Belanja</title><style>body{font-family:Arial,sans-serif;max-width:680px;margin:24px auto;padding:0 16px;color:#222}h1{font-size:20px;margin-bottom:4px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{text-align:left;padding:8px 4px;border-bottom:1px solid #ddd;vertical-align:top}td:nth-child(n+3),th:nth-child(n+3){text-align:right}small{color:#666}</style><h1>Daftar Belanja - Toko Alat Upacara</h1><p>${date.toLocaleString('id-ID')} · ${items.length} barang</p><table><thead><tr><th></th><th>Barang</th><th>Stok</th><th>Minimum</th><th>Saran beli</th></tr></thead><tbody>${rows}</tbody></table><script>window.onload=()=>window.print()</script></html>`)
  printWindow.document.close()
  return true
}
