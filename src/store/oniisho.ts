'use client'

/**
 * Oniisho store — v1.0.0 feature set (fully offline, single user, no login).
 * Modules: داشبورد + دستیار فروش هوشمند، کالا و انبار، فاکتور، مشتری‌ها، تنظیمات.
 * Data lives in localStorage through zustand persist — no server needed.
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { uid } from '@/lib/id'

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export const UNITS = ['عدد', 'کیلوگرم', 'متر', 'لیتر', 'بسته', 'سایر'] as const
export type Unit = (typeof UNITS)[number]

export type InvoiceType = 'sale' | 'purchase' | 'return'
export type PayMethod = 'cash' | 'card' | 'credit'
export type StockMoveType = 'in' | 'out' | 'adjust'

/** Iran VAT rate — ۹٪ (as in v1.0.0). */
export const TAX_RATE = 0.09

export interface Settings {
  shopName: string
  phone: string
  address: string
  /** Printed at the bottom of every invoice. */
  invoiceFooter: string
  persianDigits: boolean
  sampleLoaded: boolean
}

export interface Product {
  id: string
  name: string
  code: string
  barcode: string
  category: string
  unit: Unit
  purchasePrice: number
  salePrice: number
  stock: number
  minStock: number
  description: string
  photo?: string
  createdAt: string
}

export interface Customer {
  id: string
  name: string
  phone: string
  address: string
  note: string
  /** balance > 0 → customer owes the shop; < 0 → shop owes customer (طلبکار) */
  balance: number
  createdAt: string
}

export interface InvoiceItem {
  productId: string
  name: string
  qty: number
  unitPrice: number
  purchasePrice: number
  total: number
}

export interface Invoice {
  id: string
  number: string
  type: InvoiceType
  customerId?: string
  customerName: string
  items: InvoiceItem[]
  discount: number
  /** VAT amount in tomans (۹٪ of subtotal − discount), 0 for purchases. */
  tax: number
  /** Grand total = subtotal − discount + tax. */
  total: number
  paid: number
  payMethod: PayMethod
  dateISO: string
  note: string
}

export interface StockMove {
  id: string
  productId: string
  type: StockMoveType
  /** signed delta (+ in / − out) */
  qty: number
  reason: string
  refId?: string
  dateISO: string
}

export interface SaleDraft {
  customerId?: string
  customerName: string
  items: { productId: string; name: string; qty: number; unitPrice: number }[]
  discount: number
  payMethod: PayMethod
  paid: number
  note: string
}

export interface PurchaseDraft {
  productId: string
  qty: number
  unitCost: number
  supplier: string
  note: string
}

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string }

export interface BackupData {
  settings: Settings
  products: Product[]
  customers: Customer[]
  invoices: Invoice[]
  stockMoves: StockMove[]
  exportedAt?: string
  app?: string
}

/* ------------------------------------------------------------------ */
/* Defaults & sample data                                              */
/* ------------------------------------------------------------------ */

export const DEFAULT_SETTINGS: Settings = {
  shopName: 'فروشگاه من',
  phone: '',
  address: '',
  invoiceFooter: 'با تشکر از حسن انتخاب شما',
  persianDigits: true,
  sampleLoaded: false,
}

function daysAgoISO(days: number, h = 10, m = 0): string {
  const d = new Date(Date.now() - days * 86400000)
  d.setHours(h, m, 0, 0)
  return d.toISOString()
}

