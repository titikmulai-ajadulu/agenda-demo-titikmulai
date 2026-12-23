import type { ScheduleItem } from './types'
import { dateKey } from './dateKey'
import { addDaysKey, dayNumber, formatShortDate, spanOf } from '@/lib/time'

export const toMinutes = (time: string) => {
  const [hour, minute] = time.split(':').map(Number)
  return (hour || 0) * 60 + (minute || 0)
}

export const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

export const formatDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours && rest) return `${hours} jam ${rest} menit`
  return hours ? `${hours} jam` : `${rest} menit`
}

/** Jadwal yang dibatalkan tidak dihitung bentrok / mengisi waktu. */
export const isActive = (item: ScheduleItem) => item.status !== 'cancelled'

type Timed = { date?: string; endDate?: string | null; startTime: string; endTime: string }

/** Bentrok berdasarkan rentang waktu absolut (mendukung jadwal lintas hari). */
export const overlaps = (a: Timed, b: Timed) => {
  const x = spanOf({ date: a.date || '1970-01-01', ...a })
  const y = spanOf({ date: b.date || '1970-01-01', ...b })
  return x.start < y.end && y.start < x.end
}

/** Tanggal terakhir sebuah jadwal (sama dengan tanggal mulai bila tidak lintas hari). */
export const lastDate = (item: { date: string; endDate?: string | null }) =>
  dateKey(item.endDate || item.date)

export const isMultiDay = (item: { date: string; endDate?: string | null }) =>
  lastDate(item) > dateKey(item.date)

/** Jumlah hari yang dilewati jadwal (minimal 1). */
export const dayCount = (item: { date: string; endDate?: string | null }) =>
  dayNumber(lastDate(item)) - dayNumber(item.date) + 1

export const coversDate = (item: { date: string; endDate?: string | null }, key: string) =>
  key >= dateKey(item.date) && key <= lastDate(item)

/** Potongan jadwal pada satu tanggal: jam dipotong ke hari tersebut (00:00 / 24:00 di sisi yang berlanjut). */
export const segmentOn = (item: ScheduleItem, key: string): ScheduleItem =>
  isMultiDay(item)
    ? {
        ...item,
        date: key,
        endDate: null,
        startTime: key === dateKey(item.date) ? item.startTime : '00:00',
        endTime: key === lastDate(item) ? item.endTime : '24:00',
        continuesFrom: key > dateKey(item.date),
        continuesTo: key < lastDate(item),
      }
    : item

/** Semua jadwal yang berlangsung pada tanggal tersebut, sudah dipotong per hari. */
export const itemsOn = (items: ScheduleItem[], key: string) =>
  items.filter((item) => coversDate(item, key)).map((item) => segmentOn(item, key))

/** Potongan per hari untuk rentang tanggal tertentu (mis. satu bulan), diurutkan per hari. */
export function segmentsByDay(items: ScheduleItem[], from: string, to: string) {
  const days = new Map<string, ScheduleItem[]>()
  for (const item of items) {
    const first = dateKey(item.date) > from ? dateKey(item.date) : from
    const last = lastDate(item) < to ? lastDate(item) : to
    for (let key = first; key <= last; key = addDaysKey(key, 1)) {
      const list = days.get(key) ?? []
      list.push(segmentOn(item, key))
      days.set(key, list)
    }
  }
  return new Map([...days.entries()].sort(([a], [b]) => a.localeCompare(b)))
}

/** Label rentang waktu: "09:00–10:30" atau "Sel 23:00 → Rab 02:00 · 2 hari". */
export const rangeLabel = (item: ScheduleItem) =>
  isMultiDay(item)
    ? `${formatShortDate(item.date)} ${item.startTime} → ${formatShortDate(lastDate(item))} ${item.endTime}`
    : `${item.startTime}–${item.endTime}`

export { addDaysKey }

/**
 * Ruang lingkup bentrok: tiap grup berdiri sendiri, dan agenda pribadi terpisah dari grup.
 * Jadwal di grup berbeda (atau grup vs pribadi) boleh memakai jam yang sama.
 */
