import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { api, getUser } from '@/lib/api'
import AppLayout from '@/components/AppLayout'
import { printQrLabels } from '@/lib/qr-labels'

type Product = {
  id: number
  name: string
  sku: string
  qrCode: string | null
  unit: string | null
  price: number
  minStock: number
  categoryId: number
  rackId: number | null
  stock: number
  lowStock: boolean
}

type Category = { id: number; name: string }
type Rack = { id: number; code: string }
type ProductForm = {
  name: string
  sku: string
  unit: string
  price: string
  minStock: string
  categoryId: string
  rackId: string
}
type DeleteResult = { result: 'deleted' | 'archived'; name: string }

const emptyForm: ProductForm = { name: '', sku: '', unit: '', price: '', minStock: '0', categoryId: '', rackId: '' }
const unitOptions = ['pak', 'pcs', 'botol', 'bks', 'bungkus', 'ikat', 'gulung', 'lembar', 'meter']

type PageData = { products: Product[]; archived: Product[]; categories: Category[]; racks: Rack[] }

async function fetchPageData(withArchived: boolean): Promise<PageData> {
  const [products, archived, categories, racks] = await Promise.all([
    api<Product[]>('/products'),
    withArchived ? api<Product[]>('/products?arsip=1') : Promise.resolve([]),
    api<Category[]>('/categories'),
    api<Rack[]>('/racks'),
  ])
  return { products, archived, categories, racks }
}

const rupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n)

const formFromProduct = (p: Product): ProductForm => ({
  name: p.name,
  sku: p.sku,
  unit: p.unit ?? '',
  price: String(p.price),
  minStock: String(p.minStock),
  categoryId: String(p.categoryId),
  rackId: p.rackId == null ? '' : String(p.rackId),
})