/** Realistic sample data for an Iranian stationery shop. */
export function buildSampleData(): BackupData {
  const products: Product[] = [
    {
      id: 'p_s1', name: 'دفتر ۱۰۰ برگ', code: 'D-101', barcode: '6260000000018', category: 'کاغذی',
      unit: 'عدد', purchasePrice: 18000, salePrice: 25000, stock: 40, minStock: 10,
      description: 'دفتر ۱۰۰ برگ کلاسوری، جلد سخت', createdAt: daysAgoISO(30),
    },
    {
      id: 'p_s2', name: 'خودکار آبی', code: 'K-102', barcode: '6260000000025', category: 'نوشت‌افزار',
      unit: 'عدد', purchasePrice: 2500, salePrice: 4000, stock: 120, minStock: 20,
      description: 'خودکار مدل آبی کلاسیک', createdAt: daysAgoISO(30),
    },
    {
      id: 'p_s3', name: 'مداد HB', code: 'K-103', barcode: '6260000000032', category: 'نوشت‌افزار',
      unit: 'عدد', purchasePrice: 1500, salePrice: 2500, stock: 80, minStock: 15,
      description: '', createdAt: daysAgoISO(30),
    },
    {
      id: 'p_s4', name: 'پاک‌کن', code: 'K-104', barcode: '6260000000049', category: 'نوشت‌افزار',
      unit: 'عدد', purchasePrice: 800, salePrice: 1500, stock: 50, minStock: 10,
      description: '', createdAt: daysAgoISO(30),
    },
    {
      id: 'p_s5', name: 'خط‌کش ۳۰ سانتی', code: 'A-105', barcode: '6260000000056', category: 'لوازم اداری',
      unit: 'عدد', purchasePrice: 3000, salePrice: 5000, stock: 25, minStock: 5,
      description: 'خط‌کش پلاستیکی شفاف', createdAt: daysAgoISO(30),
    },
    {
      id: 'p_s6', name: 'جامدادی', code: 'A-106', barcode: '6260000000063', category: 'لوازم اداری',
      unit: 'عدد', purchasePrice: 12000, salePrice: 20000, stock: 2, minStock: 5,
      description: 'جامدادی زیپ‌دار', createdAt: daysAgoISO(30),
    },
  ]

  const customers: Customer[] = [
    { id: 'c_s1', name: 'علی رضایی', phone: '09121234567', address: 'خیابان آزادی، کوچه بهار، پلاک ۵', note: 'مشتری همیشگی', balance: 150000, createdAt: daysAgoISO(25) },
    { id: 'c_s2', name: 'مریم احمدی', phone: '09353334455', address: 'بلوار فردوس، برج نگین', note: '', balance: 0, createdAt: daysAgoISO(20) },
    { id: 'c_s3', name: 'حسین کاظمی', phone: '09197778899', address: '', note: 'خرید عمده مدارس', balance: 0, createdAt: daysAgoISO(15) },
  ]

  const purchase: Invoice = {
    id: 'inv_s1', number: 'K-0001', type: 'purchase',
    customerName: 'بازار نوشت‌افزار ایران',
    items: [
      { productId: 'p_s1', name: 'دفتر ۱۰۰ برگ', qty: 47, unitPrice: 18000, purchasePrice: 18000, total: 846000 },
      { productId: 'p_s2', name: 'خودکار آبی', qty: 123, unitPrice: 2500, purchasePrice: 2500, total: 307500 },
      { productId: 'p_s3', name: 'مداد HB', qty: 90, unitPrice: 1500, purchasePrice: 1500, total: 135000 },
      { productId: 'p_s4', name: 'پاک‌کن', qty: 50, unitPrice: 800, purchasePrice: 800, total: 40000 },
      { productId: 'p_s5', name: 'خط‌کش ۳۰ سانتی', qty: 27, unitPrice: 3000, purchasePrice: 3000, total: 81000 },
      { productId: 'p_s6', name: 'جامدادی', qty: 2, unitPrice: 12000, purchasePrice: 12000, total: 24000 },
    ],
    discount: 0, tax: 0, total: 1433500, paid: 1433500, payMethod: 'cash',
    dateISO: daysAgoISO(3, 9, 0), note: 'خرید عمده هفتگی',
  }

  const saleOld: Invoice = {
    id: 'inv_s2', number: 'F-0001', type: 'sale', customerId: 'c_s1', customerName: 'علی رضایی',
    items: [
      { productId: 'p_s1', name: 'دفتر ۱۰۰ برگ', qty: 5, unitPrice: 25000, purchasePrice: 18000, total: 125000 },
      { productId: 'p_s3', name: 'مداد HB', qty: 10, unitPrice: 2500, purchasePrice: 1500, total: 25000 },
      { productId: 'p_s5', name: 'خط‌کش ۳۰ سانتی', qty: 2, unitPrice: 5000, purchasePrice: 3000, total: 10000 },
    ],
    discount: 10000, tax: 13500, total: 163500, paid: 0, payMethod: 'credit',
    dateISO: daysAgoISO(3, 11, 30), note: '',
  }

  const saleToday: Invoice = {
    id: 'inv_s3', number: 'F-0002', type: 'sale',
    customerName: 'مشتری متفرقه',
    items: [
      { productId: 'p_s1', name: 'دفتر ۱۰۰ برگ', qty: 2, unitPrice: 25000, purchasePrice: 18000, total: 50000 },
      { productId: 'p_s2', name: 'خودکار آبی', qty: 3, unitPrice: 4000, purchasePrice: 2500, total: 12000 },
    ],
    discount: 0, tax: 5580, total: 67580, paid: 67580, payMethod: 'cash',
    dateISO: daysAgoISO(0, 10, 15), note: '',
  }

  const moves: StockMove[] = []
  const pushMoves = (inv: Invoice, type: StockMoveType, reason: string) => {
    for (const it of inv.items) {
      moves.push({
        id: uid('mv'), productId: it.productId, type,
        qty: type === 'out' ? -it.qty : it.qty, reason, refId: inv.id, dateISO: inv.dateISO,
      })
    }
  }
  pushMoves(purchase, 'in', 'خرید')
  pushMoves(saleOld, 'out', 'فروش')
  pushMoves(saleToday, 'out', 'فروش')

  return {
    settings: {
      ...DEFAULT_SETTINGS,
      shopName: 'فروشگاه نمونه',
      phone: '021-88776655',
      address: 'تهران، بازار بزرگ، راسته کاغذ، پلاک ۱۲',
      sampleLoaded: true,
    },
    products,
    customers,
    invoices: [purchase, saleOld, saleToday],
    stockMoves: moves,
    app: 'oniisho',
  }
}

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

