import { useEffect, useState, type FormEvent } from 'react'
import AppLayout from '@/components/AppLayout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { downloadShoppingList, printShoppingList } from '@/lib/shopping-list'

type Product = { id: number; name: string; sku: string; stock: number }
type LowStock = { id: number; name: string; sku: string; stock: number; minStock: number; shortfall: number; suggestedOrder: number }
type PurchaseLineForm = { productId: string; quantity: string; unitCost: string }
type PurchaseForm = {
  supplierName: string
  referenceNumber: string
  note: string
  items: PurchaseLineForm[]
}
type PurchaseHistory = {
  id: number
  kind: 'PURCHASE' | 'MANUAL'
  supplierName: string | null
  referenceNumber: string | null
  note: string | null
  total: number | null
  createdAt: string
  userName: string
  items: { productId: number; productName: string; quantity: number; unitCost: number | null; subtotal: number | null }[]
}
type StockMovementForm = { productId: string; type: 'OUT' | 'ADJUST'; quantity: string; note: string }

const emptyPurchaseForm = (): PurchaseForm => ({
  supplierName: '',
  referenceNumber: '',
  note: '',
  items: [{ productId: '', quantity: '1', unitCost: '' }],
})

const rupiah = (amount: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount)

export default function Stock() {
  const [products, setProducts] = useState<Product[]>([])
  const [lowStock, setLowStock] = useState<LowStock[]>([])
  const [purchases, setPurchases] = useState<PurchaseHistory[]>([])
  const [purchase, setPurchase] = useState<PurchaseForm>(emptyPurchaseForm)
  const [movement, setMovement] = useState<StockMovementForm>({
    productId: '',
    type: 'OUT',
    quantity: '',
    note: '',
  })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingPurchase, setSavingPurchase] = useState(false)
  const [savingMovement, setSavingMovement] = useState(false)

  async function load() {
    setError('')
    try {
      const [productData, lowStockData, purchaseData] = await Promise.all([
        api<Product[]>('/products'),
        api<LowStock[]>('/low-stock'),
        api<PurchaseHistory[]>('/purchases'),
      ])
      setProducts(productData)
      setLowStock(lowStockData)
      setPurchases(purchaseData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data stok')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  function updatePurchaseItem(index: number, update: Partial<PurchaseLineForm>) {
    setPurchase((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => itemIndex === index ? { ...item, ...update } : item),
    }))
  }

  const purchaseTotal = purchase.items.reduce(
    (total, item) => total + (Number(item.quantity) || 0) * (Number(item.unitCost) || 0),
    0,
  )

  async function submitPurchase(e: FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    setSavingPurchase(true)
    try {
      const result = await api<{ purchaseId: number; total: number }>('/purchases', {
        method: 'POST',
        body: JSON.stringify({
          supplierName: purchase.supplierName,
          referenceNumber: purchase.referenceNumber || undefined,
          note: purchase.note || undefined,
          items: purchase.items.map((item) => ({
            productId: Number(item.productId),
            quantity: Number(item.quantity),
            unitCost: Number(item.unitCost),
          })),
        }),
      })
      setMessage(`Transaksi restok #${result.purchaseId} tersimpan · ${rupiah(result.total)}`)
      setPurchase(emptyPurchaseForm())
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi restok')
    } finally {
      setSavingPurchase(false)
    }
  }

  async function submitMovement(e: FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    setSavingMovement(true)
    try {
      await api('/stock-movements', {
        method: 'POST',
        body: JSON.stringify({
          productId: Number(movement.productId),
          type: movement.type,
          quantity: Number(movement.quantity),
          note: movement.note || undefined,
        }),
      })
      setMessage('Pergerakan stok berhasil disimpan')
      setMovement({ productId: '', type: 'OUT', quantity: '', note: '' })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pergerakan stok')
    } finally {
      setSavingMovement(false)
    }
  }

  return (
    <AppLayout title="Stok & Restok">
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">{message}</p>}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)]">
        <Card>
          <CardHeader><CardTitle>Transaksi Restok / Pembelian</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={submitPurchase} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="supplier-name">Pemasok</Label>
                  <Input id="supplier-name" value={purchase.supplierName} onChange={(e) => setPurchase({ ...purchase, supplierName: e.target.value })} required maxLength={120} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="purchase-reference">Nomor nota / referensi (opsional)</Label>
                  <Input id="purchase-reference" value={purchase.referenceNumber} onChange={(e) => setPurchase({ ...purchase, referenceNumber: e.target.value })} maxLength={80} />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold">Barang yang dibeli</h3>
                  <Button type="button" variant="outline" size="sm" onClick={() => setPurchase({
                    ...purchase,
                    items: [...purchase.items, { productId: '', quantity: '1', unitCost: '' }],
                  })}>
                    Tambah barang
                  </Button>
                </div>
                {purchase.items.map((item, index) => (
                  <div key={index} className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[minmax(0,1fr)_90px_minmax(130px,0.7fr)_auto] sm:items-end">
                    <div className="space-y-1">
                      <Label htmlFor={`purchase-product-${index}`}>Barang</Label>
                      <select id={`purchase-product-${index}`} className="h-9 w-full rounded-lg border px-2" value={item.productId} onChange={(e) => updatePurchaseItem(index, { productId: e.target.value })} required>
                        <option value="">Pilih barang</option>
                        {products.map((product) => <option key={product.id} value={product.id}>{product.name} · stok {product.stock}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`purchase-quantity-${index}`}>Jumlah</Label>
                      <Input id={`purchase-quantity-${index}`} type="number" min="1" step="1" value={item.quantity} onChange={(e) => updatePurchaseItem(index, { quantity: e.target.value })} required />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`purchase-cost-${index}`}>Harga beli / unit</Label>
                      <Input id={`purchase-cost-${index}`} type="number" min="0" step="1" value={item.unitCost} onChange={(e) => updatePurchaseItem(index, { unitCost: e.target.value })} required />
                    </div>
                    {purchase.items.length > 1 && (
                      <Button type="button" variant="outline" size="sm" aria-label={`Hapus baris barang ${index + 1}`} onClick={() => setPurchase({
                        ...purchase,
                        items: purchase.items.filter((_, itemIndex) => itemIndex !== index),
                      })}>
                        Hapus
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <Label htmlFor="purchase-note">Catatan (opsional)</Label>
                <Input id="purchase-note" value={purchase.note} onChange={(e) => setPurchase({ ...purchase, note: e.target.value })} maxLength={500} />
              </div>

              <div className="flex items-center justify-between border-t pt-3">
                <span className="font-semibold">Total pembelian</span>
                <span className="text-lg font-semibold">{rupiah(purchaseTotal)}</span>
              </div>
              <Button type="submit" className="w-full" disabled={savingPurchase || products.length === 0}>
                {savingPurchase ? 'Menyimpan transaksi...' : 'Simpan Transaksi Restok'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
              <CardTitle>Stok Menipis / Daftar Belanja</CardTitle>
              {lowStock.length > 0 && (
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => { if (!printShoppingList(lowStock)) window.alert('Jendela cetak diblokir browser. Izinkan pop-up lalu coba lagi.') }}>Cetak</Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => downloadShoppingList(lowStock)}>Unduh CSV</Button>
                </div>
              )}
            </CardHeader>
            <CardContent>
              {loading ? <p className="text-sm text-muted-foreground">Memuat stok...</p> : lowStock.length === 0 ? (
                <p className="text-sm text-muted-foreground">Tidak ada barang yang perlu direstok.</p>
              ) : (
                <Table>
                  <TableHeader><TableRow><TableHead>Barang</TableHead><TableHead className="text-right">Stok</TableHead><TableHead className="text-right">Saran beli</TableHead></TableRow></TableHeader>
                  <TableBody>{lowStock.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell><p>{product.name}</p><p className="text-xs text-muted-foreground">{product.sku}</p></TableCell>
                      <TableCell className="text-right">{product.stock} / {product.minStock}</TableCell>
                      <TableCell className="text-right font-semibold">{product.suggestedOrder}</TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Barang Keluar / Penyesuaian</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={submitMovement} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="movement-product">Barang</Label>
                  <select id="movement-product" className="h-9 w-full rounded-lg border px-2" value={movement.productId} onChange={(e) => setMovement({ ...movement, productId: e.target.value })} required>
                    <option value="">Pilih barang</option>
                    {products.map((product) => <option key={product.id} value={product.id}>{product.name} · stok {product.stock}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="movement-type">Jenis</Label>
                  <select id="movement-type" className="h-9 w-full rounded-lg border px-2" value={movement.type} onChange={(e) => {
                    const type = e.target.value
                    if (type === 'OUT' || type === 'ADJUST') setMovement({ ...movement, type })
                  }}>
                    <option value="OUT">Barang keluar</option>
                    <option value="ADJUST">Penyesuaian (+/-)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="movement-quantity">Jumlah</Label>
                  <Input id="movement-quantity" type="number" min={movement.type === 'OUT' ? 1 : undefined} step="1" value={movement.quantity} onChange={(e) => setMovement({ ...movement, quantity: e.target.value })} required />
                  {movement.type === 'ADJUST' && <p className="text-xs text-muted-foreground">Gunakan nilai negatif untuk mengurangi stok.</p>}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="movement-note">Catatan</Label>
                  <Input id="movement-note" value={movement.note} onChange={(e) => setMovement({ ...movement, note: e.target.value })} />
                </div>
                <Button type="submit" variant="outline" className="w-full" disabled={savingMovement}>
                  {savingMovement ? 'Menyimpan...' : 'Catat Pergerakan'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="mt-4">
        <CardHeader><CardTitle>Riwayat Transaksi Restok</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-muted-foreground">Memuat transaksi...</p> : purchases.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada transaksi restok.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Transaksi</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Pemasok</TableHead>
                    <TableHead>Rincian barang</TableHead>
                    <TableHead>Petugas</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>{purchases.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>
                      <p className="font-medium">{entry.kind === 'PURCHASE' ? `Pembelian #${entry.id}` : `Barang masuk #${entry.id}`}</p>
                      {entry.referenceNumber && <p className="text-xs text-muted-foreground">{entry.referenceNumber}</p>}
                    </TableCell>
                    <TableCell>{new Date(entry.createdAt).toLocaleString('id-ID')}</TableCell>
                    <TableCell>{entry.supplierName ?? 'Tidak tercatat'}</TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {entry.items.map((item) => (
                          <p key={`${entry.id}-${item.productId}`}>
                            {item.productName} × {item.quantity}
                            {item.unitCost === null ? '' : ` · ${rupiah(item.unitCost)} / unit`}
                          </p>
                        ))}
                        {entry.note && <p className="text-xs text-muted-foreground">{entry.note}</p>}
                      </div>
                    </TableCell>
                    <TableCell>{entry.userName}</TableCell>
                    <TableCell className="text-right font-medium">{entry.total === null ? '—' : rupiah(entry.total)}</TableCell>
                  </TableRow>
                ))}</TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </AppLayout>
  )
}