export default function Products() {
  const canManage = getUser()?.role === 'OWNER'
  const [products, setProducts] = useState<Product[]>([])
  const [archived, setArchived] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [racks, setRacks] = useState<Rack[]>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [categoryName, setCategoryName] = useState('')
  const [form, setForm] = useState<ProductForm>(emptyForm)
  const [editing, setEditing] = useState<Product | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null)
  const [view, setView] = useState<'active' | 'archived'>('active')
  const [query, setQuery] = useState('')
  const formRef = useRef<HTMLDivElement>(null)
  const noticeRef = useRef<HTMLDivElement>(null)

  // Pesan hasil simpan/hapus tampil di atas tabel; gulir ke sana supaya terlihat.
  useEffect(() => {
    if (message || error) noticeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [message, error])

  function printQr(items: Product[]) {
    if (items.length === 0) return
    setError('')
    try {
      if (!printQrLabels(items)) setError('Jendela cetak diblokir browser. Izinkan pop-up lalu coba lagi.')
    } catch {
      setError('Gagal membuat QR')
    }
  }

  function apply(data: PageData) {
    setProducts(data.products)
    setArchived(data.archived)
    setCategories(data.categories)
    setRacks(data.racks)
  }

  async function load() {
    try {
      apply(await fetchPageData(canManage))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data')
    }
  }

  useEffect(() => {
    fetchPageData(canManage)
      .then((data) => {
        setProducts(data.products)
        setArchived(data.archived)
        setCategories(data.categories)
        setRacks(data.racks)
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Gagal memuat data'))
      .finally(() => setLoading(false))
  }, [canManage])

  function startEdit(product: Product) {
    setEditing(product)
    setForm(formFromProduct(product))
    setConfirmDelete(null)
    setError('')
    setMessage('')
  }

  // Setelah form berganti ke mode ubah, gulir ke form (penting di HP, form ada di atas tabel).
  useEffect(() => {
    if (editing) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [editing])

  function cancelEdit() {
    setEditing(null)
    setForm(emptyForm)
  }

  async function createCategory(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await api<Category>('/categories', {
        method: 'POST',
        body: JSON.stringify({ name: categoryName }),
      })
      setCategoryName('')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kategori')
    }
  }

  async function saveProduct(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      if (editing) {
        await api<Product>(`/products/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: form.name,
            unit: form.unit.trim() || null,
            price: Number(form.price),
            minStock: Number(form.minStock),
            categoryId: Number(form.categoryId),
            rackId: form.rackId ? Number(form.rackId) : null,
          }),
        })
        setMessage(`${form.name} disimpan.`)
        setEditing(null)
      } else {
        await api<Product>('/products', {
          method: 'POST',
          body: JSON.stringify({
            name: form.name,
            sku: form.sku,
            unit: form.unit.trim() || undefined,
            price: Number(form.price),
            minStock: Number(form.minStock),
            categoryId: Number(form.categoryId),
            rackId: form.rackId ? Number(form.rackId) : undefined,
          }),
        })
        setMessage(`${form.name} ditambahkan.`)
      }
      setForm(emptyForm)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan barang')
    } finally {
      setSaving(false)
    }
  }

  async function deleteProduct(product: Product) {
    setError('')
    setMessage('')
    try {
      const res = await api<DeleteResult>(`/products/${product.id}`, { method: 'DELETE' })
      setMessage(
        res.result === 'deleted'
          ? `${res.name} dihapus permanen.`
          : `${res.name} dihapus dari daftar. Karena sudah punya riwayat penjualan atau stok, datanya disimpan di tab "Dihapus" dan bisa diaktifkan lagi.`,
      )
      setConfirmDelete(null)
      if (editing?.id === product.id) cancelEdit()
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus barang')
    }
  }

  async function restoreProduct(product: Product) {
    setError('')
    setMessage('')
    try {
      await api<Product>(`/products/${product.id}/restore`, { method: 'POST', body: '{}' })
      setMessage(`${product.name} aktif lagi.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengaktifkan barang')
    }
  }

  const list = view === 'archived' ? archived : products
  const keyword = query.trim().toLowerCase()
  const shown = keyword
    ? list.filter((p) => [p.name, p.sku, p.qrCode ?? ''].some((v) => v.toLowerCase().includes(keyword)))
    : list

  return (
    <AppLayout title="Barang">
      <div className={`grid gap-4 ${canManage ? 'lg:grid-cols-[320px_1fr]' : ''}`}>
        {canManage && <div className="scroll-mt-20 space-y-4" ref={formRef}>
          <Card className={editing ? 'ring-2 ring-primary' : ''}>
            <CardHeader><CardTitle>{editing ? 'Ubah Barang' : 'Tambah Barang'}</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={saveProduct} className="space-y-3">
                <div className="space-y-1"><Label htmlFor="product-name">Nama</Label><Input id="product-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                {editing ? (
                  <div className="space-y-1">
                    <Label>Kode barang (SKU)</Label>
                    <p className="rounded-lg bg-muted px-2 py-1.5 text-sm">{editing.sku}{editing.qrCode && <span className="ml-2 font-mono text-xs text-muted-foreground">{editing.qrCode}</span>}</p>
                    <p className="text-xs text-muted-foreground">Kode barang dan kode QR tidak bisa diubah supaya label yang sudah dicetak tetap berlaku.</p>
                  </div>
                ) : (
                  <div className="space-y-1"><Label htmlFor="product-sku">SKU</Label><Input id="product-sku" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} required /></div>
                )}
                <div className="space-y-1"><Label htmlFor="product-unit">Satuan</Label><Input id="product-unit" value={form.unit} placeholder="pak, pcs, botol, meter, ..." list="unit-options" maxLength={20} onChange={(e) => setForm({ ...form, unit: e.target.value })} /><datalist id="unit-options">{unitOptions.map((u) => <option key={u} value={u} />)}</datalist></div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1"><Label htmlFor="product-price">Harga</Label><Input id="product-price" type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required /></div>
                  <div className="space-y-1"><Label htmlFor="product-min">Stok min.</Label><Input id="product-min" type="number" min="0" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} required /></div>
                </div>
                <div className="space-y-1"><Label htmlFor="product-category">Kategori</Label><select id="product-category" className="h-8 w-full rounded-lg border px-2" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required><option value="">Pilih kategori</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                <div className="space-y-1"><Label htmlFor="product-rack">Rak</Label><select id="product-rack" className="h-8 w-full rounded-lg border px-2" value={form.rackId} onChange={(e) => setForm({ ...form, rackId: e.target.value })}><option value="">Belum ditempatkan</option>{racks.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}</select></div>
                {editing && <p className="text-xs text-muted-foreground">Mengubah harga tidak mengubah nota dan laporan transaksi yang sudah ada. Stok diubah lewat menu Stok.</p>}
                <div className="flex gap-2">
                  <Button type="submit" className="flex-1" disabled={saving}>{saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Barang'}</Button>
                  {editing && <Button type="button" variant="outline" onClick={cancelEdit}>Batal</Button>}
                </div>
              </form>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Kategori Baru</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={createCategory} className="flex gap-2"><Input value={categoryName} onChange={(e) => setCategoryName(e.target.value)} placeholder="Nama kategori" required /><Button type="submit">Tambah</Button></form>
            </CardContent>
          </Card>
        </div>}

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle>Daftar Barang</CardTitle>
            {view === 'active' && (
              <Button type="button" size="sm" variant="outline" disabled={products.length === 0} onClick={() => printQr(products)}>
                Cetak semua QR
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Input className="max-w-xs" type="search" placeholder="Cari nama atau kode barang" aria-label="Cari barang" value={query} onChange={(e) => setQuery(e.target.value)} />
              {canManage && (
                <div className="flex gap-1" role="group" aria-label="Tampilkan">
                  <Button type="button" size="sm" variant={view === 'active' ? 'default' : 'outline'} aria-pressed={view === 'active'} onClick={() => { setView('active'); setConfirmDelete(null) }}>Aktif ({products.length})</Button>
                  <Button type="button" size="sm" variant={view === 'archived' ? 'default' : 'outline'} aria-pressed={view === 'archived'} onClick={() => { setView('archived'); setConfirmDelete(null) }}>Dihapus ({archived.length})</Button>
                </div>
              )}
            </div>
            {loading && <p>Memuat...</p>}
            <div ref={noticeRef} className="scroll-mt-24">
              {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
              {message && <p role="status" className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{message}</p>}
            </div>
            {view === 'archived' && !loading && (
              <p className="mb-3 text-sm text-muted-foreground">Barang di sini sudah dihapus dari kasir, stok, dan gudang, tetapi riwayat dan laporannya tetap tersimpan.</p>
            )}
            {!loading && shown.length === 0 && (
              <p className="text-sm text-muted-foreground">{keyword ? 'Tidak ada barang yang cocok.' : view === 'archived' ? 'Tidak ada barang yang dihapus.' : 'Belum ada barang.'}</p>
            )}
            {!loading && shown.length > 0 && (
              <Table>
                <TableHeader><TableRow><TableHead>Barang</TableHead><TableHead className="hidden text-right sm:table-cell">Harga</TableHead><TableHead className="text-right">Stok</TableHead><TableHead className="text-right">Aksi</TableHead></TableRow></TableHeader>
                <TableBody>{shown.map((p) => (
                  <TableRow key={p.id} className={editing?.id === p.id ? 'bg-primary/5' : ''}>
                    <TableCell className="min-w-32 whitespace-normal"><p>{p.name}</p><p className="text-xs text-muted-foreground">{p.sku}{p.qrCode && <span className="ml-1.5 font-mono" title="Kode QR permanen">{p.qrCode}</span>}</p><p className="text-xs sm:hidden">{rupiah(p.price)}{p.unit && `/${p.unit}`}</p></TableCell>
                    <TableCell className="hidden text-right sm:table-cell">{rupiah(p.price)}{p.unit && <span className="text-xs text-muted-foreground">/{p.unit}</span>}</TableCell>
                    <TableCell className="text-right"><p>{p.stock}{p.unit && <span className="text-xs text-muted-foreground"> {p.unit}</span>}</p>{view === 'active' && p.lowStock && <p className="mt-0.5 text-xs font-medium text-red-700">Stok menipis</p>}</TableCell>
                    <TableCell className="text-right">
                      {confirmDelete === p.id ? (
                        <div className="ml-auto flex max-w-64 flex-col items-end gap-1 whitespace-normal text-left">
                          <p className="text-xs">Hapus <strong>{p.name}</strong>?{p.stock > 0 && ` Stoknya masih ${p.stock}${p.unit ? ` ${p.unit}` : ''}.`}</p>
                          <div className="flex gap-1">
                            <Button type="button" size="sm" variant="destructive" onClick={() => deleteProduct(p)}>Ya, hapus</Button>
                            <Button type="button" size="sm" variant="outline" onClick={() => setConfirmDelete(null)}>Batal</Button>
                          </div>
                        </div>
                      ) : view === 'archived' ? (
                        <Button type="button" size="sm" variant="outline" onClick={() => restoreProduct(p)}>Aktifkan lagi</Button>
                      ) : (
                        <div className="flex flex-col items-end sm:flex-row sm:justify-end">
                          <Button type="button" size="sm" variant="ghost" className="px-2" aria-label={`Cetak QR ${p.name}`} onClick={() => printQr([p])}>QR</Button>
                          {canManage && <Button type="button" size="sm" variant="ghost" className="px-2" aria-label={`Ubah ${p.name}`} onClick={() => startEdit(p)}>Ubah</Button>}
                          {canManage && <Button type="button" size="sm" variant="ghost" className="px-2 text-red-600 hover:text-red-700" aria-label={`Hapus ${p.name}`} onClick={() => setConfirmDelete(p.id)}>Hapus</Button>}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}</TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