interface OniishoState extends BackupData {
  /* settings */
  updateSettings: (patch: Partial<Settings>) => void
  /* products */
  addProduct: (p: Omit<Product, 'id' | 'createdAt'>) => Product
  updateProduct: (id: string, patch: Partial<Product>) => void
  deleteProduct: (id: string) => void
  suggestProductCode: () => string
  /* customers */
  addCustomer: (c: Omit<Customer, 'id' | 'createdAt' | 'balance'>) => Customer
  updateCustomer: (id: string, patch: Partial<Customer>) => void
  deleteCustomer: (id: string) => void
  addPayment: (customerId: string, amount: number, method: PayMethod) => void
  /* invoices */
  saveSaleInvoice: (draft: SaleDraft) => ActionResult
  savePurchaseInvoice: (draft: PurchaseDraft) => ActionResult
  createReturnFromInvoice: (invoiceId: string) => ActionResult
  payInvoice: (invoiceId: string, amount: number) => ActionResult
  deleteInvoice: (invoiceId: string) => void
  /* stock */
  addStockMove: (m: { productId: string; type: StockMoveType; qty: number; reason: string }) => ActionResult
  adjustStock: (productId: string, countedQty: number) => ActionResult
  /* data */
  loadSampleData: () => void
  clearAllData: () => void
  exportBackup: () => BackupData
  importBackup: (data: unknown) => ActionResult
}

function nextInvoiceNumber(invoices: Invoice[], type: InvoiceType): string {
  const prefix = type === 'sale' ? 'F' : type === 'purchase' ? 'K' : 'R'
  let max = 0
  for (const inv of invoices) {
    if (inv.type !== type) continue
    const m = inv.number.match(/(\d+)\s*$/)
    if (m) max = Math.max(max, parseInt(m[1], 10))
  }
  return `${prefix}-${String(max + 1).padStart(4, '0')}`
}

function emptyData(): BackupData {
  return {
    settings: { ...DEFAULT_SETTINGS },
    products: [],
    customers: [],
    invoices: [],
    stockMoves: [],
  }
}

