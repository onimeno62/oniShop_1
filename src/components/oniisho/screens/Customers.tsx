'use client'

import { useMemo, useState } from 'react'
import { Banknote, FileText, Pencil, Phone, Plus, Trash2, UserRound, UserRoundPlus } from 'lucide-react'
import {
  Chip,
  EmptyState,
  Field,
  Modal,
  MoneyInput,
  NativeSelect,
  PageHeader,
  Row,
  SearchInput,
  Section,
  useFmt,
} from '../ui'
import { toast } from '../toast'
import { invoiceStatus, useOniisho, type Customer, type PayMethod } from '@/store/oniisho'
import { cn } from '@/lib/utils'

/* ================================================================ */
/* Form modal (new / edit)                                           */
/* ================================================================ */

function CustomerForm({
  editing,
  onClose,
}: {
  editing?: Customer
  onClose: () => void
}) {
  const addCustomer = useOniisho((s) => s.addCustomer)
  const updateCustomer = useOniisho((s) => s.updateCustomer)
  const [name, setName] = useState(editing?.name ?? '')
  const [phone, setPhone] = useState(editing?.phone ?? '')
  const [address, setAddress] = useState(editing?.address ?? '')
  const [note, setNote] = useState(editing?.note ?? '')

  const save = () => {
    if (!name.trim()) {
      toast.error('نام مشتری را وارد کنید')
      return
    }
    const payload = { name: name.trim(), phone: phone.trim(), address: address.trim(), note: note.trim() }
    if (editing) {
      updateCustomer(editing.id, payload)
      toast.success('مشتری بروزرسانی شد')
    } else {
      addCustomer(payload)
      toast.success('مشتری ثبت شد')
    }
    onClose()
  }

  return (
    <Modal open onClose={onClose} title={editing ? 'ویرایش مشتری' : 'مشتری جدید'}>
      <div className="space-y-3">
        <Field label="نام" required>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثلاً: علی رضایی"
            className="h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
          />
        </Field>
        <Field label="شماره تماس" hint="اختیاری">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            dir="ltr"
            inputMode="tel"
            placeholder="0912..."
            className="h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600 text-left"
          />
        </Field>
        <Field label="آدرس" hint="اختیاری">
          <textarea
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            rows={2}
            className="w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
          />
        </Field>
        <Field label="یادداشت" hint="اختیاری">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
          />
        </Field>
        <button onClick={save} className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-bold text-white active:bg-teal-800">
          ذخیره
        </button>
      </div>
    </Modal>
  )
}

/* ================================================================ */
/* Detail                                                            */
/* ================================================================ */

