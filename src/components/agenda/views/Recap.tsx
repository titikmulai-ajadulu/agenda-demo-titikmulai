import { useEffect, useMemo, useState } from 'react'
import { getScheduleRange } from '@/components/agenda/clientActions'
import type { ScheduleItem } from '../types'
import { TimelineChart, type TimelineRow } from '../TimelineChart'
import { dayCount, findConflicts, isMultiDay, lastDate, rangeLabel, segmentsByDay } from '../timeline'
import { dateKey, formatLongDate, statusLabel, todayKey } from '../utils'
import { buildPdf, buildXlsx } from '../rekapExport'
import { AlertTriangleIcon } from '../icons'
import { dateLocale, tr } from '@/components/agenda/i18n'

const statusBadge: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700',
  confirmed: 'bg-emerald-50 text-emerald-700',
  cancelled: 'bg-red-50 text-red-600',
}

const rowLabel = (key: string) =>
  new Date(`${key}T12:00:00`).toLocaleDateString(dateLocale(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })

export function Recap() {
  const [month, setMonth] = useState(todayKey().slice(0, 7))
  const [calendar, setCalendar] = useState('all')
  const [items, setItems] = useState<ScheduleItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const [year, mon] = month.split('-').map(Number)
    const last = new Date(year, mon, 0).getDate()
    getScheduleRange(`${month}-01`, `${month}-${String(last).padStart(2, '0')}`).then((range) => {
      if (!active) return
      if (range.success) {
        setItems(range.data)
        setError('')
      } else setError(range.error)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [month])

  const calendars = Array.from(new Set(items.map((item) => item.leaderName))).sort()
  const shown = items.filter((item) => calendar === 'all' || item.leaderName === calendar)
  // Bentrok dihitung dari semua kalender agar tidak ada yang terlewat.
  const conflicts = useMemo(() => findConflicts(items), [items])
  const conflictIds = useMemo(() => new Set(conflicts.keys()), [conflicts])
  const conflictCount = shown.filter((item) => conflictIds.has(String(item.id))).length

  const count = (status: string) =>
    shown.filter((item) => (item.status || 'pending') === status).length
  const stats = [
    ['Total Kegiatan', shown.length, 'text-slate-900'],
    ['Hadir', count('confirmed'), 'text-emerald-600'],
    ['Menunggu', count('pending'), 'text-amber-600'],
    ['Dibatalkan', count('cancelled'), 'text-red-600'],
  ] as const

  const [year, mon] = month.split('-').map(Number)
  const monthEnd = `${month}-${String(new Date(year, mon, 0).getDate()).padStart(2, '0')}`
  // Jadwal lintas hari dipotong per hari agar tampil di setiap baris tanggalnya.
  const rows: TimelineRow[] = Array.from(segmentsByDay(shown, `${month}-01`, monthEnd).entries()).map(
    ([key, dayItems]) => ({
      key,
      label: rowLabel(key),
      sublabel: `${dayItems.length} kegiatan`,
      items: dayItems,
    }),
  )

  const [exporting, setExporting] = useState<'pdf' | 'xlsx' | null>(null)
  const [exportError, setExportError] = useState('')
  const download = async (format: 'pdf' | 'xlsx') => {
    if (exporting || !shown.length) return
    setExporting(format)
    setExportError('')
    try {
      const data = {
        month,
        calendar: calendar === 'all' ? 'Semua kalender' : calendar,
        items: shown,
        conflictIds,
      }
      const buffer = format === 'pdf' ? await buildPdf(data) : await buildXlsx(data)
      const type =
        format === 'pdf'
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([buffer], { type }))
      link.download = `rekap-jadwal-${month}.${format}`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    } catch (caught) {
      console.error('export rekap', caught)
      setExportError('Berkas gagal dibuat. Coba lagi.')
    } finally {
      setExporting(null)
    }
  }

  return (
    <main className="page-wrap">
      <header className="mb-5 sm:mb-7">
        <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-[#0088CC]">{tr('Laporan')}</p>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-3xl">{tr('Rekap Jadwal')}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {tr('Diagram Gantt kegiatan per hari, lengkap dengan jam kosong dan jadwal yang bertabrakan. Unduh sebagai PDF atau Excel.')}
        </p>
      </header>
      <div className="mb-5 grid w-full min-w-0 gap-3 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <label className="field-label min-w-0">
          {tr('Bulan')}
          <input
            type="month"
            value={month}
            onChange={(event) => {
              if (!event.target.value) return
              setLoading(true)
              setMonth(event.target.value)
            }}
            className="input mt-2 block min-w-0 max-w-full appearance-none"
          />
        </label>
        <label className="field-label min-w-0">
          {tr('Kalender')}
          <select
            value={calendar}
            onChange={(event) => setCalendar(event.target.value)}
            className="input mt-2 block min-w-0 max-w-full"
          >
            <option value="all">{tr('Semua kalender')}</option>
            {calendars.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2 self-end sm:flex">
          <button
            onClick={() => download('pdf')}
            disabled={!shown.length || exporting !== null}
            className="primary-button min-w-0 justify-center px-3 py-3 disabled:opacity-50"
          >
            {exporting === 'pdf' ? 'Membuat…' : 'Unduh PDF'}
          </button>
          <button
            onClick={() => download('xlsx')}
            disabled={!shown.length || exporting !== null}
            className="primary-button min-w-0 justify-center px-3 py-3 disabled:opacity-50"
          >
            {exporting === 'xlsx' ? 'Membuat…' : 'Unduh Excel'}
          </button>
        </div>
      </div>
      {(error || exportError) && (
        <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{error || exportError}</p>
      )}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([label, value, color]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
            <p className={`mt-2 text-3xl font-bold ${color}`}>{loading ? '–' : value}</p>
          </div>
        ))}
      </div>
      {!loading && conflictCount > 0 && (
        <p className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          {conflictCount} kegiatan memiliki waktu yang bertabrakan (ditandai cincin merah).
        </p>
      )}
      <section className="mb-5">
        <h2 className="mb-3 text-sm font-bold text-slate-800">{tr('Diagram Gantt')}</h2>
        {loading ? (
          <p className="rounded-2xl border border-slate-200 bg-white px-5 py-10 text-center text-sm text-slate-400">
            Memuat…
          </p>
        ) : (
          <TimelineChart rows={rows} conflictIds={conflictIds} />
        )}
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-bold text-slate-800 sm:px-5">
          {tr('Daftar kegiatan')}
        </h2>
        {!loading && shown.length === 0 && (
          <p className="px-5 py-10 text-center text-sm text-slate-400">
            {tr('Tidak ada kegiatan pada bulan ini.')}
          </p>
        )}
        <ul className="divide-y divide-slate-100">
          {shown.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-bold text-slate-800">{item.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatLongDate(dateKey(item.date))} · {rangeLabel(item)}
                  {isMultiDay(item) && (
                    <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                      {dayCount(item)} hari · s.d. {formatLongDate(lastDate(item))}
                    </span>
                  )}
                </p>
                <p className="mt-0.5 break-words text-xs text-slate-500">
                  Tempat: {item.location}
                </p>
                <p className="mt-0.5 break-words text-[11px] text-slate-400">
                  {item.leaderName} · diinput {item.createdBy}
                </p>
              </div>
              <span
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold ${statusBadge[item.status || 'pending'] || 'bg-slate-100 text-slate-600'}`}
              >
                {statusLabel[item.status || 'pending'] || item.status}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
