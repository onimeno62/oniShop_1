'use client'

import { create } from 'zustand'
import { CheckCircle2, Info, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

type ToastKind = 'success' | 'error' | 'info'

interface ToastItem {
  id: number
  msg: string
  kind: ToastKind
}

interface ToastState {
  list: ToastItem[]
  push: (msg: string, kind?: ToastKind) => void
  dismiss: (id: number) => void
}

const useToastState = create<ToastState>((set) => ({
  list: [],
  push: (msg, kind = 'success') => {
    const id = Date.now() + Math.random()
    set((s) => ({ list: [...s.list.slice(-3), { id, msg, kind }] }))
    setTimeout(() => set((s) => ({ list: s.list.filter((t) => t.id !== id) })), 3200)
  },
  dismiss: (id) => set((s) => ({ list: s.list.filter((t) => t.id !== id) })),
}))

export const toast = {
  success: (msg: string) => useToastState.getState().push(msg, 'success'),
  error: (msg: string) => useToastState.getState().push(msg, 'error'),
  info: (msg: string) => useToastState.getState().push(msg, 'info'),
}

const kindIcon: Record<ToastKind, typeof Info> = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
}

export function Toaster() {
  const list = useToastState((s) => s.list)
  return (
    <div
      className="fixed inset-x-0 bottom-24 z-[130] flex flex-col items-center gap-2 px-4 pointer-events-none no-print"
      aria-live="polite"
    >
      {list.map((t) => {
        const Icon = kindIcon[t.kind]
        return (
          <button
            key={t.id}
            onClick={() => useToastState.getState().dismiss(t.id)}
            className={cn(
              'pointer-events-auto max-w-sm flex items-center gap-2 rounded-xl px-4 py-2.5 shadow-lg text-sm font-medium text-white text-right',
              t.kind === 'error' && 'bg-red-600',
              t.kind === 'info' && 'bg-stone-800',
              t.kind === 'success' && 'bg-teal-700',
            )}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{t.msg}</span>
          </button>
        )
      })}
    </div>
  )
}
