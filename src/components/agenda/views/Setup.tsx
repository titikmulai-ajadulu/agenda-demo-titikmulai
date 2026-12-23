import { useEffect, useRef, useState, useTransition } from 'react'
import {
  checkTelegramStatus,
} from '@/components/agenda/clientActions'
import type { ProfileItem, View } from '../types'
import { copyWithFeedback } from '../clipboard'
import { ArrowRightIcon, CalendarIcon, CheckIcon, TelegramIcon } from '../icons'
import { Avatar } from '../ui'
import { tr } from '@/components/agenda/i18n'

export function Setup({
  setView,
  profile,
  botUsername = 'AgendaIn_Bot',
  onConnected,
}: {
  setView: (view: View) => void
  profile: ProfileItem
  botUsername?: string
  onConnected: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null)
  const [checking, startChecking] = useTransition()
  const connectedRef = useRef(false)
  const verify = (silent: boolean) =>
    startChecking(async () => {
      const result = await checkTelegramStatus()
      if (!result.success) return silent ? undefined : setStatus({ ok: false, message: result.error })
      if (result.data.connected) {
        if (connectedRef.current) return
        connectedRef.current = true
        setStatus({ ok: true, message: 'Telegram berhasil terhubung! Membuka dashboard…' })
        setTimeout(onConnected, 1500)
      } else if (!silent) {
        setStatus({
          ok: false,
          message: 'Belum terhubung. Kirim /start dan PIN Anda ke bot Telegram, lalu periksa lagi.',
        })
      }
    })
  useEffect(() => {
    // Periksa otomatis tiap 5 detik agar halaman berpindah sendiri setelah PIN dikirim.
    const timer = setInterval(() => verify(true), 5000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="min-h-screen bg-[#F8FAFC] lg:grid lg:grid-cols-[360px_1fr]">
      <aside className="hidden bg-[#132B6B] p-10 text-white lg:flex lg:flex-col">
        <div className="flex items-center gap-3 font-semibold">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/10">
            <CalendarIcon />
          </div>
          {tr('AgendaIn')}
        </div>
        <div className="my-auto">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-300">
            {tr('Pengaturan Awal')}
          </p>
          <h2 className="mt-4 text-3xl font-bold leading-tight">
            {tr('Hubungkan asisten virtual Anda.')}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-blue-100">
            {tr('Telegram membantu memastikan setiap agenda penting tidak terlewat.')}
          </p>
        </div>
        <p className="text-xs text-blue-300">{tr('Langkah 1 dari 2')}</p>
      </aside>
      <section className="grid min-h-screen place-items-center p-5 sm:p-8">
        <div className="w-full max-w-lg">
          <div className="mb-7">
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{tr('Hubungkan Telegram')}</h1>
            <p className="mt-2 text-sm text-slate-500">
              Halo, {profile.name}. Kirim PIN Anda ke bot Telegram untuk mengaktifkan pengingat.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/40 sm:p-7">
            <div className="mb-6 flex items-center gap-4">
              <Avatar size="lg" profile={profile} />
              <div className="min-w-0">
                <p className="font-bold text-slate-900">{profile.name}</p>
                <p className="truncate text-sm text-slate-400">{profile.email}</p>
                <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                  <CheckIcon className="h-3 w-3" /> AKUN GOOGLE TERVERIFIKASI
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-sky-100 bg-sky-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0088CC]">
                {tr('Kode PIN Aktivasi Telegram Anda')}
              </p>
              <div className="mt-2 flex items-center justify-between rounded-lg border border-sky-200 bg-white px-4 py-3">
                <span className="text-xl font-bold tracking-[0.25em] text-[#1E3A8A]">
                  {profile.userPin || '------'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (profile.userPin) {
                      copyWithFeedback(`/start ${profile.userPin}`, 'Perintah').then((ok) => ok && setCopied(true))
                    }
                  }}
                  className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#1E3A8A]"
                >
                  {copied ? 'Perintah Disalin!' : 'Salin /start PIN'}
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-600">
                Buka bot Telegram, lalu kirim pesan: <strong>/start {profile.userPin}</strong>
              </p>
            </div>

            <a
              href={`https://t.me/${botUsername}?start=${profile.userPin || ''}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0088CC] py-3.5 text-sm font-bold text-white shadow-lg shadow-sky-200 transition hover:bg-[#007ab8]"
            >
              <TelegramIcon />
              {tr('Buka Bot Telegram Sekarang')}
            </a>

            <button
              onClick={() => verify(false)}
              disabled={checking}
              className="mt-3 w-full rounded-xl border border-slate-200 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {checking ? 'Memeriksa…' : 'Saya Sudah Kirim PIN — Cek Status Koneksi'}
            </button>
            {status && (
              <p
                role="status"
                className={`mt-3 rounded-xl px-4 py-3 text-xs font-semibold ${status.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
              >
                {status.message}
              </p>
            )}

            <button
              onClick={() => setView('schedule')}
              className="mt-3 w-full text-center text-xs font-semibold text-slate-400 hover:text-slate-600"
            >
              Lewati dulu, masuk ke Dashboard Jadwal <ArrowRightIcon className="inline h-3.5 w-3.5 align-[-2px]" />
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
