'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeftRight,
  Barcode,
  ClipboardList,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  QrCode,
  ShoppingCart,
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
  Row,
  SearchInput,
  Section,
  StockChip,
  Thumb,
  useFmt,
} from '../ui'
import { PrintOverlay, QrLabelSheet } from '../print'
import { toast } from '../toast'
import { compressImageFile } from '@/lib/photo'
import { makeQrDataUrl } from '@/lib/qr'
import { UNITS, invoiceStatus, isLowStock, useOniisho, type Product, type Unit } from '@/store/oniisho'
import { cn } from '@/lib/utils'

/* ================================================================ */
/* List                                                              */
/* ================================================================ */

function ProductList() {
  const { num } = useFmt()
  const products = useOniisho((s) => s.products)
  const [q, setQ] = useState('')

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        p.code.toLowerCase().includes(term) ||
        p.barcode.toLowerCase().includes(term) ||
        p.category.toLowerCase().includes(term),
    )
  }, [products, q])

  return (
    <div className="space-y-3">
      <PageHeader
        title="کالا و انبار"
        action={
          <a
            href="#/products/new"
            className="flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-sm font-medium text-white active:bg-teal-800"
          >
            <Plus className="w-4 h-4" />
            کالای جدید
          </a>
        }
      />
      <SearchInput value={q} onChange={setQ} placeholder="جستجو بر اساس نام، کد یا بارکد..." />

      {list.length === 0 ? (
        <EmptyState
          icon={Package}
          title={q ? 'کالایی یافت نشد' : 'هنوز کالایی ندارید'}
          description={
            q
              ? 'عبارت دیگری را جستجو کنید.'
              : 'کالاهای فروشگاه را با کد خودکار، قیمت خرید و فروش و هشدار موجودی ثبت کنید.'
          }
        >
          {!q && (
            <a
              href="#/products/new"
              className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white"
            >
              افزودن اولین کالا
            </a>
          )}
        </EmptyState>
      ) : (
        <div className="space-y-2">
          {list.map((p) => (
            <a
              key={p.id}
              href={`#/products/${p.id}`}
              className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-2.5 active:border-teal-500"
            >
              <Thumb product={p} />
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-1.5">
                  <span className="text-sm font-medium truncate">{p.name}</span>
                  {isLowStock(p) && <Chip tone="red">کمبود موجودی</Chip>}
                </span>
                <span className="block text-xs text-stone-500 mt-0.5">
                  کد {p.code} · {p.category}
                </span>
              </span>
              <StockChip product={p} />
            </a>
          ))}
        </div>
      )}
    </div>
  )
}

/* ================================================================ */
/* Form (new / edit)                                                 */
/* ================================================================ */