export const scopeKey = (item: {
  workspaceId?: string | number | null
  ownerProfileKey?: string | null
}) =>
  item.workspaceId
    ? `ws:${item.workspaceId}`
    : item.ownerProfileKey
      ? `personal:${item.ownerProfileKey}`
      : 'personal'

export type FreeSlot = { start: string; end: string; minutes: number }

/**
 * Jam kosong DI ANTARA kegiatan pada satu hari (kegiatan yang saling tumpang digabung).
 * Contoh: 07:00–08:00 dan 11:00–12:00 → kosong 08:00–11:00 (3 jam).
 */
export function freeSlots(items: ScheduleItem[], minMinutes = 30): FreeSlot[] {
  const merged: Array<[number, number]> = []
  const spans = items
    .filter(isActive)
    .map((item) => [toMinutes(item.startTime), toMinutes(item.endTime)] as [number, number])
    .sort((a, b) => a[0] - b[0])
  for (const [start, end] of spans) {
    const last = merged[merged.length - 1]
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else merged.push([start, end])
  }
  const slots: FreeSlot[] = []
  for (let index = 1; index < merged.length; index += 1) {
    const gap = merged[index][0] - merged[index - 1][1]
    if (gap >= minMinutes) {
      slots.push({ start: toTime(merged[index - 1][1]), end: toTime(merged[index][0]), minutes: gap })
    }
  }
  return slots
}

/** Peta id jadwal → daftar jadwal lain yang waktunya bertabrakan (ruang lingkup sama, termasuk lintas hari). */
export function findConflicts(all: ScheduleItem[]): Map<string, ScheduleItem[]> {
  const result = new Map<string, ScheduleItem[]>()
  const byScope = new Map<string, ScheduleItem[]>()
  for (const item of all.filter(isActive)) {
    const key = scopeKey(item)
    byScope.set(key, [...(byScope.get(key) ?? []), item])
  }
  for (const group of byScope.values()) {
    const items = group
      .map((item) => ({ item, span: spanOf(item) }))
      .sort((a, b) => a.span.start - b.span.start)
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        if (items[j].span.start >= items[i].span.end) break
        const a = String(items[i].item.id)
        const b = String(items[j].item.id)
        result.set(a, [...(result.get(a) ?? []), items[j].item])
        result.set(b, [...(result.get(b) ?? []), items[i].item])
      }
    }
  }
  return result
}

/**
 * Bentrok lintas jenis: jadwal grup vs jadwal Agenda Pribadi (dan sebaliknya).
 * Hanya peringatan (kuning) — jadwal tetap boleh disimpan.
 */
export function crossConflictsFor(
  candidate: {
    date: string
    endDate?: string | null
    startTime: string
    endTime: string
    excludeId?: string | number
    workspaceId?: string | number | null
  },
  all: ScheduleItem[],
) {
  if (!candidate.date || !candidate.startTime || !candidate.endTime) return []
  const own = spanOf(candidate)
  if (own.start >= own.end) return []
  const candidateIsGroup = Boolean(candidate.workspaceId)
  return all.filter(
    (item) =>
      isActive(item) &&
      Boolean(item.workspaceId) !== candidateIsGroup &&
      String(item.id) !== String(candidate.excludeId ?? '') &&
      overlaps(item, candidate),
  )
}

/** Jadwal yang bertabrakan dengan waktu kandidat (untuk peringatan saat mengisi form). */
export function conflictsFor(
  candidate: {
    date: string
    endDate?: string | null
    startTime: string
    endTime: string
    excludeId?: string | number
    /** Grup tujuan; kosong = agenda pribadi */
    workspaceId?: string | number | null
    /** Pemilik agenda pribadi tujuan (saya, atau pemilik agenda yang dibagikan) */
    ownerProfileKey?: string | null
  },
  all: ScheduleItem[],
) {
  if (!candidate.date || !candidate.startTime || !candidate.endTime) return []
  const own = spanOf(candidate)
  if (own.start >= own.end) return []
  return all.filter(
    (item) =>
      isActive(item) &&
      scopeKey(item) === scopeKey(candidate) &&
      String(item.id) !== String(candidate.excludeId ?? '') &&
      overlaps(item, candidate),
  )
}
