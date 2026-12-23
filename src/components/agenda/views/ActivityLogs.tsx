import { useState } from 'react'
import { Mascot } from '../Mascot'
import type { ActivityLogItem } from '../types'
import { SearchIcon } from '../icons'
import { Header } from '../ui'
import { formatStamp } from '../utils'
import { tr } from '@/components/agenda/i18n'

const ACTION_META: Record<
  ActivityLogItem['action'],
  { label: string; badge: string }
> = {
  add: { label: 'Tambah', badge: 'bg-emerald-50 text-emerald-700' },
  edit: { label: 'Ubah', badge: 'bg-blue-50 text-[#1E3A8A]' },
  delete: { label: 'Hapus', badge: 'bg-red-50 text-red-600' },
  invite: { label: 'Undangan', badge: 'bg-sky-50 text-[#0088CC]' },
  approve: { label: 'Persetujuan', badge: 'bg-amber-50 text-amber-700' },
}

export function ActivityLogs({ logs }: { logs: ActivityLogItem[] }) {
  const [search, setSearch] = useState('')
  const term = search.trim().toLocaleLowerCase('id-ID')
  const filtered = logs.filter((log) =>
    `${log.detail} ${log.workspaceName} ${log.actorName}`
      .toLocaleLowerCase('id-ID')
      .includes(term),
  )

  return (
    <main className="page-wrap">
      <Header
        eyebrow="Riwayat"
        title={tr('Log Aktivitas')}
      />
      <label className="mb-5 flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-400 shadow-sm">
        <SearchIcon />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
          placeholder={tr('Cari aktivitas, nama grup, atau pelaku...')}
        />
      </label>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {filtered.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <Mascot />
            <p className="text-sm text-slate-400">{tr('Belum ada catatan aktivitas yang sesuai.')}</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((log) => {
              const meta = ACTION_META[log.action] || {
                label: log.action,
                badge: 'bg-slate-100 text-slate-600',
              }
              return (
                <li key={log.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${meta.badge}`}>
                        {meta.label}
                      </span>
                      <span className="text-xs font-bold text-slate-700">{log.workspaceName}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-800">{log.detail}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      Oleh <span className="font-semibold text-slate-600">{log.actorName}</span> · {formatStamp(log.createdAt)}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </main>
  )
}
