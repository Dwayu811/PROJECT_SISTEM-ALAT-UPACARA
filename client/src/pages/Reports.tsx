import { useEffect, useState } from 'react'
import { CircleAlert, Download, Printer, Receipt, ShoppingBag, TrendingUp, Wallet } from 'lucide-react'
import AppLayout from '@/components/AppLayout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api, getUser } from '@/lib/api'
import {
  downloadSalesReport,
  formatDate,
  formatTime,
  periodLabel,
  periodOptions,
  periodRange,
  printSalesReport,
  rupiah,
  storeToday,
  type PeriodKey,
  type SalesReport,
} from '@/lib/sales-report'

const TRANSACTION_PREVIEW = 20

export default function Reports() {
  const isOwner = getUser()?.role === 'OWNER'
  const [period, setPeriod] = useState<PeriodKey>('today')
  const [custom, setCustom] = useState(() => periodRange('thisMonth'))
  const range = period === 'custom' ? custom : periodRange(period)
  const rangeKey = `${range.from}_${range.to}`
  const [result, setResult] = useState<{ key: string; report?: SalesReport; error?: string } | null>(null)
  const [showAllTransactions, setShowAllTransactions] = useState(false)
  const [printError, setPrintError] = useState('')

  useEffect(() => {
    if (!isOwner) return
    const [from, to] = rangeKey.split('_')
    if (!from || !to || from > to) return
    let active = true
    api<SalesReport>(`/reports/sales?from=${from}&to=${to}`)
      .then((report) => { if (active) setResult({ key: rangeKey, report }) })
      .catch((err) => { if (active) setResult({ key: rangeKey, error: err instanceof Error ? err.message : 'Gagal memuat laporan' }) })
    return () => { active = false }
  }, [rangeKey, isOwner])

  const invalidRange = range.from > range.to
  const current = result?.key === rangeKey ? result : null
  const loading = isOwner && !invalidRange && !current
  const report = current?.report
  const error = invalidRange ? 'Tanggal akhir tidak boleh sebelum tanggal awal' : current?.error

  if (!isOwner) {
    return (
      <AppLayout title="Laporan Penjualan">
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          Laporan penjualan hanya bisa dibuka oleh pemilik toko.
        </div>
      </AppLayout>
    )
  }

  const maxDayRevenue = Math.max(1, ...(report?.days.map((d) => d.revenue) ?? []))
  const visibleTransactions = report ? (showAllTransactions ? report.transactions : report.transactions.slice(0, TRANSACTION_PREVIEW)) : []
  const stats = [
    { label: 'Omzet', value: report ? rupiah(report.summary.revenue) : '—', icon: Wallet, tone: 'bg-emerald-50 text-emerald-700' },
    { label: 'Transaksi', value: report ? report.summary.transactions.toLocaleString('id-ID') : '—', icon: Receipt, tone: 'bg-blue-50 text-blue-700' },
    { label: 'Barang terjual', value: report ? report.summary.itemsSold.toLocaleString('id-ID') : '—', icon: ShoppingBag, tone: 'bg-violet-50 text-violet-700' },
    { label: 'Rata-rata per transaksi', value: report ? rupiah(report.summary.averageSale) : '—', icon: TrendingUp, tone: 'bg-amber-50 text-amber-700' },
  ]

  return (
    <AppLayout title="Laporan Penjualan">
      <Card className="mb-5 rounded-2xl border-border/80 shadow-sm">
        <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih periode">
              {periodOptions.map((option) => (
                <Button
                  key={option.key}
                  type="button"
                  size="sm"
                  variant={period === option.key ? 'default' : 'outline'}
                  aria-pressed={period === option.key}
                  onClick={() => { setPeriod(option.key); setShowAllTransactions(false) }}
                >
                  {option.label}
                </Button>
              ))}
            </div>
            {period === 'custom' && (
              <div className="flex flex-wrap gap-3">
                <div className="space-y-1"><Label htmlFor="report-from">Dari</Label><Input id="report-from" type="date" max={storeToday()} value={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} /></div>
                <div className="space-y-1"><Label htmlFor="report-to">Sampai</Label><Input id="report-to" type="date" max={storeToday()} value={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} /></div>
              </div>
            )}
            <p className="text-sm text-muted-foreground">{invalidRange ? '—' : periodLabel(range)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" className="gap-2" disabled={!report} onClick={() => report && downloadSalesReport(report)}>
              <Download className="size-4" aria-hidden="true" />Unduh CSV
            </Button>
            <Button type="button" variant="outline" size="sm" className="gap-2" disabled={!report} onClick={() => { if (report) setPrintError(printSalesReport(report) ? '' : 'Jendela cetak diblokir browser. Izinkan pop-up lalu coba lagi.') }}>
              <Printer className="size-4" aria-hidden="true" />Cetak
            </Button>
          </div>
        </CardContent>
      </Card>

      {(error || printError) && (
        <div role="alert" className="mb-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          {error || printError}
        </div>
      )}

      <section aria-label="Ringkasan penjualan" aria-busy={loading} className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <Card key={label} className="rounded-2xl border-border/80 shadow-sm">
            <CardContent className="flex items-start justify-between gap-3 p-5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-muted-foreground">{label}</p>
                <p className="mt-2 truncate text-2xl font-semibold tracking-tight">{loading ? '…' : value}</p>
              </div>
              <div className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${tone}`}>
                <Icon className="size-5" aria-hidden="true" />
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      {report && report.days.length > 1 && (
        <Card className="mb-5 rounded-2xl border-border/80 shadow-sm">
          <CardHeader><CardTitle className="text-base">Omzet per hari</CardTitle></CardHeader>
          <CardContent>
            <div className="flex h-44 items-end gap-1 overflow-x-auto pb-1" role="img" aria-label="Grafik omzet per hari; angka lengkap ada di tabel di bawahnya">
              {report.days.map((d) => (
                <div key={d.date} className="flex h-full min-w-3 flex-1 flex-col justify-end" title={`${formatDate(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}: ${rupiah(d.revenue)} (${d.transactions} transaksi)`}>
                  <div className={`rounded-t ${d.revenue ? 'bg-primary' : 'bg-border'}`} style={{ height: `${d.revenue ? Math.max(4, (d.revenue / maxDayRevenue) * 100) : 2}%` }} />
                </div>
              ))}
            </div>
            <div className="mt-1 flex justify-between text-xs text-muted-foreground">
              <span>{formatDate(report.from, { day: 'numeric', month: 'short' })}</span>
              <span>{formatDate(report.to, { day: 'numeric', month: 'short' })}</span>
            </div>
            <div className="mt-4 max-h-72 overflow-y-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead className="text-right">Transaksi</TableHead><TableHead className="text-right">Barang</TableHead><TableHead className="text-right">Omzet</TableHead></TableRow></TableHeader>
                <TableBody>
                  {[...report.days].reverse().map((d) => (
                    <TableRow key={d.date} className={d.transactions ? '' : 'text-muted-foreground'}>
                      <TableCell>{formatDate(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}</TableCell>
                      <TableCell className="text-right">{d.transactions}</TableCell>
                      <TableCell className="text-right">{d.itemsSold}</TableCell>
                      <TableCell className="text-right">{rupiah(d.revenue)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {report && (
        <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
          <Card className="rounded-2xl border-border/80 shadow-sm">
            <CardHeader><CardTitle className="text-base">Barang terjual</CardTitle></CardHeader>
            <CardContent>
              {report.products.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada penjualan pada periode ini.</p>
              ) : (
                <Table>
                  <TableHeader><TableRow><TableHead>Barang</TableHead><TableHead className="text-right">Terjual</TableHead><TableHead className="text-right">Omzet</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {report.products.map((p) => (
                      <TableRow key={p.productId}>
                        <TableCell className="whitespace-normal"><p>{p.name}</p><p className="text-xs text-muted-foreground">{p.sku}{p.category && ` · ${p.category}`}</p></TableCell>
                        <TableCell className="text-right">{p.quantity}{p.unit && <span className="text-xs text-muted-foreground"> {p.unit}</span>}</TableCell>
                        <TableCell className="text-right">{rupiah(p.revenue)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <div className="space-y-5">
            {report.categories.length > 0 && (
              <Card className="rounded-2xl border-border/80 shadow-sm">
                <CardHeader><CardTitle className="text-base">Per kategori</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {report.categories.map((c) => (
                    <div key={c.category}>
                      <div className="flex justify-between gap-3 text-sm"><span>{c.category}</span><span className="font-medium">{rupiah(c.revenue)}</span></div>
                      <div className="mt-1 h-2 rounded-full bg-secondary"><div className="h-2 rounded-full bg-primary" style={{ width: `${report.summary.revenue ? (c.revenue / report.summary.revenue) * 100 : 0}%` }} /></div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{c.quantity} barang</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            <Card className="rounded-2xl border-border/80 shadow-sm">
              <CardHeader><CardTitle className="text-base">Transaksi</CardTitle></CardHeader>
              <CardContent>
                {report.transactions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Belum ada transaksi.</p>
                ) : (
                  <>
                    <Table>
                      <TableHeader><TableRow><TableHead>No.</TableHead><TableHead>Waktu</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {visibleTransactions.map((t) => (
                          <TableRow key={t.id}>
                            <TableCell>#{t.id}</TableCell>
                            <TableCell><p>{formatTime(t.createdAt)}</p><p className="text-xs text-muted-foreground">{t.cashier} · {t.itemCount} barang</p></TableCell>
                            <TableCell className="text-right">{rupiah(t.total)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    {report.transactions.length > TRANSACTION_PREVIEW && (
                      <Button type="button" variant="ghost" size="sm" className="mt-2 w-full" onClick={() => setShowAllTransactions(!showAllTransactions)}>
                        {showAllTransactions ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${report.transactions.length})`}
                      </Button>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </AppLayout>
  )
}
