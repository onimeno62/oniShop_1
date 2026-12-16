'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, Package, Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import {
  formatDate,
  formatDateShort,
  formatDateTime,
  formatMoney,
  formatNum,
  parseNum,
} from '@/lib/format'
import { useOniisho, isLowStock, type Product } from '@/store/oniisho'

/* ---------------- formatting hook ---------------- */

export function useFmt() {
  const persian = useOniisho((s) => s.settings.persianDigits)
  return useMemo(
    () => ({
      persian,
      money: (n: number) => formatMoney(n, persian),
      num: (n: number) => formatNum(n, persian),
      date: (iso: string) => formatDate(iso, persian),
      dateShort: (iso: string) => formatDateShort(iso, persian),
      dateTime: (iso: string) => formatDateTime(iso, persian),
    }),
    [persian],
  )
}

/* ---------------- modal ---------------- */

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-[110] bg-black/50 flex items-end sm:items-center justify-center no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={cn(
          'bg-white w-full rounded-t-2xl sm:rounded-2xl max-h-[92vh] flex flex-col shadow-xl',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b shrink-0">
          <h3 className="font-bold text-[15px]">{title}</h3>
          <button
            onClick={onClose}
            aria-label="بستن"
            className="p-1.5 rounded-full text-gray-500 hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto scroll-thin">{children}</div>
      </div>
    </div>
  )
}

/* ---------------- form bits ---------------- */

export function Field({
  label,
  required,
  hint,
  children,
  className,
}: {
  label: string
  required?: boolean
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label className="block text-sm font-medium text-stone-700">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-stone-400 leading-5">{hint}</p>}
    </div>
  )
}

/** Money/number input with thousand separators; accepts Persian digits. */
export function MoneyInput({
  value,
  onChange,
  placeholder,
  disabled,
  allowDecimal,
}: {
  value: number
  onChange: (n: number) => void
  placeholder?: string
  disabled?: boolean
  allowDecimal?: boolean
}) {
  const [text, setText] = useState(value ? formatNum(value) : '')
  const lastSync = useRef(value)
  useEffect(() => {
    if (value !== lastSync.current) {
      lastSync.current = value
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sync external value prop into local editing state
      setText(value ? formatNum(value) : '')
    }
  }, [value])
  return (
    <Input
      dir="ltr"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      className="text-left font-medium"
      value={text}
      placeholder={placeholder || '0'}
      disabled={disabled}
      onChange={(e) => {
        const raw = e.target.value
        const n = parseNum(raw)
        setText(raw.trim() === '' ? '' : formatNum(allowDecimal ? n : Math.round(n)))
        lastSync.current = n
        onChange(n)
      }}
    />
  )
}

/** Simple no-Radix toggle switch (safe for Android WebView). */
export function Toggle({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
  label?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors',
        checked ? 'bg-teal-700' : 'bg-stone-300',
        disabled && 'opacity-50',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 right-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform',
          checked && '-translate-x-5',
        )}
      />
    </button>
  )
}

/* ---------------- display bits ---------------- */

const chipTones: Record<string, string> = {
  teal: 'bg-teal-50 text-teal-800 border-teal-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  gray: 'bg-stone-100 text-stone-600 border-stone-200',
}

export function Chip({
  tone = 'gray',
  children,
  className,
}: {
  tone?: keyof typeof chipTones
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        chipTones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function StockChip({ product }: { product: Product }) {
  const { num } = useFmt()
  if (product.stock <= 0) return <Chip tone="red">ناموجود</Chip>
  if (isLowStock(product)) return <Chip tone="red">موجودی کم: {num(product.stock)}</Chip>
  return <Chip tone="teal">موجودی: {num(product.stock)}</Chip>
}

const statTones: Record<string, string> = {
  default: 'bg-stone-100 text-stone-600',
  teal: 'bg-teal-50 text-teal-700',
  red: 'bg-red-50 text-red-600',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
}

export function StatCard({
  icon: Icon,
  label,
  value,
  tone = 'default',
}: {
  icon: typeof Package
  label: string
  value: string
  tone?: keyof typeof statTones
}) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-3 sm:p-4 flex items-start gap-3">
      <div className={cn('rounded-lg p-2 shrink-0', statTones[tone])}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-stone-500">{label}</p>
        <p className="font-bold text-sm mt-1 break-words">{value}</p>
      </div>
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof Package
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 gap-3">
      <div className="rounded-2xl bg-teal-50 p-4 text-teal-700">
        <Icon className="w-8 h-8" />
      </div>
      <h3 className="font-bold">{title}</h3>
      {description && <p className="text-sm text-stone-500 max-w-xs leading-6">{description}</p>}
      {children && <div className="mt-2 flex flex-col sm:flex-row gap-2">{children}</div>}
    </div>
  )
}

