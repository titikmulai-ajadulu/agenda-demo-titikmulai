import { useState } from 'react'
import type { ScheduleItem } from './types'
import {
  AlertTriangleIcon,
  CheckIcon,
  ClockIcon,
  Icon,
  LocationIcon,
  TelegramIcon,
  XIcon,
} from './icons'
import { formatLongDate, todayKey } from './utils'
import { dayCount, isMultiDay, lastDate, rangeLabel } from './timeline'
import { tr } from '@/components/agenda/i18n'

export function ScheduleCard({
  item,
  me,
  canConfirm = true,
  onEdit,
  onDelete,
  onRespond,
  conflicts,
}: {
  item: ScheduleItem
  me: string
  /** Hanya pemilik grup (atau agenda pribadi) yang dapat menekan konfirmasi kehadiran */
  canConfirm?: boolean
  onEdit: (item: ScheduleItem) => void
  onDelete: (id: string | number) => void
  onRespond: (id: string | number, response: 'attending' | 'declined') => void
  conflicts?: ScheduleItem[]
}) {
  const rows = item.attendance ?? []
  const mine = rows.find((row) => row.profileKey === me)?.response
  const attending = rows.filter((row) => row.response === 'attending')
  const declined = rows.filter((row) => row.response === 'declined')
  const finished = lastDate(item) < todayKey()
  const notes = (item.notes ?? '').trim()
  const [notesOpen, setNotesOpen] = useState(false)
  // Catatan panjang dipotong 2 baris; tombol "Lihat detail" membuka isi lengkap.
  const longNotes = notes.length > 90 || notes.split('\n').length > 2
  return (
    <article className="event-card border-l-[#1E3A8A]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm font-bold text-[#1E3A8A]">
            <ClockIcon />
            {rangeLabel(item)} WIB
            {isMultiDay(item) && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                {dayCount(item)} hari
              </span>
            )}
          </div>
          <h3 className="text-xl font-bold text-slate-900">{item.title}</h3>
          <p className="mt-2 flex items-center gap-2 text-sm text-slate-500">
            <LocationIcon />
            {item.location}
          </p>
          <p className="mt-2 text-xs font-semibold text-slate-400">{formatLongDate(item.date)}
            {isMultiDay(item) && ` – ${formatLongDate(lastDate(item))}`}
          </p>
          {notes && (
            <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{tr('Catatan')}</p>
              <p
                className={`mt-0.5 whitespace-pre-line break-words text-xs leading-relaxed text-slate-600 ${longNotes && !notesOpen ? 'line-clamp-2' : ''}`}
              >
                {notes}
              </p>
              {longNotes && (
                <button
                  type="button"
                  onClick={() => setNotesOpen((open) => !open)}
                  aria-expanded={notesOpen}
                  className="mt-1 text-[11px] font-bold text-[#1E3A8A]"
                >
                  {notesOpen ? 'Sembunyikan catatan' : 'Lihat detail catatan'}
                </button>
              )}
            </div>
          )}
          {conflicts && conflicts.length > 0 && (
            <p className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
              <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Bentrok dengan:{' '}
                {conflicts
                  .map((other) => `${other.title} (${rangeLabel(other)}, ${other.leaderName})`)
                  .join('; ')}
              </span>
            </p>
          )}
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => onEdit(item)}
            className="grid h-9 w-9 place-items-center rounded-lg text-[#1E3A8A] hover:bg-blue-50"
            title={tr('Edit atau reschedule')}
          >
            <Icon className="h-4 w-4">
              <path d="m4 20 4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20ZM14 7l3 3" />
            </Icon>
          </button>
          <button
            onClick={() => onDelete(item.id)}
            className="grid h-9 w-9 place-items-center rounded-lg text-red-400 hover:bg-red-50"
            title={tr('Hapus jadwal')}
          >
            <Icon className="h-4 w-4">
              <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" />
            </Icon>
          </button>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <span className="badge bg-slate-100 text-slate-500">
          {item.status === 'confirmed'
            ? 'Hadir'
            : item.status === 'cancelled'
              ? 'Dibatalkan'
              : 'Menunggu Konfirmasi'}
        </span>
        <span className="badge bg-sky-50 text-[#0088CC]">
          <TelegramIcon className="h-3.5 w-3.5" />
          Pengingat:{' '}
          {item.reminder === 'custom'
            ? `${item.reminderAmount || ''} ${item.reminderUnit === 'hours' ? 'jam' : item.reminderUnit === 'seconds' ? 'detik' : 'menit'}`
            : item.reminder || '30m'}
        </span>
      </div>
      {!finished && canConfirm && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            onClick={() => onRespond(item.id, 'attending')}
            aria-pressed={mine === 'attending'}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${mine === 'attending' ? 'bg-emerald-600 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-emerald-50'}`}
          >
            <CheckIcon className="h-3.5 w-3.5" />
            {tr('Hadir')}
          </button>
          <button
            onClick={() => onRespond(item.id, 'declined')}
            aria-pressed={mine === 'declined'}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${mine === 'declined' ? 'bg-red-600 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-red-50'}`}
          >
            <XIcon className="h-3.5 w-3.5" />
            {tr('Tidak hadir')}
          </button>
          {!mine && <span className="text-[11px] font-semibold text-amber-600">{tr('Belum Anda konfirmasi')}</span>}
        </div>
      )}
      {rows.length > 0 && (
        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          {attending.length > 0 && (
            <span className="mr-3 text-emerald-700">
              Dikonfirmasi hadir oleh {attending.map((row) => row.name).join(', ')}
            </span>
          )}
          {declined.length > 0 && (
            <span className="text-red-600">
              Dikonfirmasi tidak hadir oleh {declined.map((row) => row.name).join(', ')}
            </span>
          )}
        </p>
      )}
      <div className="mt-5 border-t border-slate-100 pt-3 text-xs text-slate-400">
        Diinput oleh: <span className="font-semibold text-slate-600">{item.createdBy}</span>
      </div>
    </article>
  )
}
