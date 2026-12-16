'use client'

import { useMemo } from 'react'
import {
  AlertTriangle,
  Bot,
  CalendarDays,
  HandCoins,
  Percent,
  PiggyBank,
  ShoppingBag,
  TrendingUp,
  UserRound,
  UserRoundSearch,
} from 'lucide-react'
import { BarChart, type ChartDatum } from '../chart'
import { Chip, EmptyState, PageHeader, Section, StatCard, useFmt } from '../ui'
import {
  jalaliMonthRange,
  formatDate,
  lastDaysRange,
  todayJalali,
  todayRange,
} from '@/lib/format'
import {
  invoiceProfit,
  isLowStock,
  lastSaleForCustomer,
  soldQtySince,
  totalReceivables,
  useOniisho,
} from '@/store/oniisho'

const DAY = 86400000

export default function Dashboard() {
  const { money, num, date } = useFmt()
  const settings = useOniisho((s) => s.settings)
  const invoices = useOniisho((s) => s.invoices)
  const products = useOniisho((s) => s.products)
  const customers = useOniisho((s) => s.customers)

  /* ---------------- KPIs ---------------- */
  const kpis = useMemo(() => {
    const today = todayRange()
    const { jy, jm } = todayJalali()
    const month = jalaliMonthRange(jy, jm)
    const inRange = (iso: string, r: { start: Date; end: Date }) => {
      const t = new Date(iso).getTime()
      return t >= r.start.getTime() && t <= r.end.getTime()
    }

    let salesToday = 0
    let salesMonth = 0
    let profitMonth = 0
    for (const inv of invoices) {
      if (inRange(inv.dateISO, today)) {
        salesToday += inv.type === 'sale' ? inv.total : -inv.total
      }
      if (inRange(inv.dateISO, month)) {
        if (inv.type === 'sale') salesMonth += inv.total
        else if (inv.type === 'return') salesMonth -= inv.total
        profitMonth += invoiceProfit(inv)
      }
    }
    return { salesToday, salesMonth, profitMonth, receivables: totalReceivables(invoices) }
  }, [invoices])

  /* ---------------- 14-day trend ---------------- */
  const trend = useMemo<ChartDatum[]>(() => {
    const { start } = lastDaysRange(14)
    const buckets: { label: string; value: number; hint: string; t0: number; t1: number }[] = []
    for (let i = 0; i < 14; i++) {
      const d0 = new Date(start.getTime() + i * DAY)
      const t0 = d0.getTime()
      const t1 = t0 + DAY - 1
      buckets.push({
        label: num(d0.getDate()),
        hint: date(new Date(t0).toISOString()),
        value: 0,
        t0,
        t1,
      })
    }
    for (const inv of invoices) {
      if (inv.type !== 'sale') continue
      const t = new Date(inv.dateISO).getTime()
      const b = buckets.find((x) => t >= x.t0 && t <= x.t1)
      if (b) b.value += inv.total
    }
    return buckets.map(({ label, value, hint }) => ({ label, value, hint }))
  }, [invoices, num, date])

  /* ---------------- Smart Sales Assistant ---------------- */
  const assistant = useMemo(() => {
    const now = Date.now()
    const since14 = new Date(now - 14 * DAY).toISOString()
    const since30 = new Date(now - 30 * DAY).toISOString()

    /* best sellers (last 30 days, by qty) */
    const qtyByProduct = new Map<string, number>()
    for (const inv of invoices) {
      if (inv.type !== 'sale' || inv.dateISO < since30) continue
      for (const it of inv.items) qtyByProduct.set(it.productId, (qtyByProduct.get(it.productId) ?? 0) + it.qty)
    }
    const bestSellers = [...qtyByProduct.entries()]
      .map(([pid, qty]) => ({ product: products.find((p) => p.id === pid), qty }))
      .filter((x): x is { product: NonNullable<ReturnType<typeof products.find>>; qty: number } => Boolean(x.product))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 3)

    /* low stock + stock-out estimate + reorder suggestion */
    const stockAlerts = products
      .filter((p) => isLowStock(p) || p.stock <= 0)
      .map((p) => {
        const rate = soldQtySince(invoices, p.id, since14) / 14
        const daysLeft = rate > 0 ? Math.floor(p.stock / rate) : null
        const target = Math.max(p.minStock * 2, Math.ceil(rate * 21))
        const suggest = Math.max(target - p.stock, p.minStock > 0 ? p.minStock - p.stock + 1 : 1)
        return { product: p, rate, daysLeft, suggest }
      })
      .sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999))
      .slice(0, 3)

    /* inactive customers (no purchase in 30+ days, had at least one) */
    const inactiveCustomers = customers
      .map((c) => {
        const last = lastSaleForCustomer(invoices, c.id)
        if (!last) return null
        const days = Math.floor((now - new Date(last).getTime()) / DAY)
        return days >= 30 ? { customer: c, days } : null
      })
      .filter((x): x is { customer: NonNullable<ReturnType<typeof customers.find>>; days: number } => x !== null)
      .sort((a, b) => b.days - a.days)
      .slice(0, 2)

    /* low margin products (sold in last 30 days, margin < 15%) */
    const lowMargin = products
      .filter((p) => p.salePrice > 0 && qtyByProduct.has(p.id))
      .filter((p) => (p.salePrice - p.purchasePrice) / p.salePrice < 0.15)
      .map((p) => ({
        product: p,
        marginPct: Math.round(((p.salePrice - p.purchasePrice) / p.salePrice) * 100),
      }))
      .slice(0, 2)

    const hasAny =
      bestSellers.length > 0 || stockAlerts.length > 0 || inactiveCustomers.length > 0 || lowMargin.length > 0

    return { bestSellers, stockAlerts, inactiveCustomers, lowMargin, hasAny }
  }, [invoices, products, customers])

  const todayText = date(new Date().toISOString())

  return (
    <div className="space-y-5">
      <PageHeader
        title={settings.shopName}
        action={
          <span className="flex items-center gap-1.5 text-xs text-stone-500" aria-label="تاریخ امروز">
            <CalendarDays className="w-4 h-4" />
            {todayText}
          </span>
        }
      />

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <StatCard icon={ShoppingBag} label="فروش امروز" value={money(kpis.salesToday)} tone="teal" />
        <StatCard icon={TrendingUp} label="فروش این ماه" value={money(kpis.salesMonth)} tone="default" />
        <StatCard icon={PiggyBank} label="سود این ماه" value={money(kpis.profitMonth)} tone="green" />
        <StatCard icon={HandCoins} label="مطالبات" value={money(kpis.receivables)} tone={kpis.receivables > 0 ? 'amber' : 'default'} />
      </div>

      {/* Smart Sales Assistant — the v1.0.0 signature feature */}
      <section className="rounded-2xl border border-teal-200 bg-gradient-to-b from-teal-50/80 to-white p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="rounded-xl bg-teal-700 p-2 text-white">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-[15px]">دستیار فروش هوشمند</h2>
            <p className="text-[11px] text-stone-500">تحلیل خودکار بر اساس فروش و موجودی شما</p>
          </div>
        </div>

        {!assistant.hasAny ? (
          <p className="text-sm text-stone-500 leading-6 py-2">
            هنوز داده کافی برای تحلیل نیست. با ثبت فاکتور فروش، دستیار پرفروش‌ترین کالاها، هشدار اتمام موجودی و
            پیشنهاد سفارش مجدد را این‌جا نشان می‌دهد.
          </p>
        ) : (
          <div className="space-y-3.5">
            {/* best sellers */}
            {assistant.bestSellers.length > 0 && (
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-600 mb-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-teal-700" />
                  پرفروش‌ترین کالاها (۳۰ روز اخیر)
                </p>
                <div className="space-y-1.5">
                  {assistant.bestSellers.map(({ product, qty }, i) => (
                    <a
                      key={product.id}
                      href={`#/products/${product.id}`}
                      className="flex items-center gap-2 rounded-lg bg-white border border-stone-200 px-2.5 py-2 text-sm"
                    >
                      <span className="w-5 h-5 rounded-full bg-teal-700 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        {num(i + 1)}
                      </span>
                      <span className="flex-1 truncate">{product.name}</span>
                      <Chip tone="teal">{num(qty)} فروش</Chip>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* stock alerts */}
            {assistant.stockAlerts.length > 0 && (
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-600 mb-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  هشدار اتمام موجودی و پیشنهاد سفارش
                </p>
                <div className="space-y-1.5">
                  {assistant.stockAlerts.map(({ product, daysLeft, suggest }) => (
                    <a
                      key={product.id}
                      href={`#/products/${product.id}`}
                      className="block rounded-lg bg-white border border-amber-200 px-2.5 py-2 text-sm"
                    >
                      <span className="font-medium">{product.name}</span>
                      <span className="block text-xs text-stone-600 mt-0.5 leading-5">
                        {product.stock <= 0 ? (
                          <>موجودی تمام شده است · پیشنهاد سفارش: {num(suggest)} {product.unit}</>
                        ) : daysLeft != null ? (
                          <>
                            با این روند حدود {num(daysLeft)} روز دیگر تمام می‌شود · پیشنهاد سفارش: {num(suggest)}{' '}
                            {product.unit}
                          </>
                        ) : (
                          <>
                            موجودی کم است ({num(product.stock)} {product.unit}) · پیشنهاد سفارش: {num(suggest)}{' '}
                            {product.unit}
                          </>
                        )}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* inactive customers */}
            {assistant.inactiveCustomers.length > 0 && (
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-600 mb-1.5">
                  <UserRoundSearch className="w-3.5 h-3.5 text-stone-500" />
                  مشتری‌های غایب‌شده
                </p>
                <div className="space-y-1.5">
                  {assistant.inactiveCustomers.map(({ customer, days }) => (
                    <a
                      key={customer.id}
                      href={`#/customers/${customer.id}`}
                      className="flex items-center gap-2 rounded-lg bg-white border border-stone-200 px-2.5 py-2 text-sm"
                    >
                      <UserRound className="w-4 h-4 text-stone-400 shrink-0" />
                      <span className="flex-1 truncate">{customer.name}</span>
                      <Chip tone="gray">{num(days)} روز بدون خرید</Chip>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* low margin */}
            {assistant.lowMargin.length > 0 && (
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-600 mb-1.5">
                  <Percent className="w-3.5 h-3.5 text-red-500" />
                  حاشیه سود کم (کمتر از ۱۵٪)
                </p>
                <div className="space-y-1.5">
                  {assistant.lowMargin.map(({ product, marginPct }) => (
                    <a
                      key={product.id}
                      href={`#/products/${product.id}`}
                      className="flex items-center gap-2 rounded-lg bg-white border border-red-200 px-2.5 py-2 text-sm"
                    >
                      <span className="flex-1 truncate">{product.name}</span>
                      <Chip tone="red">حاشیه: {num(marginPct)}٪</Chip>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 14-day trend */}
      <Section title="روند فروش ۱۴ روز اخیر">
        {invoices.some((i) => i.type === 'sale') ? (
          <div className="rounded-xl border border-stone-200 bg-white p-3">
            <BarChart data={trend} labelEvery={2} />
          </div>
        ) : (
          <EmptyState
            icon={ShoppingBag}
            title="هنوز فروشی ثبت نشده"
            description="با ثبت اولین فاکتور فروش، نمودار روند فروش این‌جا نمایش داده می‌شود."
          />
        )}
      </Section>
    </div>
  )
}
