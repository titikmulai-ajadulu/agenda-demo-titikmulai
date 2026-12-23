'use client'

import { useEffect } from 'react'

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">Kendala Server</p>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
        AgendaIn sedang mengalami gangguan
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-500">
        Terjadi kesalahan saat memuat halaman. Jadwal dan data Anda tetap aman. Silakan coba lagi
        beberapa saat lagi.
      </p>
      <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
        <button onClick={reset} className="primary-button justify-center">
          Coba Lagi
        </button>
        <button
          onClick={() => window.location.reload()}
          className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-600"
        >
          Muat Ulang Halaman
        </button>
      </div>
      {error.digest && (
        <p className="mt-6 text-[11px] text-slate-400">Kode kesalahan: {error.digest}</p>
      )}
    </main>
  )
}
