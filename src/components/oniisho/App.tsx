'use client'

import { useEffect, useState } from 'react'
import { FileText, Home, Package, Settings, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Toaster } from './toast'
import Dashboard from './screens/Dashboard'
import ProductsScreen from './screens/Products'
import InvoicesScreen from './screens/Invoices'
import CustomersScreen from './screens/Customers'
import SettingsScreen from './screens/Settings'

/** Tiny hash router — returns segments of current hash, e.g. "#/products/p_1/edit" → ['products','p_1','edit'] */
export function useHashRoute(): string[] {
  const [hash, setHash] = useState('')
  useEffect(() => {
    const onHash = () => setHash(window.location.hash)
    onHash()
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean)
}

const NAV = [
  { href: '#/', label: 'داشبورد', icon: Home, match: (s: string[]) => s.length === 0 || s[0] === 'dashboard' },
  { href: '#/products', label: 'کالاها', icon: Package, match: (s: string[]) => s[0] === 'products' },
  { href: '#/invoices', label: 'فاکتورها', icon: FileText, match: (s: string[]) => s[0] === 'invoices' },
  { href: '#/customers', label: 'مشتری‌ها', icon: Users, match: (s: string[]) => s[0] === 'customers' },
  { href: '#/settings', label: 'تنظیمات', icon: Settings, match: (s: string[]) => s[0] === 'settings' },
]

function BottomNav({ seg }: { seg: string[] }) {
  return (
    <nav
      className="no-print fixed inset-x-0 bottom-0 z-[100] border-t border-stone-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80"
      aria-label="ناوبری اصلی"
    >
      <div className="mx-auto max-w-3xl grid grid-cols-5">
        {NAV.map((item) => {
          const active = item.match(seg)
          return (
            <a
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-medium transition-colors',
                active ? 'text-teal-700' : 'text-stone-400 hover:text-stone-600',
              )}
            >
              <item.icon className={cn('w-5 h-5', active && 'stroke-[2.4]')} />
              {item.label}
            </a>
          )
        })}
      </div>
    </nav>
  )
}

function Screen({ seg }: { seg: string[] }) {
  const root = seg[0] || 'dashboard'
  switch (root) {
    case 'dashboard':
      return <Dashboard />
    case 'products':
      return <ProductsScreen seg={seg} />
    case 'invoices':
      return <InvoicesScreen seg={seg} />
    case 'customers':
      return <CustomersScreen seg={seg} />
    case 'settings':
      return <SettingsScreen />
    default:
      return <Dashboard />
  }
}

export default function App() {
  const seg = useHashRoute()
  /* keep a stable key per top-level route so forms reset on navigation */
  const routeKey = seg.join('/') || 'dashboard'
  return (
    <div className="min-h-dvh">
      <main className="mx-auto w-full max-w-3xl px-3 pt-4 pb-28">
        <div key={routeKey}>
          <Screen seg={seg} />
        </div>
      </main>
      <BottomNav seg={seg} />
      <Toaster />
    </div>
  )
}
