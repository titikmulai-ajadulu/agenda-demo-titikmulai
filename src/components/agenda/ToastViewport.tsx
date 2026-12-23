'use client'

import { useEffect, useState } from 'react'

import { AlertTriangleIcon, BellIcon, CheckIcon, XIcon } from './icons'
import { TOAST_EVENT, type ToastDetail, type ToastKind } from './toast'

type Shown = Omit<ToastDetail, 'kind'> & { kind: ToastKind }

// Kaca transparan (glass): latar putih tembus pandang + blur, dengan aksen warna pada ikon.
const TONE: Record<ToastKind, { chip: string; ring: string }> = {
  loading: { chip: 'bg-slate-500/15 text-slate-700', ring: 'ring-slate-300/60' },
  success: { chip: 'bg-emerald-500/20 text-emerald-700', ring: 'ring-emerald-300/60' },
  error: { chip: 'bg-red-500/15 text-red-600', ring: 'ring-red-300/60' },
  info: { chip: 'bg-blue-500/15 text-[#1E3A8A]', ring: 'ring-blue-300/60' },
}
const LIFETIME: Record<ToastKind, number> = { loading: 0, success: 3500, error: 6500, info: 4500 }
const MAX_VISIBLE = 3

function ToastIcon({ kind }: { kind: ToastKind }) {
  if (kind === 'loading') {
    return (
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400/50 border-t-slate-700" />
    )
  }
  if (kind === 'success') return <CheckIcon className="h-5 w-5" />
  if (kind === 'error') return <AlertTriangleIcon className="h-5 w-5" />
  return <BellIcon />
}

/** Menampilkan toast di atas layar dengan gaya yang sama dengan banner online/offline. */
export function ToastViewport() {
  const [toasts, setToasts] = useState<Shown[]>([])

  useEffect(() => {
    const timers = new Map<string, ReturnType<typeof setTimeout>>()
    const dismiss = (id: string) => {
      clearTimeout(timers.get(id))
      timers.delete(id)
      setToasts((list) => list.filter((item) => item.id !== id))
    }
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<ToastDetail>).detail
      if (!detail?.id) return
      if (detail.kind === 'dismiss') return dismiss(detail.id)
      setToasts((list) => {
        const rest = list.filter((item) => item.id !== detail.id)
        return [...rest, detail as Shown].slice(-MAX_VISIBLE)
      })
      clearTimeout(timers.get(detail.id))
      const lifetime = LIFETIME[detail.kind as ToastKind]
      if (lifetime) timers.set(detail.id, setTimeout(() => dismiss(detail.id), lifetime))
    }
    window.addEventListener(TOAST_EVENT, onToast)
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast)
      timers.forEach(clearTimeout)
    }
  }, [])

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-[80] flex flex-col items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role={item.kind === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl bg-white/80 px-3.5 py-3 text-slate-800 shadow-[0_8px_30px_rgba(15,23,42,0.18)] ring-1 backdrop-blur-xl backdrop-saturate-150 ${TONE[item.kind].ring}`}
        >
          <span
            className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${TONE[item.kind].chip}`}
          >
            <ToastIcon kind={item.kind} />
          </span>
          <div className="min-w-0 flex-1 pt-0.5">
            <p className="text-sm font-bold">{item.title}</p>
            {item.body && <p className="mt-0.5 text-xs leading-snug text-slate-600">{item.body}</p>}
          </div>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setToasts((list) => list.filter((other) => other.id !== item.id))}
            className="-mr-1 grid h-7 w-7 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-900/5 hover:text-slate-600"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
