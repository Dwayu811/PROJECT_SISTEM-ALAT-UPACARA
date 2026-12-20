// Laporan penjualan: tipe data, pilihan periode, unduh CSV, dan cetak.
import { escapeHtml, printHtml } from '@/lib/print'
import { csvCell } from '@/lib/shopping-list'

export type SalesReport = {
  from: string
  to: string
  summary: { revenue: number; transactions: number; itemsSold: number; averageSale: number }
  days: { date: string; revenue: number; transactions: number; itemsSold: number }[]
  products: { productId: number; name: string; sku: string; unit: string | null; category: string; quantity: number; revenue: number }[]
  categories: { category: string; quantity: number; revenue: number }[]
  transactions: { id: number; createdAt: string; total: number; itemCount: number; cashier: string }[]
}

// Tanggal mengikuti waktu toko (Denpasar, WITA = UTC+8), apa pun zona waktu perangkatnya.
const STORE_OFFSET_MS = 8 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

export const storeToday = (now = new Date()) => new Date(now.getTime() + STORE_OFFSET_MS).toISOString().slice(0, 10)

const shift = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)

const monthStart = (date: string) => `${date.slice(0, 7)}-01`

export type PeriodKey = 'today' | 'yesterday' | 'last7' | 'thisMonth' | 'lastMonth' | 'custom'

export const periodOptions: { key: PeriodKey; label: string }[] = [
  { key: 'today', label: 'Hari ini' },
  { key: 'yesterday', label: 'Kemarin' },
  { key: 'last7', label: '7 hari terakhir' },
  { key: 'thisMonth', label: 'Bulan ini' },
  { key: 'lastMonth', label: 'Bulan lalu' },
  { key: 'custom', label: 'Pilih tanggal' },
]

export function periodRange(key: Exclude<PeriodKey, 'custom'>, today = storeToday()) {
  switch (key) {
    case 'today':
      return { from: today, to: today }
    case 'yesterday':
      return { from: shift(today, -1), to: shift(today, -1) }
    case 'last7':
      return { from: shift(today, -6), to: today }
    case 'thisMonth':
      return { from: monthStart(today), to: today }
    case 'lastMonth': {
      const end = shift(monthStart(today), -1)
      return { from: monthStart(end), to: end }
    }
  }
}

export const rupiah = (amount: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount)

export const formatDate = (date: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Intl.DateTimeFormat('id-ID', { ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))

export const formatTime = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Makassar' }).format(new Date(iso))

export const periodLabel = (report: Pick<SalesReport, 'from' | 'to'>) =>
  report.from === report.to ? formatDate(report.from, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : `${formatDate(report.from)} – ${formatDate(report.to)}`

const withUnit = (quantity: number, unit: string | null) => (unit ? `${quantity} ${unit}` : String(quantity))

export function salesReportCsv(report: SalesReport) {
  const rows: (string | number)[][] = [
    ['Laporan penjualan', periodLabel(report)],
    ['Omzet', report.summary.revenue],
    ['Transaksi', report.summary.transactions],
    ['Barang terjual', report.summary.itemsSold],
    ['Rata-rata per transaksi', report.summary.averageSale],
    [],
    ['Tanggal', 'Transaksi', 'Barang terjual', 'Omzet'],
    ...report.days.map((d) => [d.date, d.transactions, d.itemsSold, d.revenue]),
    [],
    ['Kode', 'Barang', 'Kategori', 'Satuan', 'Terjual', 'Omzet'],
    ...report.products.map((p) => [p.sku, p.name, p.category, p.unit ?? '', p.quantity, p.revenue]),
  ]
  return rows.map((row) => row.map(csvCell).join(',')).join('\n')
}

export function downloadSalesReport(report: SalesReport) {
  const url = URL.createObjectURL(new Blob(['\ufeff' + salesReportCsv(report)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = report.from === report.to ? `laporan-penjualan-${report.from}.csv` : `laporan-penjualan-${report.from}_${report.to}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

// Mengembalikan false jika jendela cetak diblokir browser.
export function printSalesReport(report: SalesReport) {
  const { summary } = report
  const dayRows = report.days.length > 1
    ? `<h2>Per hari</h2><table><thead><tr><th>Tanggal</th><th>Transaksi</th><th>Barang</th><th>Omzet</th></tr></thead><tbody>${report.days.map((d) => `<tr><td>${escapeHtml(formatDate(d.date, { weekday: 'short', day: 'numeric', month: 'short' }))}</td><td>${d.transactions}</td><td>${d.itemsSold}</td><td>${rupiah(d.revenue)}</td></tr>`).join('')}</tbody></table>`
    : ''
  const productRows = report.products.length
    ? report.products.map((p) => `<tr><td>${escapeHtml(p.name)}<br><small>${escapeHtml(p.sku)}</small></td><td>${escapeHtml(withUnit(p.quantity, p.unit))}</td><td>${rupiah(p.revenue)}</td></tr>`).join('')
    : '<tr><td colspan="3">Tidak ada penjualan.</td></tr>'
  return printHtml(`<!doctype html><html lang="id"><meta charset="utf-8"><title>Laporan Penjualan</title><style>body{font-family:Arial,sans-serif;max-width:720px;margin:24px auto;padding:0 16px;color:#222}h1{font-size:20px;margin-bottom:4px}h2{font-size:15px;margin:24px 0 4px}.sum{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:16px}.sum div{border:1px solid #ddd;border-radius:6px;padding:8px}.sum b{display:block;font-size:16px;margin-top:4px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 4px;border-bottom:1px solid #ddd;vertical-align:top}td:not(:first-child),th:not(:first-child){text-align:right}small{color:#666}</style><h1>Laporan Penjualan - Toko Alat Upacara</h1><p>${escapeHtml(periodLabel(report))}</p><div class="sum"><div>Omzet<b>${rupiah(summary.revenue)}</b></div><div>Transaksi<b>${summary.transactions}</b></div><div>Barang terjual<b>${summary.itemsSold}</b></div><div>Rata-rata<b>${rupiah(summary.averageSale)}</b></div></div>${dayRows}<h2>Per barang</h2><table><thead><tr><th>Barang</th><th>Terjual</th><th>Omzet</th></tr></thead><tbody>${productRows}</tbody></table><p><small>Dicetak ${escapeHtml(new Date().toLocaleString('id-ID'))}</small></p></html>`, 'width=780,height=860')
}
