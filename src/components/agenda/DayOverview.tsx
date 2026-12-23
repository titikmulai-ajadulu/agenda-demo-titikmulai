import type { ScheduleItem } from './types'
import { TimelineChart } from './TimelineChart'
import { formatDuration, freeSlots, isActive } from './timeline'
import { AlertTriangleIcon } from './icons'
import { tr } from '@/components/agenda/i18n'

/** Ringkasan satu hari: diagram jam, jam kosong di antara kegiatan, dan peringatan bentrok. */
export function DayOverview({
  items,
  conflicts,
}: {
  /** Seluruh jadwal pengguna (semua kalender) pada tanggal terpilih */
  items: ScheduleItem[]
  conflicts: Map<string, ScheduleItem[]>
}) {
  const active = items.filter(isActive)
  if (active.length === 0) return null
  const slots = freeSlots(items)
  const conflictIds = new Set(items.filter((item) => conflicts.has(String(item.id))).map((item) => String(item.id)))
  return (
    <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-800">Ringkasan jam (semua kalender Anda)</h3>
        {conflictIds.size > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-[11px] font-bold text-red-600">
            <AlertTriangleIcon className="h-3 w-3" /> {conflictIds.size} kegiatan bentrok
          </span>
        )}
      </div>
      <TimelineChart
        rows={[{ key: 'day', label: 'Hari ini', sublabel: `${active.length} kegiatan`, items }]}
        conflictIds={conflictIds}
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-500">{tr('Jam kosong:')}</span>
        {slots.length === 0 ? (
          <span className="text-xs text-slate-400">tidak ada jeda ≥ 30 menit di antara kegiatan</span>
        ) : (
          slots.map((slot) => (
            <span
              key={`${slot.start}-${slot.end}`}
              className="rounded-full border border-dashed border-emerald-300 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700"
            >
              {slot.start}–{slot.end} · {formatDuration(slot.minutes)}
            </span>
          ))
        )}
      </div>
    </section>
  )
}
