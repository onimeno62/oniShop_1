'use client'

import { useMemo, useState } from 'react'
import {
  Banknote,
  FileText,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import {
  Chip,
  EmptyState,
  Field,
  Modal,
  MoneyInput,
  NativeSelect,
  PageHeader,
  ProductPickerModal,
  Row,
  SearchInput,
  Section,
  useFmt,
} from '../ui'
import { InvoiceSheet, PrintOverlay } from '../print'
import { toast } from '../toast'
import {
  TAX_RATE,
  invoiceStatus,
  useOniisho,
  type Invoice,
  type InvoiceItem,
  type PayMethod,
} from '@/store/oniisho'
import { cn } from '@/lib/utils'

const statusLabel: Record<ReturnType<typeof invoiceStatus>, string> = {
  paid: 'تسویه‌شده',
  partial: 'پرداخت جزئی',
  unpaid: 'پرداخت‌نشده',
}

function StatusChip({ inv }: { inv: Invoice }) {
  const st = invoiceStatus(inv)
  return <Chip tone={st === 'paid' ? 'green' : st === 'partial' ? 'amber' : 'red'}>{statusLabel[st]}</Chip>
}

/* ================================================================ */
/* List                                                              */
/* ================================================================ */

function InvoiceList() {
  const { money, num, dateShort } = useFmt()
  const invoices = useOniisho((s) => s.invoices)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'sale' | 'unpaid'>('all')

  const list = useMemo(() => {
    let arr = invoices.slice().reverse()
    if (filter === 'sale') arr = arr.filter((i) => i.type === 'sale')
    if (filter === 'unpaid') arr = arr.filter((i) => i.type === 'sale' && invoiceStatus(i) !== 'paid')
    const term = q.trim().toLowerCase()
    if (term) {
      arr = arr.filter(
        (i) =>
          i.number.toLowerCase().includes(term) ||
          i.customerName.toLowerCase().includes(term),
      )
    }
    return arr.slice(0, 80)
  }, [invoices, q, filter])

  return (
    <div className="space-y-3">
      <PageHeader
        title="فاکتورها"
        action={
          <a
            href="#/invoices/new"
            className="flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-sm font-medium text-white active:bg-teal-800"
          >
            <Plus className="w-4 h-4" />
            فاکتور جدید
          </a>
        }
      />
      <SearchInput value={q} onChange={setQ} placeholder="جستجو بر اساس شماره یا نام مشتری..." />

      <div className="flex gap-1.5">
        {(
          [
            ['all', 'همه'],
            ['sale', 'فروش'],
            ['unpaid', 'پرداخت‌نشده'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              filter === key ? 'border-teal-700 bg-teal-700 text-white' : 'border-stone-300 bg-white text-stone-600',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={q ? 'فاکتوری یافت نشد' : 'هنوز فاکتوری ندارید'}
          description={
            q
              ? 'عبارت دیگری را جستجو کنید.'
              : 'فاکتور فروش با تخفیف و مالیات ثبت کنید؛ موجودی انبار خودکار کم می‌شود.'
          }
        >
          {!q && (
            <a href="#/invoices/new" className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white">
              ثبت اولین فاکتور
            </a>
          )}
        </EmptyState>
      ) : (
        <div className="rounded-xl border border-stone-200 bg-white divide-y divide-stone-100">
          {list.map((inv) => (
            <a key={inv.id} href={`#/invoices/${inv.id}`} className="flex items-center gap-2.5 px-3.5 py-3">
              <div
                className={cn(
                  'rounded-lg p-2 shrink-0',
                  inv.type === 'sale' ? 'bg-teal-50 text-teal-700' : inv.type === 'purchase' ? 'bg-amber-50 text-amber-700' : 'bg-stone-100 text-stone-500',
                )}
              >
                <FileText className="w-4 h-4" />
              </div>
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-1.5">
                  <span className="text-sm font-bold">{inv.number}</span>
                  {inv.type === 'purchase' && <Chip tone="amber">خرید</Chip>}
                  {inv.type === 'return' && <Chip tone="gray">مرجوعی</Chip>}
                </span>
                <span className="block text-xs text-stone-500 mt-0.5 truncate">
                  {inv.customerName} · {dateShort(inv.dateISO)}
                </span>
              </span>
              <span className="text-left shrink-0">
                <span className="block text-sm font-bold">{money(inv.total)}</span>
                {inv.type === 'sale' && <StatusChip inv={inv} />}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  )
}

/* ================================================================ */
/* Editor (new)                                                      */
/* ================================================================ */

function InvoiceEditor() {
  const { money, num } = useFmt()
  const products = useOniisho((s) => s.products)
  const customers = useOniisho((s) => s.customers)
  const saveSaleInvoice = useOniisho((s) => s.saveSaleInvoice)

  const [customerId, setCustomerId] = useState('')
  /* quick-sale prefill from product info screen (read once, on first render) */
  const [items, setItems] = useState<InvoiceItem[]>(() => {
    try {
      const pid = sessionStorage.getItem('oniisho-quick-product')
      if (!pid) return []
      sessionStorage.removeItem('oniisho-quick-product')
      const p = useOniisho.getState().products.find((x) => x.id === pid)
      if (!p) return []
      return [
        { productId: p.id, name: p.name, qty: 1, unitPrice: p.salePrice, purchasePrice: p.purchasePrice, total: p.salePrice },
      ]
    } catch {
      return []
    }
  })
  const [discount, setDiscount] = useState(0)
  const [paid, setPaid] = useState(0)
  const [payMethod, setPayMethod] = useState<PayMethod>('cash')
  const [note, setNote] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  const subtotal = items.reduce((s, it) => s + it.qty * it.unitPrice, 0)
  const discountCapped = Math.min(Math.max(0, discount), subtotal)
  const tax = Math.round((subtotal - discountCapped) * TAX_RATE)
  const grand = subtotal - discountCapped + tax

  const addItem = (p: { id: string; name: string; salePrice: number; purchasePrice: number }) => {
    setItems((prev) => {
      const existing = prev.find((it) => it.productId === p.id)
      if (existing) {
        return prev.map((it) =>
          it.productId === p.id ? { ...it, qty: it.qty + 1, total: (it.qty + 1) * it.unitPrice } : it,
        )
      }
      return [
        ...prev,
        { productId: p.id, name: p.name, qty: 1, unitPrice: p.salePrice, purchasePrice: p.purchasePrice, total: p.salePrice },
      ]
    })
  }

  const setQty = (pid: string, qty: number) => {
    setItems((prev) =>
      qty <= 0
        ? prev.filter((it) => it.productId !== pid)
        : prev.map((it) => (it.productId === pid ? { ...it, qty, total: qty * it.unitPrice } : it)),
    )
  }

  const setPrice = (pid: string, price: number) => {
    setItems((prev) =>
      prev.map((it) => (it.productId === pid ? { ...it, unitPrice: price, total: it.qty * price } : it)),
    )
  }

  const save = () => {
    if (items.length === 0) {
      toast.error('حداقل یک کالا اضافه کنید')
      return
    }
    setSaving(true)
    const customer = customers.find((c) => c.id === customerId)
    const res = saveSaleInvoice({
      customerId: customer?.id,
      customerName: customer?.name ?? 'مشتری متفرقه',
      items: items.map((it) => ({ productId: it.productId, name: it.name, qty: it.qty, unitPrice: it.unitPrice })),
      discount: discountCapped,
      payMethod,
      paid: paid || grand,
      note,
    })
    setSaving(false)
    if (res.ok) {
      toast.success('فاکتور ثبت شد')
      window.location.hash = `#/invoices/${res.id}`
    } else {
      toast.error(res.error)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="فاکتور فروش جدید" backHref="#/invoices" />

      <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
        <Field label="مشتری">
          <NativeSelect
            value={customerId}
            onChange={setCustomerId}
            ariaLabel="انتخاب مشتری"
          >
            <option value="">مشتری متفرقه</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <Section
        title="اقلام فاکتور"
        action={
          <button
            onClick={() => setPickerOpen(true)}
            className="flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white active:bg-teal-800"
          >
            <Plus className="w-3.5 h-3.5" />
            افزودن کالا
          </button>
        }
      >
        {items.length === 0 ? (
          <p className="text-sm text-stone-500 rounded-xl border border-dashed border-stone-300 py-5 text-center">
            هنوز کالایی اضافه نشده است
          </p>
        ) : (
          <div className="space-y-2">
            {items.map((it) => {
              const stock = products.find((p) => p.id === it.productId)?.stock ?? 0
              return (
                <div key={it.productId} className="rounded-xl border border-stone-200 bg-white p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="flex-1 text-sm font-medium truncate">{it.name}</span>
                    <button
                      onClick={() => setQty(it.productId, 0)}
                      aria-label={`حذف ${it.name}`}
                      className="p-1 rounded-full text-stone-400 hover:bg-stone-100"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center rounded-lg border border-stone-200 overflow-hidden shrink-0">
                      <button
                        onClick={() => setQty(it.productId, it.qty + 1)}
                        disabled={it.qty >= stock}
                        aria-label="افزودن تعداد"
                        className="p-2 text-teal-700 active:bg-teal-50 disabled:opacity-40"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <span className="w-10 text-center text-sm font-bold">{num(it.qty)}</span>
                      <button
                        onClick={() => setQty(it.productId, it.qty - 1)}
                        aria-label="کاهش تعداد"
                        className="p-2 text-stone-500 active:bg-stone-50"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex-1 min-w-0">
                      <MoneyInput value={it.unitPrice} onChange={(n) => setPrice(it.productId, n)} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={stock < it.qty ? 'text-red-600' : 'text-stone-400'}>
                      موجودی: {num(stock)}
                    </span>
                    <span className="font-bold">{money(it.qty * it.unitPrice)}</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Section>

      <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
        <Field label="تخفیف (تومان)">
          <MoneyInput value={discount} onChange={setDiscount} />
        </Field>
        <div className="text-sm space-y-1.5 border-t border-stone-100 pt-3">
          <div className="flex justify-between text-stone-600">
            <span>جمع اقلام</span>
            <span>{money(subtotal)}</span>
          </div>
          {discountCapped > 0 && (
            <div className="flex justify-between text-stone-600">
              <span>تخفیف</span>
              <span>−{money(discountCapped)}</span>
            </div>
          )}
          <div className="flex justify-between text-stone-600">
            <span>مالیات بر ارزش افزوده (۹٪)</span>
            <span>{money(tax)}</span>
          </div>
          <div className="flex justify-between font-bold text-base pt-1">
            <span>مبلغ نهایی</span>
            <span className="text-teal-800">{money(grand)}</span>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
        <Field label="مبلغ پرداخت‌شده (تومان)" hint="خالی = تسویه کامل">
          <MoneyInput value={paid} onChange={setPaid} placeholder={num(grand)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="روش پرداخت">
            <NativeSelect value={payMethod} onChange={(v) => setPayMethod(v as PayMethod)} ariaLabel="روش پرداخت">
              <option value="cash">نقدی</option>
              <option value="card">کارت‌خوان</option>
              <option value="credit">نسیه</option>
            </NativeSelect>
          </Field>
          <Field label="یادداشت" hint="اختیاری">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
            />
          </Field>
        </div>
        {grand > (paid || grand) && customerId && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2">
            ماندهٔ {money(grand - (paid || grand))} به بدهی مشتری اضافه می‌شود.
          </p>
        )}
      </div>

      <button
        onClick={save}
        disabled={saving}
        className="w-full rounded-lg bg-teal-700 py-3 text-sm font-bold text-white active:bg-teal-800 disabled:opacity-60"
      >
        ثبت فاکتور
      </button>

      <ProductPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(p) => addItem(p)}
      />
    </div>
  )
}

/* ================================================================ */
/* Detail                                                            */
/* ================================================================ */

function InvoiceDetail({ id }: { id: string }) {
  const { money, num, dateTime } = useFmt()
  const invoice = useOniisho((s) => s.invoices.find((i) => i.id === id))
  const settings = useOniisho((s) => s.settings)
  const payInvoice = useOniisho((s) => s.payInvoice)
  const deleteInvoice = useOniisho((s) => s.deleteInvoice)
  const createReturnFromInvoice = useOniisho((s) => s.createReturnFromInvoice)

  const [payOpen, setPayOpen] = useState(false)
  const [payAmount, setPayAmount] = useState(0)
  const [printOpen, setPrintOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  if (!invoice) {
    return (
      <EmptyState icon={FileText} title="فاکتور یافت نشد" description="ممکن است حذف شده باشد.">
        <a href="#/invoices" className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white">
          بازگشت به فاکتورها
        </a>
      </EmptyState>
    )
  }

  const remaining = Math.max(0, invoice.total - invoice.paid)
  const st = invoiceStatus(invoice)

  const doPay = () => {
    const res = payInvoice(invoice.id, payAmount)
    if (res.ok) {
      toast.success('پرداخت ثبت شد')
      setPayOpen(false)
      setPayAmount(0)
    } else {
      toast.error(res.error)
    }
  }

  const doReturn = () => {
    const res = createReturnFromInvoice(invoice.id)
    if (res.ok) toast.success('مرجوعی ثبت شد')
    else toast.error(res.error)
  }

  const doDelete = () => {
    deleteInvoice(invoice.id)
    toast.success('فاکتور حذف شد')
    window.location.hash = '#/invoices'
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={`فاکتور ${invoice.number}`}
        backHref="#/invoices"
        action={
          invoice.type === 'sale' && invoice.items.length > 0 ? (
            <button
              onClick={() => setPrintOpen(true)}
              className="flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700"
            >
              <Printer className="w-4 h-4" />
              چاپ
            </button>
          ) : undefined
        }
      />

      <div className="flex items-center gap-2 flex-wrap">
        {invoice.type === 'sale' && <StatusChip inv={invoice} />}
        <Chip tone="gray">{dateTime(invoice.dateISO)}</Chip>
        {invoice.payMethod === 'cash' && <Chip tone="teal">نقدی</Chip>}
        {invoice.payMethod === 'card' && <Chip tone="teal">کارت‌خوان</Chip>}
        {invoice.payMethod === 'credit' && <Chip tone="amber">نسیه</Chip>}
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <Row label="مشتری" value={invoice.customerName} />
        {invoice.note && <Row label="یادداشت" value={invoice.note} />}
      </div>

      <Section title="اقلام">
        <div className="rounded-xl border border-stone-200 bg-white divide-y divide-stone-100">
          {invoice.items.length === 0 && (
            <p className="px-3.5 py-3 text-sm text-stone-500">قلمی ثبت نشده (فقط پرداخت).</p>
          )}
          {invoice.items.map((it) => (
            <div key={it.productId} className="flex items-center gap-2 px-3.5 py-2.5 text-sm">
              <span className="flex-1 min-w-0 truncate">{it.name}</span>
              <span className="text-stone-500 text-xs shrink-0">
                {num(it.qty)} × {money(it.unitPrice)}
              </span>
              <span className="font-bold shrink-0">{money(it.total)}</span>
            </div>
          ))}
        </div>
      </Section>

      <div className="rounded-xl border border-stone-200 bg-white p-4 text-sm space-y-1.5">
        <div className="flex justify-between text-stone-600">
          <span>جمع اقلام</span>
          <span>{money(invoice.items.reduce((s, it) => s + it.total, 0))}</span>
        </div>
        {invoice.discount > 0 && (
          <div className="flex justify-between text-stone-600">
            <span>تخفیف</span>
            <span>−{money(invoice.discount)}</span>
          </div>
        )}
        {invoice.tax > 0 && (
          <div className="flex justify-between text-stone-600">
            <span>مالیات (۹٪)</span>
            <span>{money(invoice.tax)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold pt-1">
          <span>مبلغ نهایی</span>
          <span className="text-teal-800">{money(invoice.total)}</span>
        </div>
        <div className="flex justify-between text-stone-600">
          <span>پرداخت‌شده</span>
          <span>{money(invoice.paid)}</span>
        </div>
        {remaining > 0 && (
          <div className="flex justify-between font-bold text-red-600">
            <span>مانده</span>
            <span>{money(remaining)}</span>
          </div>
        )}
      </div>

      {invoice.type === 'sale' && remaining > 0 && (
        <button
          onClick={() => {
            setPayAmount(remaining)
            setPayOpen(true)
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 py-3 text-sm font-bold text-white active:bg-teal-800"
        >
          <Banknote className="w-4 h-4" />
          ثبت پرداخت ({money(remaining)} مانده)
        </button>
      )}

      {invoice.type === 'sale' && invoice.items.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={doReturn}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white py-2.5 text-sm font-medium text-stone-700 active:bg-stone-50"
          >
            <RotateCcw className="w-4 h-4" />
            ثبت مرجوعی
          </button>
          <button
            onClick={() => setDeleteOpen(true)}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white py-2.5 text-sm font-medium text-red-600 active:bg-red-50"
          >
            <Trash2 className="w-4 h-4" />
            حذف فاکتور
          </button>
        </div>
      )}

      {/* payment modal */}
      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="ثبت پرداخت">
        <div className="space-y-3">
          <Field label="مبلغ پرداخت (تومان)" required>
            <MoneyInput value={payAmount} onChange={setPayAmount} />
          </Field>
          <p className="text-xs text-stone-500">ماندهٔ فعلی: {money(remaining)}</p>
          <button onClick={doPay} className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-bold text-white active:bg-teal-800">
            ثبت پرداخت
          </button>
        </div>
      </Modal>

      {/* delete confirm */}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="حذف فاکتور">
        <p className="text-sm leading-6">
          با حذف فاکتور، موجودی کالاها برمی‌گردد و بدهی مشتری اصلاح می‌شود. مطمئنید؟
        </p>
        <div className="mt-4 flex gap-2">
          <button onClick={doDelete} className="flex-1 rounded-lg bg-red-600 py-2.5 text-sm font-bold text-white active:bg-red-700">
            حذف کن
          </button>
          <button onClick={() => setDeleteOpen(false)} className="flex-1 rounded-lg border border-stone-300 bg-white py-2.5 text-sm font-medium text-stone-600">
            انصراف
          </button>
        </div>
      </Modal>

      {/* A5 print */}
      <PrintOverlay open={printOpen} onClose={() => setPrintOpen(false)} title={`چاپ فاکتور ${invoice.number}`}>
        <InvoiceSheet>
          {/* header */}
          <div className="text-center border-b-2 border-stone-800 pb-3 mb-3">
            <h2 className="font-bold text-lg">{settings.shopName}</h2>
            <p className="text-[11px] text-stone-600 mt-0.5">
              {[settings.phone, settings.address].filter(Boolean).join(' — ')}
            </p>
            <p className="text-xs font-bold mt-1.5">فاکتور فروش — {invoice.number}</p>
          </div>
          {/* meta */}
          <div className="flex justify-between text-xs mb-3">
            <span>مشتری: {invoice.customerName}</span>
            <span>تاریخ: {dateTime(invoice.dateISO)}</span>
          </div>
          {/* items */}
          <table className="w-full text-xs border-collapse mb-3">
            <thead>
              <tr className="border-y border-stone-300 text-stone-600">
                <th className="py-1.5 px-1 text-right font-medium">#</th>
                <th className="py-1.5 px-1 text-right font-medium">شرح کالا</th>
                <th className="py-1.5 px-1 text-center font-medium">تعداد</th>
                <th className="py-1.5 px-1 text-left font-medium">قیمت واحد</th>
                <th className="py-1.5 px-1 text-left font-medium">مبلغ کل</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((it, i) => (
                <tr key={it.productId} className="border-b border-stone-200">
                  <td className="py-1.5 px-1">{num(i + 1)}</td>
                  <td className="py-1.5 px-1">{it.name}</td>
                  <td className="py-1.5 px-1 text-center">{num(it.qty)}</td>
                  <td className="py-1.5 px-1 text-left">{num(it.unitPrice)}</td>
                  <td className="py-1.5 px-1 text-left font-bold">{num(it.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {/* totals */}
          <div className="text-xs space-y-1 mb-4 ms-auto" style={{ width: '58%' }}>
            <div className="flex justify-between">
              <span className="text-stone-600">جمع اقلام</span>
              <span>{num(invoice.items.reduce((s, it) => s + it.total, 0))}</span>
            </div>
            {invoice.discount > 0 && (
              <div className="flex justify-between">
                <span className="text-stone-600">تخفیف</span>
                <span>−{num(invoice.discount)}</span>
              </div>
            )}
            {invoice.tax > 0 && (
              <div className="flex justify-between">
                <span className="text-stone-600">مالیات بر ارزش افزوده (۹٪)</span>
                <span>{num(invoice.tax)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold border-t border-stone-300 pt-1 text-sm">
              <span>مبلغ قابل پرداخت</span>
              <span>{num(invoice.total)} تومان</span>
            </div>
          </div>
          {/* footer */}
          <div className="border-t border-stone-300 pt-3 mt-4">
            <p className="text-[11px] text-center text-stone-600">{settings.invoiceFooter}</p>
            <div className="flex justify-between mt-6 text-[10px] text-stone-400">
              <div className="w-24 border border-dashed border-stone-300 rounded-lg h-16 flex items-end justify-center pb-1">
                مهر و امضای فروشگاه
              </div>
              <div className="w-24 border border-dashed border-stone-300 rounded-lg h-16 flex items-end justify-center pb-1">
                امضای مشتری
              </div>
            </div>
          </div>
        </InvoiceSheet>
      </PrintOverlay>
    </div>
  )
}

/* ================================================================ */

export default function InvoicesScreen({ seg }: { seg: string[] }) {
  const [, second] = seg
  if (second === 'new') return <InvoiceEditor />
  if (second) return <InvoiceDetail id={second} />
  return <InvoiceList />
}
