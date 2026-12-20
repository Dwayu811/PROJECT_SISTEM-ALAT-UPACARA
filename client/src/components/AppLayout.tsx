import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  ChartColumn,
  LayoutDashboard,
  LogOut,
  Package,
  ShoppingBasket,
  Warehouse,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api, getUser, setToken, setUser } from '@/lib/api'

const links = [
  { to: '/', label: 'Ringkasan', icon: LayoutDashboard },
  { to: '/products', label: 'Barang', icon: Package },
  { to: '/stock', label: 'Stok', icon: ArrowLeftRight },
  { to: '/warehouse', label: 'Gudang', icon: Warehouse },
  { to: '/sales', label: 'Kasir', icon: ShoppingBasket },
  { to: '/reports', label: 'Laporan', icon: ChartColumn, ownerOnly: true },
]

export default function AppLayout({ title, children }: { title: string; children: ReactNode }) {
  const navigate = useNavigate()
  const user = getUser()
  const [lowStockCount, setLowStockCount] = useState(0)

  // Notifikasi stok minimum: jumlah barang yang perlu direstok tampil di menu Stok.
  useEffect(() => {
    let active = true
    api<unknown[]>('/low-stock')
      .then((items) => { if (active) setLowStockCount(items.length) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  function logout() {
    setToken(null)
    setUser(null)
    navigate('/login', { replace: true })
  }

  const initials = user?.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border/80 bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-[1600px] items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <ShoppingBasket className="size-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-semibold tracking-tight">Toko Upacara</p>
              <p className="text-xs text-muted-foreground">Sistem kasir & gudang</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {user && (
              <div className="hidden items-center gap-2.5 sm:flex">
                <div className="flex size-9 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                  {initials}
                </div>
                <div className="leading-tight">
                  <p className="text-sm font-medium">{user.name}</p>
                  <p className="mt-1 text-xs capitalize text-muted-foreground">{user.role.toLowerCase()}</p>
                </div>
              </div>
            )}
            <Button variant="outline" size="sm" onClick={logout} className="gap-2">
              <LogOut className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1600px] grid-cols-[minmax(0,1fr)] md:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="min-w-0 border-b border-border/80 bg-card/60 px-3 py-3 md:sticky md:top-[68px] md:h-[calc(100vh-68px)] md:border-r md:border-b-0 md:px-4 md:py-7">
          <p className="mb-3 hidden px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground md:block">
            Menu utama
          </p>
          <nav aria-label="Navigasi utama" className="flex gap-1 overflow-x-auto md:flex-col">
            {links.filter((link) => !link.ownerOnly || user?.role === 'OWNER').map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-secondary hover:text-secondary-foreground'
                  }`
                }
              >
                <Icon className="size-[18px]" aria-hidden="true" />
                {label}
                {to === '/stock' && lowStockCount > 0 && (
                  <span className="ml-auto rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-semibold text-white" title={`${lowStockCount} barang perlu direstok`}>
                    {lowStockCount}<span className="sr-only"> barang perlu direstok</span>
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="mt-8 hidden rounded-2xl bg-secondary/70 p-4 md:block">
            <p className="text-sm font-semibold text-secondary-foreground">Operasional lebih tertata</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Pantau stok, kelola lokasi barang, dan catat transaksi dari satu sistem.
            </p>
          </div>
        </aside>
        <main className="min-w-0 px-4 py-6 md:px-8 md:py-8">
          <div className="mb-6">
            <p className="mb-1 text-xs font-medium uppercase tracking-[0.14em] text-primary">Kasir & Gudang</p>
            <h1 className="text-2xl font-semibold tracking-tight md:text-[28px]">{title}</h1>
          </div>
          {children}
        </main>
      </div>
    </div>
  )
}
