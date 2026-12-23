import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0088CC]">404</p>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
        Halaman tidak ditemukan
      </h1>
      <p className="mt-3 text-sm text-slate-500">
        Alamat yang Anda buka tidak ada atau sudah dipindahkan.
      </p>
      <Link href="/" className="primary-button mt-6 justify-center">
        Kembali ke AgendaIn
      </Link>
    </main>
  )
}
