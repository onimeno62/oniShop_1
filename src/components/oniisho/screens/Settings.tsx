'use client'

import { useEffect, useRef, useState } from 'react'
import { Database, Download, Eraser, Smartphone, Store, Upload } from 'lucide-react'
import { Field, Modal, PageHeader, Section, Toggle, useFmt } from '../ui'
import { toast } from '../toast'
import { useOniisho } from '@/store/oniisho'

export default function SettingsScreen() {
  const { num } = useFmt()
  const settings = useOniisho((s) => s.settings)
  const updateSettings = useOniisho((s) => s.updateSettings)
  const loadSampleData = useOniisho((s) => s.loadSampleData)
  const clearAllData = useOniisho((s) => s.clearAllData)
  const exportBackup = useOniisho((s) => s.exportBackup)
  const importBackup = useOniisho((s) => s.importBackup)

  const [sampleOpen, setSampleOpen] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  /* PWA install — the browser fires beforeinstallprompt when the app is installable */
  type InstallPromptEvent = Event & { prompt: () => Promise<void> }
  const installEvt = useRef<InstallPromptEvent | null>(null)
  const [canInstall, setCanInstall] = useState(false)
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      installEvt.current = e as InstallPromptEvent
      setCanInstall(true)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  /* scalar selectors — never build a new object inside a zustand selector */
  const productsCount = useOniisho((s) => s.products.length)
  const customersCount = useOniisho((s) => s.customers.length)
  const invoicesCount = useOniisho((s) => s.invoices.length)

  const doExport = () => {
    const data = exportBackup()
    const json = JSON.stringify(data, null, 2)
    const name = `onishop1-backup-${new Date().toISOString().slice(0, 10)}.json`
    /* inside the Android shell the native bridge writes the file to Downloads */
    const native = (window as unknown as { OniishoNative?: { saveFile: (n: string, c: string) => void } }).OniishoNative
    if (native?.saveFile) {
      native.saveFile(name, json)
      return
    }
    try {
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
      toast.success('فایل پشتیبان ساخته شد')
    } catch {
      toast.error('ذخیرهٔ فایل ممکن نشد')
    }
  }

  const onImportFile = async (f: File | undefined) => {
    if (!f) return
    try {
      const text = await f.text()
      const res = importBackup(JSON.parse(text))
      if (res.ok) toast.success('اطلاعات بازیابی شد')
      else toast.error(res.error)
    } catch {
      toast.error('فایل پشتیبان قابل خواندن نیست')
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="تنظیمات" />

      <Section title="فروشگاه">
        <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
          <div className="flex items-center gap-3 mb-1">
            <div className="rounded-lg bg-teal-50 text-teal-700 p-2.5">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold">{settings.shopName}</p>
              <p className="text-[11px] text-stone-500">این نام روی فاکتورهای چاپی دیده می‌شود</p>
            </div>
          </div>
          <Field label="نام فروشگاه" required>
            <input
              value={settings.shopName}
              onChange={(e) => updateSettings({ shopName: e.target.value })}
              className="h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
            />
          </Field>
          <Field label="شماره تماس" hint="روی فاکتور چاپ می‌شود">
            <input
              value={settings.phone}
              onChange={(e) => updateSettings({ phone: e.target.value })}
              dir="ltr"
              inputMode="tel"
              className="h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600 text-left"
            />
          </Field>
          <Field label="آدرس" hint="روی فاکتور چاپ می‌شود">
            <textarea
              value={settings.address}
              onChange={(e) => updateSettings({ address: e.target.value })}
              rows={2}
              className="w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
            />
          </Field>
          <Field label="پانویس فاکتور" hint="جملهٔ پایانی روی فاکتور چاپی">
            <input
              value={settings.invoiceFooter}
              onChange={(e) => updateSettings({ invoiceFooter: e.target.value })}
              className="h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
            />
          </Field>
        </div>
      </Section>

      <Section title="نمایش">
        <div className="rounded-xl border border-stone-200 bg-white p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">اعداد فارسی</p>
            <p className="text-xs text-stone-500 mt-0.5">نمایش اعداد با ارقام فارسی (۱۲۳)</p>
          </div>
          <Toggle
            checked={settings.persianDigits}
            onChange={(v) => updateSettings({ persianDigits: v })}
            label="اعداد فارسی"
          />
        </div>
      </Section>

      <Section title="نصب روی گوشی">
        <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-teal-50 text-teal-700 p-2.5">
              <Smartphone className="w-5 h-5" />
            </div>
            <p className="text-xs text-stone-500 leading-5">
              oniShop1 را نصب کنید تا مثل یک برنامهٔ معمولی، تمام‌صفحه و کاملاً آفلاین اجرا شود.
            </p>
          </div>
          {canInstall && (
            <button
              onClick={async () => {
                const evt = installEvt.current
                if (!evt) return
                try {
                  await evt.prompt()
                  setCanInstall(false)
                } catch {
                  toast.error('نصب انجام نشد؛ از منوی مرورگر اقدام کنید')
                }
              }}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 py-2.5 text-sm font-bold text-white active:bg-teal-800"
            >
              <Download className="w-4 h-4" />
              نصب برنامه
            </button>
          )}
          <div className="rounded-lg bg-stone-50 p-3 text-xs text-stone-600 leading-6">
            <p>
              <b className="text-stone-700">اندروید (کروم):</b> منوی سه‌نقطهٔ بالای مرورگر ← «افزودن به صفحهٔ اصلی»
            </p>
            <p>
              <b className="text-stone-700">آیفون (سافاری):</b> دکمهٔ اشتراک‌گذاری ← «افزودن به صفحهٔ اصلی»
            </p>
          </div>
        </div>
      </Section>

      <Section title="داده‌ها">
        <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
          <p className="text-xs text-stone-500">
            {num(productsCount)} کالا · {num(customersCount)} مشتری · {num(invoicesCount)} فاکتور — همه روی
            همین دستگاه ذخیره شده‌اند.
          </p>
          <button
            onClick={() => setSampleOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 py-2.5 text-sm font-medium text-stone-700 active:bg-stone-50"
          >
            <Database className="w-4 h-4" />
            افزودن دادهٔ نمونه
          </button>
          <button
            onClick={doExport}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 py-2.5 text-sm font-medium text-stone-700 active:bg-stone-50"
          >
            <Download className="w-4 h-4" />
            تهیهٔ فایل پشتیبان
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 py-2.5 text-sm font-medium text-stone-700 active:bg-stone-50"
          >
            <Upload className="w-4 h-4" />
            بازیابی از فایل پشتیبان
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => onImportFile(e.target.files?.[0])}
          />
          <button
            onClick={() => setClearOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-red-200 py-2.5 text-sm font-medium text-red-600 active:bg-red-50"
          >
            <Eraser className="w-4 h-4" />
            پاک کردن همهٔ داده‌ها
          </button>
        </div>
      </Section>

      <p className="text-center text-[11px] text-stone-400">
        oniShop1 — نسخهٔ ۱٫۰٫۰ بتا ۲ · کاملاً آفلاین · بدون نیاز به ثبت‌نام
      </p>

      <Modal open={sampleOpen} onClose={() => setSampleOpen(false)} title="دادهٔ نمونه">
        <p className="text-sm leading-6">
          دادهٔ نمونه شامل ۶ کالا، ۳ مشتری و ۳ فاکتور است تا با برنامه آشنا شوید. داده‌های فعلی شما جایگزین
          می‌شوند. ادامه می‌دهید؟
        </p>
        <div className="mt-4 flex gap-2">
          <button
            onClick={() => {
              loadSampleData()
              toast.success('دادهٔ نمونه اضافه شد')
              setSampleOpen(false)
            }}
            className="flex-1 rounded-lg bg-teal-700 py-2.5 text-sm font-bold text-white active:bg-teal-800"
          >
            بله، اضافه کن
          </button>
          <button onClick={() => setSampleOpen(false)} className="flex-1 rounded-lg border border-stone-300 bg-white py-2.5 text-sm font-medium text-stone-600">
            انصراف
          </button>
        </div>
      </Modal>

      <Modal open={clearOpen} onClose={() => setClearOpen(false)} title="پاک کردن همهٔ داده‌ها">
        <p className="text-sm leading-6 text-red-700">
          همهٔ کالاها، مشتری‌ها و فاکتورها برای همیشه حذف می‌شوند. قبل از این کار فایل پشتیبان تهیه کنید!
        </p>
        <div className="mt-4 flex gap-2">
          <button
            onClick={() => {
              clearAllData()
              toast.success('همهٔ داده‌ها پاک شد')
              setClearOpen(false)
            }}
            className="flex-1 rounded-lg bg-red-600 py-2.5 text-sm font-bold text-white active:bg-red-700"
          >
            پاک کن
          </button>
          <button onClick={() => setClearOpen(false)} className="flex-1 rounded-lg border border-stone-300 bg-white py-2.5 text-sm font-medium text-stone-600">
            انصراف
          </button>
        </div>
      </Modal>
    </div>
  )
}