function ProductForm({ editing }: { editing?: Product }) {
  const { num } = useFmt()
  const addProduct = useOniisho((s) => s.addProduct)
  const updateProduct = useOniisho((s) => s.updateProduct)
  const suggestProductCode = useOniisho((s) => s.suggestProductCode)

  const [name, setName] = useState(editing?.name ?? '')
  const [code, setCode] = useState(() => editing?.code ?? suggestProductCode())
  const [barcode, setBarcode] = useState(editing?.barcode ?? '')
  const [category, setCategory] = useState(editing?.category ?? '')
  const [unit, setUnit] = useState<Unit>(editing?.unit ?? 'عدد')
  const [purchasePrice, setPurchasePrice] = useState(editing?.purchasePrice ?? 0)
  const [salePrice, setSalePrice] = useState(editing?.salePrice ?? 0)
  const [stock, setStock] = useState(editing?.stock ?? 0)
  const [minStock, setMinStock] = useState(editing?.minStock ?? 0)
  const [description, setDescription] = useState(editing?.description ?? '')
  const [photo, setPhoto] = useState<string | undefined>(editing?.photo)
  const [saving, setSaving] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const margin =
    salePrice > 0 ? Math.round(((salePrice - purchasePrice) / salePrice) * 100) : null

  const onPickPhoto = async (f: File | undefined) => {
    if (!f) return
    try {
      setPhoto(await compressImageFile(f))
    } catch {
      toast.error('انتخاب تصویر ناموفق بود')
    }
  }

  const save = () => {
    if (!name.trim()) {
      toast.error('نام کالا را وارد کنید')
      return
    }
    if (salePrice <= 0) {
      toast.error('قیمت فروش را وارد کنید')
      return
    }
    setSaving(true)
    const payload = {
      name: name.trim(),
      code: code.trim() || suggestProductCode(),
      barcode: barcode.trim(),
      category: category.trim() || 'سایر',
      unit,
      purchasePrice,
      salePrice,
      stock,
      minStock,
      description: description.trim(),
      photo,
    }
    if (editing) {
      updateProduct(editing.id, payload)
      toast.success('کالا بروزرسانی شد')
      window.location.hash = `#/products/${editing.id}`
    } else {
      const p = addProduct(payload)
      toast.success('کالا ثبت شد')
      window.location.hash = `#/products/${p.id}`
    }
    setSaving(false)
  }

  return (
    <div className="space-y-4">
      <PageHeader title={editing ? 'ویرایش کالا' : 'کالای جدید'} backHref={editing ? `#/products/${editing.id}` : '#/products'} />

      {photo && (
        <div className="flex justify-center">
          <img src={photo} alt={name} className="w-28 h-28 rounded-xl object-cover bg-stone-100" />
        </div>
      )}

      <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
        <Field label="نام کالا" required>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثلاً: دفتر ۱۰۰ برگ"
            className="h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="کد کالا" hint="خودکار ساخته می‌شود">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              dir="ltr"
              className="h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600 text-left"
            />
          </Field>
          <Field label="بارکد" hint="اختیاری">
            <input
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              dir="ltr"
              inputMode="numeric"
              placeholder="اختیاری"
              className="h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600 text-left"
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="دسته‌بندی">
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="مثلاً: نوشت‌افزار"
              className="h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
            />
          </Field>
          <Field label="واحد شمارش">
            <NativeSelect value={unit} onChange={(v) => setUnit(v as Unit)} ariaLabel="واحد شمارش">
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="قیمت خرید (تومان)">
            <MoneyInput value={purchasePrice} onChange={setPurchasePrice} />
          </Field>
          <Field label="قیمت فروش (تومان)" required>
            <MoneyInput value={salePrice} onChange={setSalePrice} />
          </Field>
        </div>
        {margin !== null && (
          <p className={cn('text-xs', margin < 15 ? 'text-red-600' : 'text-teal-700')}>
            حاشیه سود: {num(margin)}٪
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label={editing ? 'موجودی فعلی' : 'موجودی اولیه'}>
            <MoneyInput value={stock} onChange={setStock} />
          </Field>
          <Field label="حد هشدار موجودی" hint="کمتر از این عدد، هشدار می‌دهد">
            <MoneyInput value={minStock} onChange={setMinStock} />
          </Field>
        </div>
        <Field label="توضیحات" hint="اختیاری">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="اختیاری"
            className="w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
          />
        </Field>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => onPickPhoto(e.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="w-full rounded-lg border border-dashed border-stone-300 py-2.5 text-sm text-stone-600 active:bg-stone-50"
        >
          {photo ? 'تغییر عکس کالا' : 'انتخاب عکس'}
        </button>
      </div>

      <div className="flex gap-2">
        <button
          onClick={save}
          disabled={saving}
          className="flex-1 rounded-lg bg-teal-700 py-3 text-sm font-bold text-white active:bg-teal-800 disabled:opacity-60"
        >
          ذخیره کالا
        </button>
        <a
          href={editing ? `#/products/${editing.id}` : '#/products'}
          className="rounded-lg border border-stone-300 bg-white px-5 py-3 text-sm font-medium text-stone-600"
        >
          انصراف
        </a>
      </div>
    </div>
  )
}

/* ================================================================ */
/* Info (اطلاعات کالا)                                               */
/* ================================================================ */

function ProductInfo({ id }: { id: string }) {
  const { money, num, dateShort } = useFmt()
  const product = useOniisho((s) => s.products.find((p) => p.id === id))
  const invoices = useOniisho((s) => s.invoices)
  const stockMoves = useOniisho((s) => s.stockMoves)
  const adjustStock = useOniisho((s) => s.adjustStock)
  const savePurchaseInvoice = useOniisho((s) => s.savePurchaseInvoice)
  const deleteProduct = useOniisho((s) => s.deleteProduct)

  const [stockModal, setStockModal] = useState(false)
  const [stockQty, setStockQty] = useState(0)
  const [stockCost, setStockCost] = useState(0)
  const [countModal, setCountModal] = useState(false)
  const [counted, setCounted] = useState(0)
  const [qrOpen, setQrOpen] = useState(false)
  const [qrData, setQrData] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)

  useEffect(() => {
    if (!product) return
    let alive = true
    makeQrDataUrl(product.code).then((url) => {
      if (alive) setQrData(url)
    })
    return () => {
      alive = false
    }
  }, [product])

  if (!product) {
    return (
      <EmptyState icon={Package} title="کالا یافت نشد" description="ممکن است حذف شده باشد.">
        <a href="#/products" className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white">
          بازگشت به کالاها
        </a>
      </EmptyState>
    )
  }

  const margin = product.salePrice > 0 ? Math.round(((product.salePrice - product.purchasePrice) / product.salePrice) * 100) : 0
  const moves = stockMoves.filter((m) => m.productId === product.id).slice(-8).reverse()
  const productInvoices = invoices
    .filter((inv) => inv.items.some((it) => it.productId === product.id))
    .slice()
    .reverse()
    .slice(0, 6)

  const doStockIn = () => {
    const res = savePurchaseInvoice({
      productId: product.id,
      qty: stockQty,
      unitCost: stockCost > 0 ? stockCost : product.purchasePrice,
      supplier: '',
      note: 'ورود موجودی',
    })
    if (res.ok) {
      toast.success('ورود موجودی ثبت شد')
      setStockModal(false)
      setStockQty(0)
      setStockCost(0)
    } else {
      toast.error(res.error)
    }
  }

  const doAdjust = () => {
    const res = adjustStock(product.id, counted)
    if (res.ok) {
      toast.success('انبارگردانی ثبت شد')
      setCountModal(false)
      setCounted(0)
    } else {
      toast.error(res.error)
    }
  }

  const doDelete = () => {
    deleteProduct(product.id)
    toast.success('کالا حذف شد')
    window.location.hash = '#/products'
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="اطلاعات کالا"
        backHref="#/products"
        action={
          <a
            href={`#/products/${product.id}/edit`}
            aria-label="ویرایش"
            className="flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700"
          >
            <Pencil className="w-3.5 h-3.5" />
            ویرایش
          </a>
        }
      />

      <div className="flex items-center gap-3">
        <Thumb product={product} size="md" />
        <div className="min-w-0">
          <h2 className="font-bold text-base truncate">{product.name}</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            کد {product.code} · {product.category}
          </p>
          {product.barcode && (
            <p className="flex items-center gap-1 text-xs text-stone-400 mt-0.5" dir="ltr">
              <Barcode className="w-3.5 h-3.5" />
              {product.barcode}
            </p>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <h3 className="font-bold text-sm mb-1">قیمت‌گذاری</h3>
        <Row label="قیمت خرید" value={money(product.purchasePrice)} />
        <Row label="قیمت فروش" value={money(product.salePrice)} />
        <Row
          label="حاشیه سود"
          value={
            <span className={cn(margin < 15 ? 'text-red-600' : 'text-teal-700')}>
              {num(margin)}٪ ({money(product.salePrice - product.purchasePrice)})
            </span>
          }
        />
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-bold text-sm">موجودی انبار</h3>
          <StockChip product={product} />
        </div>
        <Row label="موجودی فعلی" value={`${num(product.stock)} ${product.unit}`} />
        <Row label="حد هشدار" value={`${num(product.minStock)} ${product.unit}`} />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => setStockModal(true)}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 py-2.5 text-sm font-medium text-white active:bg-teal-800"
        >
          <PackagePlus className="w-4 h-4" />
          ورود موجودی
        </button>
        <button
          onClick={() => setCountModal(true)}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white py-2.5 text-sm font-medium text-stone-700 active:bg-stone-50"
        >
          <ClipboardList className="w-4 h-4" />
          انبارگردانی
        </button>
        <button
          onClick={() => {
            try {
              sessionStorage.setItem('oniisho-quick-product', product.id)
            } catch {
              /* ignore */
            }
            window.location.hash = '#/invoices/new'
          }}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white py-2.5 text-sm font-medium text-stone-700 active:bg-stone-50"
        >
          <ShoppingCart className="w-4 h-4" />
          فروش سریع
        </button>
        <button
          onClick={() => setQrOpen(true)}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white py-2.5 text-sm font-medium text-stone-700 active:bg-stone-50"
        >
          <QrCode className="w-4 h-4" />
          برچسب QR
        </button>
      </div>

      {product.description && (
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <h3 className="font-bold text-sm mb-1.5">توضیحات</h3>
          <p className="text-sm text-stone-600 leading-6">{product.description}</p>
        </div>
      )}

      <Section title="آخرین حرکات موجودی">
        {moves.length === 0 ? (
          <p className="text-sm text-stone-500 py-3">حرکتی ثبت نشده است.</p>
        ) : (
          <div className="rounded-xl border border-stone-200 bg-white divide-y divide-stone-100">
            {moves.map((m) => (
              <div key={m.id} className="flex items-center gap-2 px-3.5 py-2.5 text-sm">
                <ArrowLeftRight
                  className={cn('w-4 h-4 shrink-0', m.qty > 0 ? 'text-emerald-600' : 'text-red-500')}
                />
                <span className="flex-1 min-w-0 truncate">
                  {m.reason}
                  <span className="block text-[11px] text-stone-400">{dateShort(m.dateISO)}</span>
                </span>
                <span className={cn('font-bold', m.qty > 0 ? 'text-emerald-700' : 'text-red-600')}>
                  {m.qty > 0 ? '+' : ''}
                  {num(m.qty)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="فاکتورهای این کالا">
        {productInvoices.length === 0 ? (
          <p className="text-sm text-stone-500 py-3">فاکتوری برای این کالا ثبت نشده است.</p>
        ) : (
          <div className="rounded-xl border border-stone-200 bg-white divide-y divide-stone-100">
            {productInvoices.map((inv) => (
              <a key={inv.id} href={`#/invoices/${inv.id}`} className="flex items-center gap-2 px-3.5 py-2.5 text-sm">
                <span className="flex-1 min-w-0">
                  <span className="block font-medium">{inv.number}</span>
                  <span className="block text-[11px] text-stone-400">
                    {inv.customerName} · {dateShort(inv.dateISO)}
                  </span>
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
        حذف کالا
      </button>

      {/* stock in modal */}
      <Modal open={stockModal} onClose={() => setStockModal(false)} title="ورود موجودی">
        <div className="space-y-3">
          <Field label={`تعداد ورودی (${product.unit})`} required>
            <MoneyInput value={stockQty} onChange={setStockQty} />
          </Field>
          <Field label="قیمت خرید واحد (تومان)" hint={`خالی بگذارید تا ${money(product.purchasePrice)} در نظر گرفته شود`}>
            <MoneyInput value={stockCost} onChange={setStockCost} />
          </Field>
          <p className="text-xs text-stone-500">
            موجودی پس از ورود: {num(product.stock + Math.max(0, stockQty))} {product.unit}
          </p>
          <button onClick={doStockIn} className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-bold text-white active:bg-teal-800">
            ثبت ورود
          </button>
        </div>
      </Modal>

      {/* stocktake modal */}
      <Modal open={countModal} onClose={() => setCountModal(false)} title="انبارگردانی">
        <div className="space-y-3">
          <Field label="موجودی شمارش‌شده" required hint="مقدار واقعی شمرده‌شده روی قفسه را وارد کنید">
            <MoneyInput value={counted} onChange={setCounted} />
          </Field>
          <p className="text-xs text-stone-500">
            موجودی سیستم: {num(product.stock)} {product.unit}
            {counted !== product.stock && counted > 0 && (
              <>
                {' '}
                · اختلاف:{' '}
                <span className={counted > product.stock ? 'text-emerald-700' : 'text-red-600'}>
                  {counted > product.stock ? '+' : ''}
                  {num(counted - product.stock)}
                </span>
              </>
            )}
          </p>
          <button onClick={doAdjust} className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-bold text-white active:bg-teal-800">
            ثبت انبارگردانی
          </button>
        </div>
      </Modal>

      {/* QR label modal */}
      <Modal open={qrOpen} onClose={() => setQrOpen(false)} title="برچسب QR">
        <div className="space-y-3">
          <p className="text-xs text-stone-500">برچسب را چاپ کنید و روی قفسه یا کالا بچسبانید. اسکن‌کننده کد را می‌خواند و قیمت روی برچسب چاپ شده است.</p>
          <div className="flex justify-center rounded-xl border border-stone-200 p-3">
            {qrData && (
               
              <img src={qrData} alt={`QR ${product.name}`} className="w-40 h-40" />
            )}
          </div>
          <PrintOverlay open={qrOpen} onClose={() => setQrOpen(false)} title="چاپ برچسب QR">
            <QrLabelSheet>
              <div className="border border-stone-300 rounded-lg p-3 text-center space-y-1.5">
                <p className="text-[10px] text-stone-500">{useOniisho.getState().settings.shopName}</p>
                <p className="text-sm font-bold leading-5">{product.name}</p>
                <p className="text-sm font-bold text-teal-800">{money(product.salePrice)}</p>
                {qrData && (
                   
                  <img src={qrData} alt="" className="w-28 h-28 mx-auto" />
                )}
                <p className="text-[10px] text-stone-500" dir="ltr">
                  {product.code}
                </p>
              </div>
            </QrLabelSheet>
          </PrintOverlay>
        </div>
      </Modal>

      {/* delete confirm */}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="حذف کالا">
        <p className="text-sm leading-6">
          «{product.name}» و اطلاعات آن حذف می‌شود. فاکتورهای قبلی دست‌نخورده باقی می‌مانند. مطمئنید؟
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

export default function ProductsScreen({ seg }: { seg: string[] }) {
  const [, second, third] = seg
  if (second === 'new') return <ProductForm />
  if (second && third === 'edit') {
    const product = useOniisho.getState().products.find((p) => p.id === second)
    if (product) return <ProductForm editing={product} />
  }
  if (second) return <ProductInfo id={second} />
  return <ProductList />
}