function CustomerDetail({ id }: { id: string }) {
  const { money, num, dateShort } = useFmt()
  const customer = useOniisho((s) => s.customers.find((c) => c.id === id))
  const invoices = useOniisho((s) => s.invoices)
  const addPayment = useOniisho((s) => s.addPayment)
  const deleteCustomer = useOniisho((s) => s.deleteCustomer)

  const [editOpen, setEditOpen] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [payAmount, setPayAmount] = useState(0)
  const [payMethod, setPayMethod] = useState<PayMethod>('cash')
  const [deleteOpen, setDeleteOpen] = useState(false)

  if (!customer) {
    return (
      <EmptyState icon={UserRound} title="مشتری یافت نشد" description="ممکن است حذف شده باشد.">
        <a href="#/customers" className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white">
          بازگشت به مشتری‌ها
        </a>
      </EmptyState>
    )
  }

  const customerInvoices = invoices
    .filter((inv) => inv.customerId === customer.id && inv.items.length > 0)
    .slice()
    .reverse()

  const doPay = () => {
    if (payAmount <= 0) {
      toast.error('مبلغ را وارد کنید')
      return
    }
    addPayment(customer.id, payAmount, payMethod)
    toast.success('پرداخت ثبت شد')
    setPayOpen(false)
    setPayAmount(0)
  }

  const doDelete = () => {
    deleteCustomer(customer.id)
    toast.success('مشتری حذف شد')
    window.location.hash = '#/customers'
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={customer.name}
        backHref="#/customers"
        action={
          <button
            onClick={() => setEditOpen(true)}
            aria-label="ویرایش"
            className="flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700"
          >
            <Pencil className="w-3.5 h-3.5" />
            ویرایش
          </button>
        }
      />

      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <Row label="شماره تماس" value={customer.phone ? <span dir="ltr">{customer.phone}</span> : '—'} />
        <Row label="آدرس" value={customer.address || '—'} />
        <Row label="یادداشت" value={customer.note || '—'} />
        <Row
          label="موجودی حساب"
          value={
            customer.balance > 0 ? (
              <span className="text-red-600 font-bold">{money(customer.balance)} بدهکار</span>
            ) : customer.balance < 0 ? (
              <span className="text-emerald-700 font-bold">{money(-customer.balance)} طلبکار</span>
            ) : (
              'تسویه'
            )
          }
        />
      </div>

      {customer.balance > 0 && (
        <button
          onClick={() => {
            setPayAmount(customer.balance)
            setPayOpen(true)
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 py-3 text-sm font-bold text-white active:bg-teal-800"
        >
          <Banknote className="w-4 h-4" />
          ثبت پرداخت از مشتری ({money(customer.balance)})
        </button>
      )}

      <Section title={`فاکتورها (${num(customerInvoices.length)})`}>
        {customerInvoices.length === 0 ? (
          <p className="text-sm text-stone-500 py-3">فاکتوری برای این مشتری ثبت نشده است.</p>
        ) : (
          <div className="rounded-xl border border-stone-200 bg-white divide-y divide-stone-100">
            {customerInvoices.map((inv) => (
              <a key={inv.id} href={`#/invoices/${inv.id}`} className="flex items-center gap-2 px-3.5 py-2.5 text-sm">
                <FileText className="w-4 h-4 text-stone-400 shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block font-medium">{inv.number}</span>
                  <span className="block text-[11px] text-stone-400">{dateShort(inv.dateISO)}</span>
                </span>
                <span className="text-left">
                  <span className="block font-medium">{money(inv.total)}</span>
                  <Chip tone={invoiceStatus(inv) === 'paid' ? 'green' : invoiceStatus(inv) === 'partial' ? 'amber' : 'red'}>
                    {invoiceStatus(inv) === 'paid' ? 'تسویه' : invoiceStatus(inv) === 'partial' ? 'جزئی' : 'پرداخت‌نشده'}
                  </Chip>
                </span>
              </a>
            ))}
          </div>
        )}
      </Section>

      <button
        onClick={() => setDeleteOpen(true)}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white py-2.5 text-sm font-medium text-red-600 active:bg-red-50"
      >
        <Trash2 className="w-4 h-4" />
        حذف مشتری
      </button>

      {editOpen && <CustomerForm editing={customer} onClose={() => setEditOpen(false)} />}

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="ثبت پرداخت از مشتری">
        <div className="space-y-3">
          <Field label="مبلغ (تومان)" required>
            <MoneyInput value={payAmount} onChange={setPayAmount} />
          </Field>
          <Field label="روش پرداخت">
            <NativeSelect value={payMethod} onChange={(v) => setPayMethod(v as PayMethod)} ariaLabel="روش پرداخت">
              <option value="cash">نقدی</option>
              <option value="card">کارت‌خوان</option>
            </NativeSelect>
          </Field>
          <button onClick={doPay} className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-bold text-white active:bg-teal-800">
            ثبت پرداخت
          </button>
        </div>
      </Modal>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="حذف مشتری">
        <p className="text-sm leading-6">
          «{customer.name}» حذف می‌شود؛ فاکتورهای او باقی می‌مانند. مطمئنید؟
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
    </div>
  )
}

/* ================================================================ */
/* List                                                              */
/* ================================================================ */

export default function CustomersScreen({ seg }: { seg: string[] }) {
  const { money, num } = useFmt()
  const customers = useOniisho((s) => s.customers)
  const invoices = useOniisho((s) => s.invoices)
  const [q, setQ] = useState('')
  const [newOpen, setNewOpen] = useState(false)

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return customers
    return customers.filter(
      (c) => c.name.toLowerCase().includes(term) || c.phone.includes(term),
    )
  }, [customers, q])

  const invoiceCount = (cid: string) =>
    invoices.filter((inv) => inv.customerId === cid && inv.items.length > 0).length

  if (seg[1]) return <CustomerDetail id={seg[1]} />

  return (
    <div className="space-y-3">
      <PageHeader
        title="مشتری‌ها"
        action={
          <button
            onClick={() => setNewOpen(true)}
            className="flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-sm font-medium text-white active:bg-teal-800"
          >
            <UserRoundPlus className="w-4 h-4" />
            مشتری جدید
          </button>
        }
      />
      <SearchInput value={q} onChange={setQ} placeholder="جستجو بر اساس نام یا شماره تماس..." />

      {list.length === 0 ? (
        <EmptyState
          icon={UserRound}
          title={q ? 'مشتری‌ای یافت نشد' : 'هنوز مشتری‌ای ندارید'}
          description={
            q ? 'عبارت دیگری را جستجو کنید.' : 'مشتری‌ها را ثبت کنید تا بدهی و سابقهٔ خریدشان مدیریت شود.'
          }
        >
          {!q && (
            <button onClick={() => setNewOpen(true)} className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white">
              افزودن اولین مشتری
            </button>
          )}
        </EmptyState>
      ) : (
        <div className="space-y-2">
          {list.map((c) => (
            <a
              key={c.id}
              href={`#/customers/${c.id}`}
              className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-3 active:border-teal-500"
            >
              <div className="rounded-lg bg-teal-50 text-teal-700 p-2 shrink-0">
                <UserRound className="w-5 h-5" />
              </div>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium truncate">{c.name}</span>
                <span className="block text-xs text-stone-500 mt-0.5">
                  {c.phone ? (
                    <span className="inline-flex items-center gap-1" dir="ltr">
                      <Phone className="w-3 h-3" />
                      {c.phone}
                    </span>
                  ) : (
                    'بدون شماره'
                  )}
                  {' · '}
                  {num(invoiceCount(c.id))} فاکتور
                </span>
              </span>
              {c.balance > 0 && <Chip tone="red">بدهی: {money(c.balance)}</Chip>}
            </a>
          ))}
        </div>
      )}

      {newOpen && <CustomerForm onClose={() => setNewOpen(false)} />}
    </div>
  )
}
