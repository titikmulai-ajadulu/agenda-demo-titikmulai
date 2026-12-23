import { useEffect, useState } from 'react'
import { Mascot } from '../Mascot'
import {
  getActivityLogs,
} from '@/components/agenda/clientActions'
import type { ActivityLogItem } from '../types'
import { Icon, PeopleIcon, SearchIcon } from '../icons'
import { useLiveSync } from '../useLiveSync'
import { dateLocale, tr } from '@/components/agenda/i18n'

export function Logs({ initialLogs }: { initialLogs: ActivityLogItem[] }) {
  const [logs, setLogs] = useState(initialLogs)
  useLiveSync({
    enabled: true,
    onTick: async () => {
      const result = await getActivityLogs()
      if (result.success) {
        setLogs((current) =>
          JSON.stringify(current) === JSON.stringify(result.data) ? current : result.data,
        )
      }
    },
  })
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState<'all' | ActivityLogItem['action']>('all')
  const [workspaceFilter, setWorkspaceFilter] = useState('all')

  useEffect(() => {
    let active = true
    getActivityLogs().then((result) => {
      if (active && result.success) setLogs(result.data)
    })
    return () => {
      active = false
    }
  }, [])

  const allLogs: ActivityLogItem[] = logs
  const workspaces = Array.from(new Set(allLogs.map((log) => log.workspaceName))).sort((a, b) =>
    a.localeCompare(b, 'id'),
  )
  const visibleLogs = allLogs.filter((log) => {
    const term = search.trim().toLocaleLowerCase(dateLocale())
    const matchesSearch = `${log.actorName} ${log.detail} ${log.workspaceName} ${log.entityType}`
      .toLocaleLowerCase(dateLocale())
      .includes(term)
    return (
      matchesSearch &&
      (actionFilter === 'all' || log.action === actionFilter) &&
      (workspaceFilter === 'all' || log.workspaceName === workspaceFilter)
    )
  })
  const grouped = Object.entries(
    visibleLogs.reduce<Record<string, ActivityLogItem[]>>((groups, log) => {
      ;(groups[log.workspaceName] ||= []).push(log)
      return groups
    }, {}),
  )
  const style = {
    add: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    edit: 'bg-blue-50 text-blue-600 ring-blue-100',
    invite: 'bg-violet-50 text-violet-600 ring-violet-100',
    approve: 'bg-sky-50 text-[#0088CC] ring-sky-100',
    delete: 'bg-red-50 text-red-600 ring-red-100',
  }
  const labels = {
    add: 'menambahkan',
    edit: 'mengubah',
    invite: 'mengirim undangan',
    approve: 'menyetujui',
    delete: 'menghapus',
  }
  const activityIcon = (type: ActivityLogItem['action']) => {
    if (type === 'add')
      return (
        <Icon>
          <path d="M12 5v14M5 12h14" />
        </Icon>
      )
    if (type === 'edit')
      return (
        <Icon>
          <path d="m4 20 4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20ZM14 7l3 3" />
        </Icon>
      )
    if (type === 'delete')
      return (
        <Icon>
          <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" />
        </Icon>
      )
    if (type === 'invite') return <PeopleIcon />
    return (
      <Icon>
        <path d="m5 12 4 4L19 6" />
      </Icon>
    )
  }
  return (
    <main className="page-wrap">
      <header className="mb-7 flex items-start justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-[#0088CC]">
            {tr('Audit Log Sistem')}
          </p>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {tr('Riwayat Aktivitas')}
            </h1>
            <span className="text-slate-400" title={tr('Riwayat hanya dapat dilihat')}>
              <Icon className="h-5 w-5">
                <rect x="5" y="10" width="14" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </Icon>
            </span>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            {tr('Seluruh perubahan jadwal, grup, dan undangan tercatat otomatis dan tidak dapat diubah.')}
          </p>
        </div>
        <span className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-500 sm:flex">
          <Icon className="h-3.5 w-3.5">
            <rect x="5" y="10" width="14" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          </Icon>
          Read-only
        </span>
      </header>
      <div className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-[1fr_auto]">
        <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-400">
          <SearchIcon />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none"
            placeholder={tr('Cari pelaku, aktivitas, agenda, atau grup...')}
          />
        </label>
        <select
          value={workspaceFilter}
          onChange={(event) => setWorkspaceFilter(event.target.value)}
          className="input sm:min-w-52"
        >
          <option value="all">{tr('Semua workspace / grup')}</option>
          {workspaces.map((workspace) => (
            <option key={workspace} value={workspace}>
              {workspace}
            </option>
          ))}
        </select>
      </div>
      <div className="mb-5 flex gap-2 overflow-x-auto">
        {(
          [
            ['all', 'Semua'],
            ['add', 'Ditambahkan'],
            ['edit', 'Diubah'],
            ['invite', 'Undangan'],
            ['approve', 'Disetujui'],
            ['delete', 'Dihapus'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setActionFilter(value)}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold ${actionFilter === value ? 'bg-[#1E3A8A] text-white' : 'border border-slate-200 bg-white text-slate-500'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="space-y-5">
        {grouped.map(([workspace, entries]) => (
          <section
            key={workspace}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#0088CC]">
                  {tr('Workspace / Grup')}
                </p>
                <h2 className="mt-1 font-bold text-slate-900">{workspace}</h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-500">
                {entries.length} aktivitas
              </span>
            </div>
            {entries.map((log, index) => (
              <div
                key={`${log.id}-${log.createdAt}`}
                className="relative flex gap-4 pb-7 last:pb-0"
              >
                {index < entries.length - 1 && (
                  <span className="absolute left-[19px] top-10 h-[calc(100%-40px)] w-px bg-slate-200" />
                )}
                <div
                  className={`z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full ring-4 ring-white ${style[log.action]}`}
                >
                  {activityIcon(log.action)}
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex justify-between gap-3">
                    <p className="text-sm font-bold text-slate-800">
                      {log.actorName} {labels[log.action]}
                    </p>
                    <time className="shrink-0 text-xs text-slate-400">
                      {new Date(log.createdAt).toLocaleString(dateLocale(), {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </time>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
                    {log.detail}
                  </p>
                </div>
              </div>
            ))}
          </section>
        ))}
        {grouped.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Mascot />
            <p className="font-bold text-slate-700">{tr('Aktivitas tidak ditemukan')}</p>
            <p className="mt-1 text-sm text-slate-400">{tr('Ubah pencarian atau filter audit.')}</p>
          </div>
        )}
      </div>
    </main>
  )
}