export function Section({
  title,
  action,
  children,
  className,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={className}>
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="font-bold text-[15px]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function PageHeader({
  title,
  backHref,
  action,
}: {
  title: string
  backHref?: string
  action?: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-2 mb-4">
      <div className="flex items-center gap-1.5 min-w-0">
        {backHref && (
          <a
            href={backHref}
            aria-label="بازگشت"
            className="p-1.5 -m-1 rounded-full text-stone-600 hover:bg-stone-100 shrink-0"
          >
            <ChevronRight className="w-6 h-6" />
          </a>
        )}
        <h1 className="font-bold text-lg truncate">{title}</h1>
      </div>
      {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
    </div>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  return (
    <div className="relative">
      <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 pointer-events-none" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || 'جستجو...'}
        className="pr-9 bg-white"
      />
      {value && (
        <button
          onClick={() => onChange('')}
          aria-label="پاک کردن جستجو"
          className="absolute left-2 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-600"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}

/** Native <select> styled like shadcn Input — WebView-safe. */
export function NativeSelect({
  value,
  onChange,
  children,
  className,
  ariaLabel,
}: {
  value: string
  onChange: (v: string) => void
  children: ReactNode
  className?: string
  ariaLabel?: string
}) {
  return (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        'h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600 disabled:opacity-50',
        className,
      )}
    >
      {children}
    </select>
  )
}

/* ---------------- product picker (custom modal, no Radix) ---------------- */

export function ProductPickerModal({
  open,
  onClose,
  onPick,
  title = 'انتخاب کالا',
}: {
  open: boolean
  onClose: () => void
  onPick: (p: Product) => void
  title?: string
}) {
  const products = useOniisho((s) => s.products)
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    const filtered = term
      ? products.filter(
          (p) =>
            p.name.toLowerCase().includes(term) ||
            p.code.toLowerCase().includes(term) ||
            p.barcode.toLowerCase().includes(term),
        )
      : products
    return filtered.slice(0, 40)
  }, [products, q])

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <SearchInput value={q} onChange={setQ} placeholder="جستجو بر اساس نام، کد یا بارکد..." />
      <div className="mt-3 max-h-80 overflow-y-auto scroll-thin space-y-1.5">
        {list.length === 0 && <p className="text-sm text-stone-500 text-center py-6">کالایی یافت نشد</p>}
        {list.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              onPick(p)
              setQ('')
            }}
            className="w-full flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-2.5 text-right hover:border-teal-500 transition-colors"
          >
            <Thumb product={p} />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-medium truncate">{p.name}</span>
              <span className="block text-xs text-stone-500">
                کد {p.code} · {p.category}
              </span>
            </span>
            <StockChip product={p} />
          </button>
        ))}
      </div>
    </Modal>
  )
}

export function Thumb({ product, size = 'md' }: { product: Product; size?: 'sm' | 'md' | 'lg' }) {
  const cls = size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-full aspect-square' : 'w-11 h-11'
  if (product.photo) {
    return (
      <img
        src={product.photo}
        alt={product.name}
        className={cn(cls, size === 'lg' && 'max-w-sm mx-auto', 'rounded-lg object-cover bg-stone-100 shrink-0')}
      />
    )
  }
  return (
    <div
      className={cn(
        cls,
        size === 'lg' && 'max-w-sm mx-auto aspect-square w-full',
        'rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0',
      )}
    >
      <Package className={size === 'lg' ? 'w-14 h-14' : 'w-5 h-5'} />
    </div>
  )
}

/* ---------------- misc ---------------- */

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      return ok
    } catch {
      return false
    }
  }
}

export function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 border-b border-stone-100 last:border-0">
      <span className="text-sm text-stone-500 shrink-0">{label}</span>
      <span className="text-sm font-medium text-left break-words">{value}</span>
    </div>
  )
}
