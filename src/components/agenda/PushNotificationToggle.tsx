'use client'

import { useT } from './i18n'

/** Versi demo: notifikasi push membutuhkan server, jadi dinonaktifkan (tampilan tetap ada). */
export function PushNotificationToggle(_props: { profileKey?: string }) {
  const t = useT()
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 opacity-70">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-slate-800">{t('Notifikasi di perangkat ini')}</p>
          <p className="mt-1 text-xs text-slate-500">{t('Tidak tersedia pada versi demo.')}</p>
        </div>
        <button type="button" disabled className="rounded-xl bg-slate-200 px-4 py-2 text-xs font-bold text-slate-500">
          {t('Nonaktif (demo)')}
        </button>
      </div>
    </div>
  )
}
