import type { ScheduleItem } from './types'
import { dateKey } from './utils'
import { formatDuration, freeSlots, isActive, toMinutes } from './timeline'
import { AlertTriangleIcon } from './icons'
import { tr } from '@/components/agenda/i18n'

export type TimelineRow = {
  key: string
  label: string
  sublabel?: string
  items: ScheduleItem[]
}

const barStyle = (item: ScheduleItem) =>
  item.status === 'cancelled'
    ? 'bg-slate-200 text-slate-500 line-through'
    : item.status === 'confirmed'
      ? 'bg-emerald-600 text-white'
      : 'bg-[#1E3A8A] text-white'

/** Susun kegiatan yang saling tumpang ke jalur (lane) berbeda agar tidak menutupi. */
function assignLanes(items: ScheduleItem[]) {
  const ordered = [...items].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
  const laneEnds: number[] = []
  const placed = ordered.map((item) => {
    const start = toMinutes(item.startTime)
    let lane = laneEnds.findIndex((end) => end <= start)
    if (lane === -1) lane = laneEnds.length
    laneEnds[lane] = toMinutes(item.endTime)
    return { item, lane }
  })
  return { placed, lanes: Math.max(1, laneEnds.length) }
}

/**
 * Diagram Gantt jadwal: sumbu = jam, setiap baris = satu hari (atau satu kalender).
 * Batang = kegiatan, area hijau putus-putus = jam kosong, cincin merah = bentrok.
 */
export function TimelineChart({
  rows,
  conflictIds,
  minHour = 7,
  maxHour = 17,
}: {
  rows: TimelineRow[]
  conflictIds?: Set<string>
  minHour?: number
  maxHour?: number
}) {
  const all = rows.flatMap((row) => row.items)
  const startHour = Math.max(
    0,
    Math.min(minHour, ...all.map((item) => Math.floor(toMinutes(item.startTime) / 60))),
  )
  const endHour = Math.min(
    24,
    Math.max(maxHour, ...all.map((item) => Math.ceil(toMinutes(item.endTime) / 60))),
  )
  const total = Math.max(60, (endHour - startHour) * 60)
  const hours = Array.from({ length: endHour - startHour + 1 }, (_, index) => startHour + index)
  const pct = (minutes: number) => `${((minutes - startHour * 60) / total) * 100}%`
  const LABEL = 'w-24 shrink-0 sm:w-32'

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto overscroll-x-contain">
      <div className="min-w-[680px]">
        <div className="flex border-b border-slate-100 bg-slate-50/70">
          <div className={`${LABEL} sticky left-0 z-10 bg-slate-50 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400`}>
            Jam
          </div>
          <div className="relative h-8 flex-1">
            {hours.map((hour) => (
              <span
                key={hour}
                className="absolute top-2 -translate-x-1/2 text-[10px] font-semibold text-slate-400"
                style={{ left: pct(hour * 60) }}
              >
                {String(hour).padStart(2, '0')}
              </span>
            ))}
          </div>
        </div>
        {rows.map((row) => {
          const { placed, lanes } = assignLanes(row.items)
          const free = freeSlots(row.items)
          const hasConflict = row.items.some((item) => conflictIds?.has(String(item.id)))
          return (
            <div key={row.key} className="flex border-b border-slate-100 last:border-0">
              <div className={`${LABEL} sticky left-0 z-10 bg-white px-3 py-3`}>
                <p className="text-xs font-bold text-slate-700">{row.label}</p>
                {row.sublabel && <p className="text-[10px] text-slate-400">{row.sublabel}</p>}
                {hasConflict && (
                  <p className="mt-1 flex items-center gap-1 text-[10px] font-bold text-red-600">
                    <AlertTriangleIcon className="h-3 w-3" /> Bentrok
                  </p>
                )}
              </div>
              <div className="relative flex-1" style={{ height: lanes * 34 + 12 }}>
                {hours.map((hour) => (
                  <span
                    key={hour}
                    className="absolute inset-y-0 w-px bg-slate-100"
                    style={{ left: pct(hour * 60) }}
                  />
                ))}
                {free.map((slot) => {
                  const wide = ((slot.minutes / total) * 100) > 11
                  return (
                    <span
                      key={`${slot.start}-${slot.end}`}
                      title={`Kosong ${slot.start}–${slot.end} (${formatDuration(slot.minutes)})`}
                      className="absolute inset-y-1 grid place-items-center rounded-md border border-dashed border-emerald-300 bg-emerald-50/80 text-[10px] font-bold text-emerald-700"
                      style={{
                        left: pct(toMinutes(slot.start)),
                        width: `${(slot.minutes / total) * 100}%`,
                      }}
                    >
                      {wide ? `Kosong ${formatDuration(slot.minutes)}` : ''}
                    </span>
                  )
                })}
                {placed.map(({ item, lane }) => {
                  const start = toMinutes(item.startTime)
                  const end = toMinutes(item.endTime)
                  return (
                    <span
                      key={item.id}
                      title={`${item.title}\n${dateKey(item.date)} · ${item.startTime}–${item.endTime}\n${item.location}\n${item.leaderName}`}
                      className={`absolute flex items-center overflow-hidden rounded-lg px-2 text-[11px] font-bold shadow-sm ${barStyle(item)} ${conflictIds?.has(String(item.id)) && isActive(item) ? 'ring-2 ring-red-500 ring-offset-1' : ''}`}
                      style={{
                        left: pct(start),
                        width: `max(${((end - start) / total) * 100}%, 28px)`,
                        top: 6 + lane * 34,
                        height: 28,
                      }}
                    >
                      <span className="truncate">
                        {item.continuesFrom ? '‹' : item.startTime} {item.title}
                        {item.continuesTo ? ' ›' : ''}
                      </span>
                    </span>
                  )
                })}
              </div>
            </div>
          )
        })}
        {rows.length === 0 && (
          <p className="px-5 py-10 text-center text-sm text-slate-400">
            {tr('Tidak ada kegiatan untuk ditampilkan.')}
          </p>
        )}
      </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[10px] font-semibold text-slate-500">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-4 rounded bg-[#1E3A8A]" /> Menunggu konfirmasi</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-4 rounded bg-emerald-600" /> Hadir</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-4 rounded bg-slate-300" /> Dibatalkan</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-4 rounded border border-dashed border-emerald-400 bg-emerald-50" /> Jam kosong</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-4 rounded ring-2 ring-red-500" /> Bentrok</span>
      </div>
    </div>
  )
}
