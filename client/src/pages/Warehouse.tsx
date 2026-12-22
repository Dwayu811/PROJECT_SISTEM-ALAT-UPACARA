import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { MapPin, Plus, Printer, X } from 'lucide-react'
import AppLayout from '@/components/AppLayout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { escapeHtml, printHtml } from '@/lib/print'
import { api, getUser } from '@/lib/api'
import { searchItems, suggestQuery } from '@/lib/search'
import Highlight from '@/components/Highlight'
import SearchBox from '@/components/SearchBox'

type Rack = { id: number; code: string; description?: string | null }
type Product = {
  id: number
  name: string
  sku: string
  unit: string | null
  stock: number
  lowStock: boolean
  rackId: number | null
}

// Kunci untuk barang yang belum punya rak.
const UNPLACED = 'none'
type RackKey = number | typeof UNPLACED

const withUnit = (n: number, unit: string | null) => (unit ? `${n} ${unit}` : String(n))

export default function Warehouse() {
  const canManage = getUser()?.role === 'OWNER'
  const [racks, setRacks] = useState<Rack[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [selected, setSelected] = useState<RackKey | null>(null)
  const [query, setQuery] = useState('')
  const [showRackForm, setShowRackForm] = useState(false)
  const [rackForm, setRackForm] = useState({ code: '', description: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const panelRef = useRef<HTMLDivElement>(null)

  // Isi rak tampil di bawah kartu; gulir ke sana saat rak dipilih.
  useEffect(() => {
    if (selected !== null) panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [selected])

  async function load() {
    const [r, p] = await Promise.all([api<Rack[]>('/racks'), api<Product[]>('/products')])
    setRacks(r)
    setProducts(p)
  }

  useEffect(() => {
    Promise.all([api<Rack[]>('/racks'), api<Product[]>('/products')])
      .then(([r, p]) => {
        setRacks(r)
        setProducts(p)
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Gagal memuat gudang'))
      .finally(() => setLoading(false))
  }, [])

  const sortedRacks = useMemo(
    () => [...racks].sort((a, b) => a.code.localeCompare(b.code, 'id', { numeric: true })),
    [racks],
  )
  const rackById = useMemo(() => new Map(racks.map((r) => [r.id, r])), [racks])
  const itemsByRack = useMemo(() => {
    const map = new Map<RackKey, Product[]>()
    for (const p of products) {
      const key: RackKey = p.rackId != null && rackById.has(p.rackId) ? p.rackId : UNPLACED
      map.set(key, [...(map.get(key) ?? []), p])
    }
    return map
  }, [products, rackById])

  const keyword = query.trim()
  const searchable = (p: Product) => ({ name: p.name, sku: p.sku, extra: `${p.rackId != null ? (rackById.get(p.rackId)?.code ?? '') : ''} ${p.unit ?? ''}` })
  const matches = keyword ? searchItems(products, keyword, searchable) : []
  const suggestion = keyword && matches.length === 0 ? suggestQuery(products, keyword, searchable) : null
  const matchCount = (key: RackKey) => matches.filter((p) => (p.rackId != null && rackById.has(p.rackId) ? p.rackId : UNPLACED) === key).length

  const rackLabel = (key: RackKey) => (key === UNPLACED ? 'Belum ditempatkan' : (rackById.get(key)?.code ?? '?'))
  const unplacedCount = itemsByRack.get(UNPLACED)?.length ?? 0
  // Panel "Belum ditempatkan" ditutup bila semua barangnya sudah punya rak.
  const openRack = selected === UNPLACED && unplacedCount === 0 ? null : selected
  const selectedItems = openRack === null ? [] : (itemsByRack.get(openRack) ?? [])
  const cards: RackKey[] = [...sortedRacks.map((r) => r.id), ...(unplacedCount ? [UNPLACED as RackKey] : [])]

  function notify(text: string) {
    setError('')
    setMessage(text)
  }

  async function addRack(e: FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    try {
      const rack = await api<Rack>('/racks', { method: 'POST', body: JSON.stringify({ code: rackForm.code, description: rackForm.description || undefined }) })
      setRackForm({ code: '', description: '' })
      setShowRackForm(false)
      notify(`Rak ${rack.code} ditambahkan.`)
      await load()
      setSelected(rack.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan rak')
    }
  }

  async function moveProduct(product: Product, target: string) {
    setError('')
    setMessage('')
    const rackId = target === UNPLACED ? null : Number(target)
    try {
      await api(`/products/${product.id}`, { method: 'PATCH', body: JSON.stringify({ rackId }) })
      notify(`${product.name} dipindah ke ${rackId === null ? 'belum ditempatkan' : `rak ${rackById.get(rackId)?.code}`}.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memindahkan barang')
    }
  }

  function printBlocked(opened: boolean) {
    if (!opened) setError('Jendela cetak diblokir browser. Izinkan pop-up lalu coba lagi.')
  }

  function printProductLabel(product: Product) {
    const location = product.rackId != null ? (rackById.get(product.rackId)?.code ?? '-') : 'Belum ditempatkan'
    printBlocked(printHtml(`<!doctype html><html><head><title>Label ${escapeHtml(product.sku)}</title><style>body{font-family:Arial,sans-serif;padding:24px}.label{border:1px dashed #555;padding:20px;max-width:320px}h1{font-size:20px;margin:0 0 12px}p{margin:6px 0}.sku{font-size:18px;font-weight:bold}</style></head><body><div class="label"><h1>${escapeHtml(product.name)}</h1><p class="sku">${escapeHtml(product.sku)}</p><p>Lokasi: ${escapeHtml(location)}</p></div></body></html>`, 'width=480,height=360'))
  }

  // Papan nama rak: kode besar, keterangan, dan daftar isi rak untuk ditempel di rak.
  function printRackSign(key: RackKey) {
    if (key === UNPLACED) return
    const rack = rackById.get(key)
    if (!rack) return
    const items = (itemsByRack.get(key) ?? []).map((p) => `<li>${escapeHtml(p.name)} <small>${escapeHtml(p.sku)}</small></li>`).join('')
    printBlocked(printHtml(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Rak ${escapeHtml(rack.code)}</title><style>body{font-family:Arial,sans-serif;max-width:680px;margin:24px auto;padding:0 16px;color:#222}.code{font-size:96px;font-weight:bold;line-height:1;margin:0;border:4px solid #222;display:inline-block;padding:8px 24px;border-radius:12px}h2{font-size:22px;margin:16px 0 4px}ul{columns:2;padding-left:18px;font-size:14px}li{margin:3px 0;break-inside:avoid}small{color:#666}</style></head><body><p class="code">${escapeHtml(rack.code)}</p><h2>${escapeHtml(rack.description || '')}</h2><p>${(itemsByRack.get(key) ?? []).length} barang</p><ul>${items}</ul></body></html>`, 'width=760,height=860'))
  }

  return (
    <AppLayout title="Gudang">
      <Card className="mb-4">
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchBox className="flex-1" shortcut value={query} onChange={setQuery} placeholder="Cari barang, mis. dupa atau WD-012" label="Cari lokasi barang" />
          {canManage && (
            <Button type="button" variant="outline" className="gap-2" onClick={() => setShowRackForm(!showRackForm)} aria-expanded={showRackForm}>
              {showRackForm ? <X className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
              {showRackForm ? 'Tutup' : 'Rak baru'}
            </Button>
          )}
        </CardContent>
        {canManage && showRackForm && (
          <CardContent className="border-t pt-4">
            <form onSubmit={addRack} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="space-y-1 sm:w-32"><Label htmlFor="rack-code">Kode rak</Label><Input id="rack-code" value={rackForm.code} placeholder="R6" onChange={(e) => setRackForm({ ...rackForm, code: e.target.value })} required /></div>
              <div className="flex-1 space-y-1"><Label htmlFor="rack-desc">Keterangan</Label><Input id="rack-desc" value={rackForm.description} placeholder="mis. Rak kaca depan, kain dan wastra" onChange={(e) => setRackForm({ ...rackForm, description: e.target.value })} /></div>
              <Button type="submit">Simpan rak</Button>
            </form>
          </CardContent>
        )}
      </Card>

      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{message}</p>}

      {keyword && (
        <Card className="mb-4">
          <CardHeader><CardTitle className="text-base">Hasil pencarian ({matches.length})</CardTitle></CardHeader>
          <CardContent>
            {matches.length === 0 ? (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>Tidak ada barang yang cocok dengan “{keyword}”.</p>
                {suggestion && <p>Mungkin maksudnya <button type="button" className="font-medium text-primary underline underline-offset-2" onClick={() => setQuery(suggestion)}>{suggestion}</button>?</p>}
              </div>
            ) : (
              <ul className="divide-y">
                {matches.map((p) => {
                  const key: RackKey = p.rackId != null && rackById.has(p.rackId) ? p.rackId : UNPLACED
                  return (
                    <li key={p.id} className="flex items-center gap-3 py-2.5">
                      <button
                        type="button"
                        className={`flex h-12 min-w-14 shrink-0 flex-col items-center justify-center rounded-lg px-2 text-center font-semibold ${key === UNPLACED ? 'bg-amber-100 text-amber-800' : 'bg-primary text-primary-foreground'}`}
                        onClick={() => setSelected(key)}
                        title="Lihat isi rak"
                      >
                        <span className="text-[10px] font-normal uppercase opacity-80">{key === UNPLACED ? '' : 'Rak'}</span>
                        <span className={key === UNPLACED ? 'text-xs' : 'text-lg leading-none'}>{key === UNPLACED ? 'Belum ada' : rackLabel(key)}</span>
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium"><Highlight text={p.name} query={keyword} /></p>
                        <p className="text-xs text-muted-foreground"><Highlight text={p.sku} query={keyword} /> · stok {withUnit(p.stock, p.unit)}{p.lowStock && <span className="ml-1 font-medium text-red-700">· menipis</span>}</p>
                      </div>
                      <Button type="button" variant="ghost" size="sm" className="gap-1" onClick={() => printProductLabel(p)}><Printer className="size-3.5" aria-hidden="true" />Label</Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      <section aria-label="Daftar rak" className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {loading && <p className="text-sm text-muted-foreground">Memuat rak...</p>}
        {!loading && cards.length === 0 && <p className="col-span-full text-sm text-muted-foreground">Belum ada rak. {canManage ? 'Klik “Rak baru” untuk menambah.' : ''}</p>}
        {cards.map((key) => {
          const items = itemsByRack.get(key) ?? []
          const low = items.filter((p) => p.lowStock).length
          const hits = keyword ? matchCount(key) : 0
          const isSelected = openRack === key
          const rack = key === UNPLACED ? null : rackById.get(key)
          return (
            <button
              key={String(key)}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelected(isSelected ? null : key)}
              className={`flex min-h-32 flex-col rounded-2xl border p-4 text-left transition ${
                isSelected ? 'border-primary bg-primary/5 ring-2 ring-primary' : hits ? 'border-primary ring-2 ring-primary/40' : 'border-border bg-card hover:border-primary/50'
              } ${keyword && !hits ? 'opacity-50' : ''} ${key === UNPLACED ? 'border-dashed' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className={`font-semibold tracking-tight ${key === UNPLACED ? 'text-base text-amber-800' : 'text-3xl'}`}>{rack ? rack.code : 'Belum ditempatkan'}</span>
                {hits > 0 && <span className="shrink-0 whitespace-nowrap rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">{hits} cocok</span>}
              </div>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{rack ? (rack.description || 'Tanpa keterangan') : 'Barang tanpa lokasi rak'}</p>
              <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 text-xs">
                <span className="font-medium">{items.length} barang</span>
                {low > 0 && <span className="font-medium text-red-700">{low} menipis</span>}
              </div>
            </button>
          )
        })}
      </section>

      {openRack !== null && (
        <Card ref={panelRef} className="scroll-mt-24">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2"><MapPin className="size-4" aria-hidden="true" />{openRack === UNPLACED ? 'Belum ditempatkan' : `Rak ${rackLabel(openRack)}`}</CardTitle>
              {openRack !== UNPLACED && rackById.get(openRack)?.description && <p className="mt-1 text-sm text-muted-foreground">{rackById.get(openRack)?.description}</p>}
            </div>
            <div className="flex gap-2">
              {openRack !== UNPLACED && <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => printRackSign(openRack)}><Printer className="size-4" aria-hidden="true" />Cetak label rak</Button>}
              <Button type="button" variant="ghost" size="sm" aria-label="Tutup isi rak" onClick={() => setSelected(null)}><X className="size-4" aria-hidden="true" /></Button>
            </div>
          </CardHeader>
          <CardContent>
            {selectedItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">Rak ini masih kosong.{canManage ? ' Pindahkan barang ke sini dari rak lain lewat pilihan “Pindah ke”.' : ''}</p>
            ) : (
              <ul className="divide-y">
                {selectedItems.map((p) => (
                  <li key={p.id} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.sku} · stok {withUnit(p.stock, p.unit)}{p.lowStock && <span className="ml-1 font-medium text-red-700">· menipis</span>}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {canManage && (
                        <select
                          aria-label={`Pindahkan ${p.name} ke rak`}
                          className="h-8 w-36 rounded-lg border bg-background px-2 text-sm sm:w-40"
                          value=""
                          onChange={(e) => e.target.value && moveProduct(p, e.target.value)}
                        >
                          <option value="">Pindah ke…</option>
                          {sortedRacks.filter((r) => r.id !== openRack).map((r) => <option key={r.id} value={r.id}>Rak {r.code}{r.description ? ` · ${r.description}` : ''}</option>)}
                          {openRack !== UNPLACED && <option value={UNPLACED}>Belum ditempatkan</option>}
                        </select>
                      )}
                      <Button type="button" variant="ghost" size="sm" className="gap-1" onClick={() => printProductLabel(p)}><Printer className="size-3.5" aria-hidden="true" />Label</Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
      {openRack === null && !loading && cards.length > 0 && (
        <p className="text-sm text-muted-foreground">Klik salah satu rak untuk melihat isinya{canManage ? ' dan memindahkan barang' : ''}.</p>
      )}
    </AppLayout>
  )
}