export const useOniisho = create<OniishoState>()(
  persist(
    (set, get) => ({
      ...emptyData(),

      /* ---------------- settings ---------------- */
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      /* ---------------- products ---------------- */
      addProduct: (p) => {
        const product: Product = { ...p, id: uid('p'), createdAt: new Date().toISOString() }
        set((s) => ({ products: [product, ...s.products] }))
        return product
      },
      updateProduct: (id, patch) =>
        set((s) => ({
          products: s.products.map((p) => (p.id === id ? { ...p, ...patch, id: p.id, createdAt: p.createdAt } : p)),
        })),
      deleteProduct: (id) => set((s) => ({ products: s.products.filter((p) => p.id !== id) })),
      suggestProductCode: () => {
        const products = get().products
        let max = 0
        let prefix = 'P-'
        for (const p of products) {
          const m = p.code.match(/^(.*?)(\d+)$/)
          if (m) {
            const n = parseInt(m[2], 10)
            if (n > max) {
              max = n
              prefix = m[1] || 'P-'
            }
          }
        }
        return `${prefix}${max + 1}`
      },

      /* ---------------- customers ---------------- */
      addCustomer: (c) => {
        const customer: Customer = { ...c, id: uid('c'), balance: 0, createdAt: new Date().toISOString() }
        set((s) => ({ customers: [customer, ...s.customers] }))
        return customer
      },
      updateCustomer: (id, patch) =>
        set((s) => ({
          customers: s.customers.map((c) => (c.id === id ? { ...c, ...patch, id: c.id, createdAt: c.createdAt } : c)),
        })),
      deleteCustomer: (id) => set((s) => ({ customers: s.customers.filter((c) => c.id !== id) })),

      addPayment: (customerId, amount, method) => {
        const c = get().customers.find((x) => x.id === customerId)
        if (!c || amount <= 0) return
        const invoice: Invoice = {
          id: uid('inv'),
          number: nextInvoiceNumber(get().invoices, 'sale'),
          type: 'sale',
          customerId,
          customerName: c.name,
          items: [],
          discount: 0,
          tax: 0,
          total: 0,
          paid: amount,
          payMethod: method,
          dateISO: new Date().toISOString(),
          note: 'پرداخت از مشتری',
        }
        set((s) => ({
          invoices: [...s.invoices, invoice],
          customers: s.customers.map((x) => (x.id === customerId ? { ...x, balance: x.balance - amount } : x)),
        }))
      },

      /* ---------------- invoices ---------------- */
      saveSaleInvoice: (draft) => {
        const { products, invoices } = get()
        if (!draft.items.length) return { ok: false, error: 'سبد فروش خالی است' }
        for (const it of draft.items) {
          const p = products.find((x) => x.id === it.productId)
          if (!p) return { ok: false, error: `کالای «${it.name}» یافت نشد` }
          if (it.qty <= 0) return { ok: false, error: `مقدار «${it.name}» نامعتبر است` }
          if (p.stock < it.qty) return { ok: false, error: `موجودی «${p.name}» کافی نیست (موجودی فعلی: ${p.stock})` }
        }
        const subtotal = draft.items.reduce((sum, it) => sum + it.qty * it.unitPrice, 0)
        const discount = Math.min(Math.max(0, draft.discount), subtotal)
        const tax = Math.round((subtotal - discount) * TAX_RATE)
        const total = subtotal - discount + tax
        const paid = Math.min(Math.max(0, draft.paid), total)
        const id = uid('inv')
        const invoice: Invoice = {
          id,
          number: nextInvoiceNumber(invoices, 'sale'),
          type: 'sale',
          customerId: draft.customerId || undefined,
          customerName: draft.customerName || 'مشتری متفرقه',
          items: draft.items.map((it) => {
            const p = products.find((x) => x.id === it.productId)!
            return {
              productId: p.id,
              name: p.name,
              qty: it.qty,
              unitPrice: it.unitPrice,
              purchasePrice: p.purchasePrice,
              total: it.qty * it.unitPrice,
            }
          }),
          discount,
          tax,
          total,
          paid,
          payMethod: draft.payMethod,
          dateISO: new Date().toISOString(),
          note: draft.note || '',
        }
        const moves: StockMove[] = invoice.items.map((it) => ({
          id: uid('mv'),
          productId: it.productId,
          type: 'out',
          qty: -it.qty,
          reason: 'فروش',
          refId: id,
          dateISO: invoice.dateISO,
        }))
        set((s) => ({
          invoices: [...s.invoices, invoice],
          stockMoves: [...s.stockMoves, ...moves],
          products: s.products.map((p) => {
            const it = invoice.items.find((i) => i.productId === p.id)
            return it ? { ...p, stock: p.stock - it.qty } : p
          }),
          customers:
            draft.customerId && total > paid
              ? s.customers.map((c) => (c.id === draft.customerId ? { ...c, balance: c.balance + (total - paid) } : c))
              : s.customers,
        }))
        return { ok: true, id }
      },

      savePurchaseInvoice: (draft) => {
        const p = get().products.find((x) => x.id === draft.productId)
        if (!p) return { ok: false, error: 'کالا را انتخاب کنید' }
        if (draft.qty <= 0) return { ok: false, error: 'مقدار را وارد کنید' }
        if (draft.unitCost < 0) return { ok: false, error: 'قیمت واحد نامعتبر است' }
        const id = uid('inv')
        const now = new Date().toISOString()
        const invoice: Invoice = {
          id,
          number: nextInvoiceNumber(get().invoices, 'purchase'),
          type: 'purchase',
          customerName: draft.supplier || 'تأمین‌کننده',
          items: [
            {
              productId: p.id,
              name: p.name,
              qty: draft.qty,
              unitPrice: draft.unitCost,
              purchasePrice: draft.unitCost,
              total: draft.qty * draft.unitCost,
            },
          ],
          discount: 0,
          tax: 0,
          total: draft.qty * draft.unitCost,
          paid: draft.qty * draft.unitCost,
          payMethod: 'cash',
          dateISO: now,
          note: draft.note || '',
        }
        const move: StockMove = {
          id: uid('mv'),
          productId: p.id,
          type: 'in',
          qty: draft.qty,
          reason: 'خرید',
          refId: id,
          dateISO: now,
        }
        set((s) => ({
          invoices: [...s.invoices, invoice],
          stockMoves: [...s.stockMoves, move],
          products: s.products.map((x) =>
            x.id === p.id ? { ...x, stock: x.stock + draft.qty, purchasePrice: draft.unitCost > 0 ? draft.unitCost : x.purchasePrice } : x,
          ),
        }))
        return { ok: true, id }
      },

      createReturnFromInvoice: (invoiceId) => {
        const orig = get().invoices.find((i) => i.id === invoiceId)
        if (!orig) return { ok: false, error: 'فاکتور یافت نشد' }
        if (orig.type !== 'sale' || orig.items.length === 0)
          return { ok: false, error: 'این فاکتور قابل مرجوع کردن نیست' }
        if (get().invoices.some((i) => i.type === 'return' && i.note.includes(orig.number)))
          return { ok: false, error: 'برای این فاکتور قبلاً مرجوعی ثبت شده است' }
        const id = uid('inv')
        const now = new Date().toISOString()
        const invoice: Invoice = {
          ...orig,
          id,
          number: nextInvoiceNumber(get().invoices, 'return'),
          type: 'return',
          dateISO: now,
          paid: 0,
          note: `مرجوعی فاکتور ${orig.number}`,
        }
        const moves: StockMove[] = orig.items.map((it) => ({
          id: uid('mv'),
          productId: it.productId,
          type: 'in',
          qty: it.qty,
          reason: 'مرجوعی فروش',
          refId: id,
          dateISO: now,
        }))
        set((s) => ({
          invoices: [...s.invoices, invoice],
          stockMoves: [...s.stockMoves, ...moves],
          products: s.products.map((p) => {
            const it = orig.items.find((i) => i.productId === p.id)
            return it ? { ...p, stock: p.stock + it.qty } : p
          }),
          customers: orig.customerId
            ? s.customers.map((c) => (c.id === orig.customerId ? { ...c, balance: c.balance - orig.total } : c))
            : s.customers,
        }))
        return { ok: true, id }
      },

      payInvoice: (invoiceId, amount) => {
        const inv = get().invoices.find((i) => i.id === invoiceId)
        if (!inv) return { ok: false, error: 'فاکتور یافت نشد' }
        if (amount <= 0) return { ok: false, error: 'مبلغ را وارد کنید' }
        const remaining = inv.total - inv.paid
        if (remaining <= 0) return { ok: false, error: 'این فاکتور تسویه شده است' }
        const pay = Math.min(amount, remaining)
        set((s) => ({
          invoices: s.invoices.map((i) => (i.id === invoiceId ? { ...i, paid: i.paid + pay } : i)),
          customers: inv.customerId
            ? s.customers.map((c) => (c.id === inv.customerId ? { ...c, balance: c.balance - pay } : c))
            : s.customers,
        }))
        return { ok: true }
      },

      deleteInvoice: (invoiceId) => {
        const inv = get().invoices.find((i) => i.id === invoiceId)
        if (!inv) return
        const now = new Date().toISOString()
        const moves: StockMove[] = []
        let products = get().products
        let customers = get().customers

        const applyStock = (dir: 1 | -1) => {
          products = products.map((p) => {
            const it = inv.items.find((i) => i.productId === p.id)
            if (!it) return p
            const delta = dir * it.qty
            moves.push({
              id: uid('mv'),
              productId: p.id,
              type: dir > 0 ? 'in' : 'out',
              qty: delta,
              reason:
                dir > 0
                  ? 'حذف فاکتور فروش'
                  : inv.type === 'return'
                    ? 'حذف مرجوعی'
                    : 'حذف فاکتور خرید',
              refId: inv.id,
              dateISO: now,
            })
            return { ...p, stock: Math.max(0, p.stock + delta) }
          })
        }

        if (inv.type === 'sale') {
          if (inv.items.length > 0) {
            applyStock(1)
            if (inv.customerId) {
              const debtPortion = Math.max(0, inv.total - inv.paid)
              customers = customers.map((c) =>
                c.id === inv.customerId ? { ...c, balance: c.balance - debtPortion } : c,
              )
            }
          } else if (inv.customerId && inv.note === 'پرداخت از مشتری') {
            customers = customers.map((c) =>
              c.id === inv.customerId ? { ...c, balance: c.balance + inv.paid } : c,
            )
          }
        } else if (inv.type === 'purchase') {
          applyStock(-1)
        } else if (inv.type === 'return') {
          applyStock(-1)
          if (inv.customerId) {
            customers = customers.map((c) => (c.id === inv.customerId ? { ...c, balance: c.balance + inv.total } : c))
          }
        }

        set((s) => ({
          invoices: s.invoices.filter((i) => i.id !== invoiceId),
          products,
          customers,
          stockMoves: [...s.stockMoves, ...moves],
        }))
      },

      /* ---------------- stock ---------------- */
      addStockMove: ({ productId, type, qty, reason }) => {
        const p = get().products.find((x) => x.id === productId)
        if (!p) return { ok: false, error: 'کالا یافت نشد' }
        if (qty <= 0) return { ok: false, error: 'مقدار را وارد کنید' }
        if (type === 'out' && qty > p.stock) return { ok: false, error: `موجودی کافی نیست (موجودی فعلی: ${p.stock})` }
        const delta = type === 'out' ? -qty : qty
        const move: StockMove = {
          id: uid('mv'),
          productId,
          type,
          qty: delta,
          reason: reason || (type === 'in' ? 'ورود دستی' : 'خروج دستی'),
          dateISO: new Date().toISOString(),
        }
        set((s) => ({
          stockMoves: [...s.stockMoves, move],
          products: s.products.map((x) => (x.id === productId ? { ...x, stock: Math.max(0, x.stock + delta) } : x)),
        }))
        return { ok: true }
      },

      adjustStock: (productId, countedQty) => {
        const p = get().products.find((x) => x.id === productId)
        if (!p) return { ok: false, error: 'کالا یافت نشد' }
        if (countedQty < 0) return { ok: false, error: 'مقدار شمارش‌شده نامعتبر است' }
        const delta = countedQty - p.stock
        if (delta === 0) return { ok: true }
        const move: StockMove = {
          id: uid('mv'),
          productId,
          type: 'adjust',
          qty: delta,
          reason: 'انبارگردانی',
          dateISO: new Date().toISOString(),
        }
        set((s) => ({
          stockMoves: [...s.stockMoves, move],
          products: s.products.map((x) => (x.id === productId ? { ...x, stock: countedQty } : x)),
        }))
        return { ok: true }
      },

      /* ---------------- data ---------------- */
      loadSampleData: () => {
        const sample = buildSampleData()
        set((s) => ({
          settings: {
            ...s.settings,
            shopName: sample.settings.shopName,
            phone: sample.settings.phone,
            address: sample.settings.address,
            sampleLoaded: true,
          },
          products: sample.products,
          customers: sample.customers,
          invoices: sample.invoices,
          stockMoves: sample.stockMoves,
        }))
      },

      clearAllData: () => set({ ...emptyData() }),

      exportBackup: () => {
        const s = get()
        return {
          settings: s.settings,
          products: s.products,
          customers: s.customers,
          invoices: s.invoices,
          stockMoves: s.stockMoves,
          exportedAt: new Date().toISOString(),
          app: 'oniisho',
        }
      },

      importBackup: (data) => {
        if (!data || typeof data !== 'object') return { ok: false, error: 'فایل پشتیبان معتبر نیست' }
        const d = data as Partial<BackupData>
        if (!d.settings || typeof d.settings.shopName !== 'string')
          return { ok: false, error: 'فایل پشتیبان معتبر نیست (متعلق به oniShop1 نمی‌باشد)' }
        const arr = (v: unknown) => (Array.isArray(v) ? v : [])
        set({
          settings: { ...DEFAULT_SETTINGS, ...d.settings },
          products: arr(d.products) as Product[],
          customers: arr(d.customers) as Customer[],
          invoices: arr(d.invoices) as Invoice[],
          stockMoves: arr(d.stockMoves) as StockMove[],
        })
        return { ok: true }
      },
    }),
    {
      name: 'oniisho-data-v1',
      version: 2,
      /* v1 → v2: drop the post-1.0.0 modules and normalize settings */
      migrate: (persisted) => {
        const old = (persisted ?? {}) as Record<string, unknown>
        const arr = (v: unknown) => (Array.isArray(v) ? v : [])
        const oldSettings = (old.settings ?? {}) as Record<string, unknown>
        return {
          settings: {
            ...DEFAULT_SETTINGS,
            shopName: typeof oldSettings.shopName === 'string' ? oldSettings.shopName : DEFAULT_SETTINGS.shopName,
            phone: typeof oldSettings.phone === 'string' ? oldSettings.phone : '',
            address: typeof oldSettings.address === 'string' ? oldSettings.address : '',
            invoiceFooter: typeof oldSettings.invoiceFooter === 'string' ? oldSettings.invoiceFooter : DEFAULT_SETTINGS.invoiceFooter,
            persianDigits: oldSettings.persianDigits !== false,
            sampleLoaded: oldSettings.sampleLoaded === true,
          },
          products: arr(old.products),
          customers: arr(old.customers),
          invoices: arr(old.invoices),
          stockMoves: arr(old.stockMoves),
        } as OniishoState
      },
    },
  ),
)

