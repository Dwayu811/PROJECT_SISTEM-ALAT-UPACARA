import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import AppLayout from '@/components/AppLayout'
import QrScanner from '@/components/QrScanner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { escapeHtml, printHtml } from '@/lib/print'
import { api } from '@/lib/api'
import { searchItems, suggestQuery } from '@/lib/search'
import Highlight from '@/components/Highlight'
import SearchBox from '@/components/SearchBox'

type Product = { id: number; name: string; sku: string; qrCode: string | null; unit: string | null; price: number; stock: number }
type CartItem = { productId: number; name: string; unit: string | null; price: number; quantity: number }
type ReceiptItem = { name: string; unit: string | null; quantity: number; price: number; subtotal: number }
type Receipt = { id: number; createdAt: string; items: ReceiptItem[]; total: number; paid: number; change: number }

const searchable = (p: Product) => ({ name: p.name, sku: p.sku, qrCode: p.qrCode, extra: p.unit ?? '' })
const PICK_LIMIT = 8

const withUnit = (quantity: number, unit: string | null) => unit ? `${quantity} ${unit}` : String(quantity)

const rupiah = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n)

export default function Sales() {
  const [products, setProducts] = useState<Product[]>([])
  const [cart, setCart] = useState<CartItem[]>([])
  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [paid, setPaid] = useState('')
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [skuInput, setSkuInput] = useState('')
  const [scanMessage, setScanMessage] = useState('')
  const quantityRef = useRef<HTMLInputElement>(null)
  const pickRef = useRef<HTMLInputElement>(null)
  const [pickQuery, setPickQuery] = useState('')
  const [pickOpen, setPickOpen] = useState(false)
  const [pickIndex, setPickIndex] = useState(0)

  useEffect(() => {
    api<Product[]>('/products')
      .then(setProducts)
      .catch((err) => setError(err instanceof Error ? err.message : 'Gagal memuat barang'))
  }, [])

  function addItem(e: FormEvent) {
    e.preventDefault()
    setError('')
    const product = products.find((p) => p.id === Number(productId))
    const amount = Number(quantity)
    if (!product || !Number.isInteger(amount) || amount < 1) {
      setError('Cari dan pilih barang dulu, lalu isi jumlah minimal 1.')
      return
    }
    const inCart = cart.find((item) => item.productId === product.id)?.quantity ?? 0
    if (inCart + amount > product.stock) {
      setError(`Stok ${product.name} tidak cukup. Tersisa ${product.stock}, di keranjang ${inCart}.`)
      return
    }
    setConfirming(false)
    setReceipt(null)
    setScanMessage('')
    setCart((current) => {
      const existing = current.find((item) => item.productId === product.id)
      if (existing) {
        return current.map((item) => item.productId === product.id ? { ...item, quantity: item.quantity + amount } : item)
      }
      return [...current, { productId: product.id, name: product.name, unit: product.unit, price: product.price, quantity: amount }]
    })
    // Siap untuk barang berikutnya.
    setProductId('')
    setPickQuery('')
    setQuantity('1')
    pickRef.current?.focus()
  }

  const pickResults = pickQuery.trim() ? searchItems(products, pickQuery, searchable).slice(0, PICK_LIMIT) : []
  const pickSuggestion = pickQuery.trim() && pickResults.length === 0 ? suggestQuery(products, pickQuery, searchable) : null

  function choose(product: Product) {
    setError('')
    setScanMessage('')
    setProductId(String(product.id))
    setPickQuery(product.name)
    setPickOpen(false)
    requestAnimationFrame(() => {
      quantityRef.current?.focus()
      quantityRef.current?.select()
    })
  }

  function onPickKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!pickOpen || pickResults.length === 0) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      setPickIndex((i) => (i + step + pickResults.length) % pickResults.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const product = pickResults[Math.min(pickIndex, pickResults.length - 1)]
      if (product && product.stock > 0) choose(product)
    }
  }

  // Hasil scan QR atau kode yang diketik/discan alat: pilih barangnya, lalu isi jumlah.
  // Dicocokkan dengan kode QR permanen dulu, lalu SKU.
  const selectBySku = useCallback((raw: string) => {
    const code = raw.trim().toLowerCase()
    if (!code) return
    const product = products.find((p) => p.qrCode?.toLowerCase() === code)
      ?? products.find((p) => p.sku.toLowerCase() === code)
    if (!product) {
      setScanMessage('')
      setError(`Barang dengan kode "${raw.trim()}" tidak ditemukan.`)
      return
    }
    setError('')
    setProductId(String(product.id))
    setPickQuery(product.name)
    setPickOpen(false)
    setQuantity('1')
    setScanMessage(product.stock > 0
      ? `Terbaca: ${product.name} (stok ${product.stock}). Isi jumlah lalu tekan Enter.`
      : `Terbaca: ${product.name}, tetapi stoknya habis.`)
    requestAnimationFrame(() => {
      quantityRef.current?.focus()
      quantityRef.current?.select()
    })
  }, [products])

  function onSkuKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    selectBySku(skuInput)
    setSkuInput('')
  }

  function removeItem(productId: number) {
    setConfirming(false)
    setCart((current) => current.filter((item) => item.productId !== productId))
  }

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const paidAmount = paid === '' ? null : Number(paid)
  const change = paidAmount === null ? null : paidAmount - total

  // Langkah 1: periksa uang dibayar, lalu tampilkan ringkasan untuk dikonfirmasi.
  function reviewCheckout(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (cart.length === 0) return
    if (paidAmount === null || !Number.isInteger(paidAmount) || paidAmount < 0) {
      setError('Isi uang dibayar dengan angka bulat.')
      return
    }
    if (paidAmount < total) {
      setError(`Uang kurang ${rupiah(total - paidAmount)}.`)
      return
    }
    setConfirming(true)
  }

  // Langkah 2: simpan transaksi setelah kasir mengonfirmasi.
  async function checkout() {
    setError('')
    setSubmitting(true)
    try {
      const result = await api<{ saleId: number; total: number; paid: number; change: number }>('/sales', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map(({ productId, quantity }) => ({ productId, quantity })),
          paid: Number(paid),
        }),
      })
      const fallbackReceipt: Receipt = {
        id: result.saleId,
        createdAt: new Date().toISOString(),
        items: cart.map((item) => ({
          name: item.name,
          unit: item.unit,
          quantity: item.quantity,
          price: item.price,
          subtotal: item.price * item.quantity,
        })),
        total: result.total,
        paid: result.paid,
        change: result.change,
      }
      setReceipt(fallbackReceipt)
      setCart([])
      setPaid('')
      setConfirming(false)
      try {
        setReceipt(await api<Receipt>(`/sales/${result.saleId}`))
      } catch {
        setError('Transaksi berhasil, tetapi nota lengkap gagal dimuat. Nota ringkas tetap tersedia.')
      }
      try {
        setProducts(await api<Product[]>('/products'))
      } catch {
        setError((current) => current ? `${current} Gagal memperbarui daftar barang.` : 'Transaksi berhasil, tetapi daftar barang gagal diperbarui.')
      }
    } catch (err) {
      setConfirming(false)
      setError(err instanceof Error ? err.message : 'Transaksi gagal')
    } finally {
      setSubmitting(false)
    }
  }

  function downloadReceipt() {
    if (!receipt) return
    const itemRows = receipt.items.map((item) =>
      `<tr><td>${escapeHtml(item.name)}</td><td>${escapeHtml(withUnit(item.quantity, item.unit))}</td><td>${rupiah(item.price)}</td><td>${rupiah(item.subtotal)}</td></tr>`,
    ).join('')
    const html = `<!doctype html><html lang="id"><meta charset="utf-8"><title>Nota #${receipt.id}</title><style>body{font-family:Arial,sans-serif;max-width:640px;margin:32px auto;padding:0 16px;color:#222}h1{font-size:22px}table{width:100%;border-collapse:collapse;margin:20px 0}th,td{text-align:left;padding:8px;border-bottom:1px solid #ddd}td:nth-child(n+2),th:nth-child(n+2){text-align:right}.summary{margin-left:auto;width:max-content}.summary p{display:flex;justify-content:space-between;gap:40px}</style><h1>Toko Alat Upacara</h1><p>Nota transaksi #${receipt.id}</p><p>${new Date(receipt.createdAt).toLocaleString('id-ID')}</p><table><thead><tr><th>Barang</th><th>Qty</th><th>Harga</th><th>Subtotal</th></tr></thead><tbody>${itemRows}</tbody></table><div class="summary"><p><span>Total</span><strong>${rupiah(receipt.total)}</strong></p><p><span>Tunai</span><strong>${rupiah(receipt.paid)}</strong></p><p><span>Kembalian</span><strong>${rupiah(receipt.change)}</strong></p></div><p>Terima kasih telah berbelanja.</p></html>`
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `nota-${receipt.id}.html`
    link.click()
    URL.revokeObjectURL(url)
  }

  function printReceipt() {
    if (!receipt) return
    const rows = receipt.items.map((item) =>
      `<tr><td>${escapeHtml(item.name)}</td><td>${escapeHtml(withUnit(item.quantity, item.unit))}</td><td>${rupiah(item.subtotal)}</td></tr>`,
    ).join('')
    const opened = printHtml(`<!doctype html><html lang="id"><meta charset="utf-8"><title>Nota #${receipt.id}</title><style>body{font-family:Arial,sans-serif;max-width:420px;margin:24px auto;padding:0 16px;color:#222}h1{text-align:center;font-size:20px}p{text-align:center;font-size:12px}table{width:100%;border-collapse:collapse;margin:20px 0}th,td{text-align:left;padding:7px 3px;border-bottom:1px solid #ddd}td:last-child,th:last-child{text-align:right}.summary p{display:flex;justify-content:space-between}.thanks{text-align:center;margin-top:24px}</style><h1>Toko Alat Upacara</h1><p>Nota transaksi #${receipt.id}<br>${new Date(receipt.createdAt).toLocaleString('id-ID')}</p><table><thead><tr><th>Barang</th><th>Qty</th><th>Subtotal</th></tr></thead><tbody>${rows}</tbody></table><div class="summary"><p><span>Total</span><strong>${rupiah(receipt.total)}</strong></p><p><span>Tunai</span><strong>${rupiah(receipt.paid)}</strong></p><p><span>Kembalian</span><strong>${rupiah(receipt.change)}</strong></p></div><div class="thanks">Terima kasih telah berbelanja.</div></html>`, 'width=640,height=720')
    if (!opened) setError('Jendela cetak diblokir browser. Izinkan pop-up lalu coba lagi.')
  }

  return (
    <AppLayout title="Kasir">
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card className="overflow-visible">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle>Tambah Barang</CardTitle>
            {!scanning && <Button type="button" size="sm" variant="outline" className="h-10 sm:h-8" onClick={() => setScanning(true)}>Scan QR</Button>}
          </CardHeader>
          <CardContent className="space-y-3">
            {scanning && <QrScanner onDetect={selectBySku} onClose={() => setScanning(false)} />}
            <div className="space-y-1">
              <Label htmlFor="sku-input">Kode QR / SKU</Label>
              <Input id="sku-input" value={skuInput} placeholder="Kode QR (TAU-...) atau SKU, lalu Enter" autoComplete="off" onChange={(e) => setSkuInput(e.target.value)} onKeyDown={onSkuKeyDown} />
            </div>
            {scanMessage && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">{scanMessage}</p>}
            <form onSubmit={addItem} className="grid gap-2 sm:flex sm:flex-wrap sm:items-end">
              <div className="relative space-y-1 sm:min-w-52 sm:flex-1" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setPickOpen(false) }}>
                <Label htmlFor="pick-product">Barang</Label>
                <SearchBox
                  id="pick-product"
                  inputRef={pickRef}
                  value={pickQuery}
                  onChange={(value) => { setPickQuery(value); setProductId(''); setPickOpen(true); setPickIndex(0) }}
                  onKeyDown={onPickKeyDown}
                  placeholder="Ketik nama barang, mis. dupa"
                  label="Cari barang"
                />
                {pickOpen && pickQuery.trim() && !productId && (
                  <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg" role="listbox" aria-label="Hasil cari barang">
                    {pickResults.length === 0 ? (
                      <div className="px-3 py-2 text-sm text-muted-foreground">
                        Tidak ditemukan.{pickSuggestion && <> Maksudnya <button type="button" className="font-medium text-primary underline underline-offset-2" onClick={() => { setPickQuery(pickSuggestion); setPickIndex(0) }}>{pickSuggestion}</button>?</>}
                      </div>
                    ) : pickResults.map((p, i) => (
                      <button
                        key={p.id}
                        type="button"
                        role="option"
                        aria-selected={i === pickIndex}
                        disabled={p.stock <= 0}
                        className={`flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm disabled:opacity-50 ${i === pickIndex ? 'bg-muted' : 'hover:bg-muted/60'}`}
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setPickIndex(i)}
                        onClick={() => choose(p)}
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium"><Highlight text={p.name} query={pickQuery} /></span>
                          <span className="block text-xs text-muted-foreground"><Highlight text={p.sku} query={pickQuery} /> · {rupiah(p.price)}{p.unit ? `/${p.unit}` : ''}</span>
                        </span>
                        <span className={`shrink-0 text-xs ${p.stock <= 0 ? 'font-medium text-red-700' : 'text-muted-foreground'}`}>{p.stock <= 0 ? 'Habis' : `stok ${withUnit(p.stock, p.unit)}`}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-1 sm:w-24"><Label>Jumlah</Label><Input ref={quantityRef} type="number" inputMode="numeric" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} /></div>
              <Button type="submit" className="h-10 sm:h-8">Tambahkan</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Keranjang</CardTitle></CardHeader>
          <CardContent>
            {cart.length === 0 ? <p className="text-muted-foreground">Belum ada barang.</p> : (
              <Table>
                <TableHeader><TableRow><TableHead>Barang</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Subtotal</TableHead><TableHead className="w-8"><span className="sr-only">Hapus</span></TableHead></TableRow></TableHeader>
                <TableBody>{cart.map((item) => <TableRow key={item.productId}><TableCell className="whitespace-normal">{item.name}</TableCell><TableCell className="text-right">{withUnit(item.quantity, item.unit)}</TableCell><TableCell className="text-right">{rupiah(item.price * item.quantity)}</TableCell><TableCell className="text-right"><Button type="button" size="sm" variant="ghost" aria-label={`Hapus ${item.name}`} disabled={submitting} onClick={() => removeItem(item.productId)}>×</Button></TableCell></TableRow>)}</TableBody>
              </Table>
            )}
            <div className="mt-4 border-t pt-4">
              <div className="mb-3 flex justify-between text-lg font-semibold"><span>Total</span><span>{rupiah(total)}</span></div>
              <form onSubmit={reviewCheckout} className="space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between"><Label>Uang dibayar</Label><Button type="button" size="sm" variant="ghost" disabled={cart.length === 0 || submitting} onClick={() => { setConfirming(false); setPaid(String(total)) }}>Uang pas</Button></div>
                  <Input type="number" inputMode="numeric" min="0" value={paid} disabled={submitting} onChange={(e) => { setConfirming(false); setPaid(e.target.value) }} required />
                </div>
                {cart.length > 0 && change !== null && (
                  <div className={`flex justify-between rounded-lg px-3 py-2 text-sm font-medium ${change >= 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`} aria-live="polite">
                    <span>{change >= 0 ? 'Kembalian' : 'Uang kurang'}</span><span>{rupiah(Math.abs(change))}</span>
                  </div>
                )}
                {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
                {confirming && change !== null && (
                  <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" role="dialog" aria-label="Konfirmasi pembayaran">
                    <p className="font-semibold">Konfirmasi pembayaran</p>
                    <p className="flex justify-between"><span>{cart.reduce((n, item) => n + item.quantity, 0)} barang</span><span>Total {rupiah(total)}</span></p>
                    <p className="flex justify-between"><span>Tunai</span><span>{rupiah(paidAmount ?? 0)}</span></p>
                    <p className="flex justify-between font-semibold"><span>Kembalian</span><span>{rupiah(change)}</span></p>
                    <p className="text-xs">Stok akan langsung dipotong setelah diproses.</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Button type="button" variant="outline" disabled={submitting} onClick={() => setConfirming(false)}>Kembali</Button>
                      <Button type="button" disabled={submitting} onClick={checkout}>{submitting ? 'Memproses...' : 'Ya, proses'}</Button>
                    </div>
                  </div>
                )}
                {receipt && <div className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
                  <p className="font-semibold">Nota transaksi #{receipt.id}</p>
                  <p>{new Date(receipt.createdAt).toLocaleString('id-ID')}</p>
                  <div className="my-2 space-y-1 border-y border-green-200 py-2">{receipt.items.map((item, index) => <p key={`${item.name}-${index}`} className="flex justify-between gap-3"><span>{item.name} × {withUnit(item.quantity, item.unit)}</span><span>{rupiah(item.subtotal)}</span></p>)}</div>
                  <p>Total: {rupiah(receipt.total)}</p>
                  <p>Tunai: {rupiah(receipt.paid)}</p>
                  <p>Kembalian: {rupiah(receipt.change)}</p>
                  <div className="mt-3 flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" onClick={downloadReceipt}>Unduh nota</Button><Button type="button" size="sm" variant="outline" onClick={printReceipt}>Cetak nota</Button></div>
                </div>}
                {!confirming && <Button type="submit" className="h-10 w-full" disabled={cart.length === 0 || submitting}>Proses Pembayaran</Button>}
              </form>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
