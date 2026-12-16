'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { Printer, X } from 'lucide-react'

/**
 * Full-screen white overlay whose `.print-area` children are the only thing
 * that reaches the paper (globals.css hides `.no-print` when printing).
 * Used for invoice A5 print and product QR labels.
 */
export function PrintOverlay({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const areaRef = useRef<HTMLDivElement>(null)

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
    <div className="fixed inset-0 z-[120] bg-stone-100 overflow-y-auto scroll-thin" role="dialog" aria-modal="true" aria-label={title}>
      <div className="no-print sticky top-0 z-10 flex items-center justify-between gap-2 bg-white/95 backdrop-blur border-b border-stone-200 px-3 py-2.5">
        <span className="font-bold text-sm">{title}</span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-medium text-white active:bg-teal-800"
          >
            <Printer className="w-4 h-4" />
            چاپ
          </button>
          <button onClick={onClose} aria-label="بستن" className="p-2 rounded-full text-stone-500 hover:bg-stone-100">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
      <div className="p-3 pb-24">{children}</div>
      {/* hidden clone is unnecessary — .print-area itself is printed */}
      <div ref={areaRef} className="hidden" aria-hidden="true" />
    </div>
  )
}

/**
 * A5 printable invoice sheet — v1.0.0 style:
 * shop header, items table, totals, footer note + stamp/signature boxes.
 */
export function InvoiceSheet({ children }: { children: ReactNode }) {
  return (
    <div className="print-area mx-auto bg-white p-5 shadow-sm" style={{ width: '148mm', minHeight: '180mm' }}>
      {children}
    </div>
  )
}

/** Printable QR label (~50×30mm) with shop name, product name, price and QR code. */
export function QrLabelSheet({ children }: { children: ReactNode }) {
  return (
    <div className="print-area mx-auto bg-white p-2 shadow-sm" style={{ width: '60mm' }}>
      {children}
    </div>
  )
}