/* ---------------- shared derived helpers ---------------- */

export function invoiceStatus(inv: Invoice): 'paid' | 'partial' | 'unpaid' {
  if (inv.total <= 0 || inv.paid >= inv.total) return 'paid'
  if (inv.paid > 0) return 'partial'
  return 'unpaid'
}

export function isLowStock(p: Product): boolean {
  return p.stock <= p.minStock
}

/** Σ item totals (before discount/tax). */
export function invoiceSubtotal(inv: Invoice): number {
  return inv.items.reduce((sum, it) => sum + it.total, 0)
}

/** Gross profit of a sale/return invoice = Σ(unitPrice − purchasePrice)·qty − discount (sales only). */
export function invoiceProfit(inv: Invoice): number {
  const gross = inv.items.reduce((sum, it) => sum + (it.unitPrice - it.purchasePrice) * it.qty, 0)
  return inv.type === 'sale' ? gross - inv.discount : -gross
}

/** Σ remaining debts over all sale invoices (مطالبات). */
export function totalReceivables(invoices: Invoice[]): number {
  return invoices.reduce((sum, inv) => (inv.type === 'sale' && inv.total > inv.paid ? sum + (inv.total - inv.paid) : sum), 0)
}

/** Total qty of a product sold since a given ISO date (sales only). */
export function soldQtySince(invoices: Invoice[], productId: string, sinceISO: string): number {
  return invoices.reduce(
    (sum, inv) =>
      inv.type === 'sale' && inv.dateISO >= sinceISO
        ? sum + inv.items.filter((it) => it.productId === productId).reduce((s, it) => s + it.qty, 0)
        : sum,
    0,
  )
}

/** Last sale ISO date per customer id (null if none). */
export function lastSaleForCustomer(invoices: Invoice[], customerId: string): string | null {
  let last: string | null = null
  for (const inv of invoices) {
    if (inv.type === 'sale' && inv.customerId === customerId && inv.items.length > 0) {
      if (!last || inv.dateISO > last) last = inv.dateISO
    }
  }
  return last
}

/** Validate a parsed JSON backup file shape. */
export function isValidBackup(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false
  const d = data as Partial<BackupData>
  return Boolean(d.settings && typeof d.settings.shopName === 'string' && Array.isArray(d.products))
}
