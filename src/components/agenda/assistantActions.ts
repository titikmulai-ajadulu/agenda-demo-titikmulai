import { parseWhen, pickCalendar, type CalendarOption, type When } from '@/lib/botSchedule'
import { addDaysKey, isActive, overlaps } from './timeline'
import { dateKey } from './dateKey'
import { dayNumber, timeWIB, todayKeyWIB } from '@/lib/time'
import type { ScheduleItem } from './types'

export type ManageKind = 'delete' | 'clear' | 'move'

export type ManageResult =
  | { ok: false; error: string }
  | { ok: true; kind: ManageKind; items: ScheduleItem[]; description: string; destination: When | null; calendarLabel: string }

const DELETE_RE = /^(?:tolong\s+|mohon\s+)?(?:hapus(?:kan)?|batalkan|batalin|cancel|buang|delete)\b/i
const CLEAR_RE = /\b(?:mengosongkan|kosongkan|kosongin|bebaskan|membebaskan)\b|\b(?:me)?reschedule\b|\bjadwal(?:kan)?\s+ulang\b|\bmenjadwal\s*ulang\b/i
const MOVE_RE = /^(?:tolong\s+|mohon\s+)?(?:pindah(?:kan)?|geser(?:kan)?|ubah\s+jadwal|ganti\s+jadwal|reschedule)\b/i

export const looksLikeManage = (text: string) =>
  !/\?/.test(text) && (DELETE_RE.test(text.trim()) || MOVE_RE.test(text.trim()) || CLEAR_RE.test(text))

const STOP = new Set([
  'jadwal', 'agenda', 'kegiatan', 'acara', 'saya', 'aku', 'yang', 'pada', 'di', 'untuk', 'itu', 'ini', 'dong', 'tolong', 'mohon',
  'semua', 'seluruh', 'dari', 'jam', 'pukul', 'sampai', 'hingga', 'ke', 'kalender', 'pribadi', 'hari', 'tanggal', 'dan', 'atau', 'saja',
  'dengan', 'mengosongkan', 'kosongkan', 'kosongin', 'bebaskan', 'hapus', 'hapuskan', 'batalkan', 'batalin', 'cancel', 'buang',
  'pindahkan', 'pindah', 'geser', 'gesarkan', 'reschedule', 'mereschedule', 'ulang', 'jadwalkan', 'menjadwal', 'ubah', 'ganti',
])

/** Cari jadwal yang dimaksud dari kalimat bebas. */
export function findTargets(
  raw: string,
  schedules: ScheduleItem[],
  calendars: CalendarOption[],
  activeCalendar: string,
  now = new Date(),
): ManageResult {
  const text0 = raw.replace(/\s+/g, ' ').trim()
  const kind: ManageKind = MOVE_RE.test(text0) ? 'move' : DELETE_RE.test(text0) ? 'delete' : 'clear'
  const today = todayKeyWIB(now)

  const picked = pickCalendar(text0, calendars)
  const allCalendars = /\b(?:semua|seluruh)\s+kalender\b/i.test(text0)
  const label = picked.calendar?.label ?? activeCalendar
  let text = picked.text.replace(/\b(?:semua|seluruh)\s+kalender\b/gi, ' ')

  // Pisahkan tujuan ("pindahkan rapat A ke besok jam 10") dari kata kunci.
  let destination: When | null = null
  if (kind === 'move') {
    const split = text.match(/^(.*?)\b(?:ke|menjadi|jadi|untuk)\s+((?:besok|lusa|hari ini|senin|selasa|rabu|kamis|jumat|sabtu|minggu|jam|pukul|setengah|\d).*)$/i)
    if (split) {
      destination = parseWhen(split[2], now)
      if (destination) text = split[1]
    }
  }

  // Jendela waktu & tanggal yang dicari
  const when = parseWhen(text, now)
  let rest = text
  if (when) {
    // buang kata tanggal/jam dari kata kunci
    rest = rest
      .replace(/\b(?:jam|pukul)\s*[\d.:]+(?:\s*(?:pagi|siang|sore|malam))?(?:\s*(?:-|–|sampai(?:\s+dengan)?|s\/d|sd|hingga)\s*(?:jam|pukul)?\s*[\d.:]+(?:\s*(?:pagi|siang|sore|malam))?)?/gi, ' ')
      .replace(/\b(?:setengah\s+\d{1,2}|\d{1,2}[.:]\d{2}|hari ini|besok|lusa|kemarin|senin|selasa|rabu|kamis|jumat|sabtu|minggu|ahad)\b(?:\s+(?:depan|ini))?/gi, ' ')
      .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{4})?\b/g, ' ')
  }
  const keywords = rest
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 1 && !STOP.has(word) && !/^\d+$/.test(word))

  const scope = schedules.filter((item) => isActive(item) && (allCalendars || item.leaderName === label))
  const windowStart = when?.start
  const windowEnd = when?.end ?? (when?.start ? undefined : undefined)
  const dayKey = when?.date ?? (windowStart ? today : undefined)

  if (!dayKey && !keywords.length) {
    return { ok: false, error: 'Sebutkan jadwal yang dimaksud, misalnya: "hapus rapat tim besok" atau "kosongkan hari ini jam 7 sampai 11".' }
  }

  const horizonEnd = addDaysKey(today, 60)
  const matched = scope.filter((item) => {
    const first = dateKey(item.date)
    const last = dateKey(item.endDate || item.date)
    if (dayKey) {
      if (!(first <= dayKey && last >= dayKey)) return false
    } else if (last < today || first > horizonEnd) return false
    if (windowStart && dayKey) {
      const wEnd = windowEnd ?? addMinutes(windowStart, 1)
      if (!overlaps(item, { date: dayKey, startTime: windowStart, endTime: wEnd > windowStart ? wEnd : '23:59' })) return false
    }
    if (keywords.length) {
      const hay = `${item.title} ${item.location}`.toLowerCase()
      if (!keywords.every((word) => hay.includes(word))) return false
    }
    return true
  })
  matched.sort((a, b) => `${dateKey(a.date)} ${a.startTime}`.localeCompare(`${dateKey(b.date)} ${b.startTime}`))

  if (!matched.length) return { ok: false, error: 'Tidak ada jadwal yang cocok di kalender ' + label + '. Coba sebut judul atau tanggalnya lebih lengkap.' }
  const description = [
    dayKey ? (dayKey === today ? 'hari ini' : dayKey) : '',
    windowStart ? `jam ${windowStart}${when?.end ? `–${when.end}` : ''}` : '',
    keywords.length ? `"${keywords.join(' ')}"` : '',
  ]
    .filter(Boolean)
    .join(' · ')
  return { ok: true, kind, items: matched.slice(0, 8), description, destination, calendarLabel: label }
}

function addMinutes(time: string, minutes: number) {
  const [h, m] = time.split(':').map(Number)
  const total = Math.min(23 * 60 + 59, h * 60 + m + minutes)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

const toMin = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))

export type MovePlan = { date: string; endDate: string | null; startTime: string; endTime: string }

/** Hitung jadwal baru dari tujuan waktu. Durasi asli dipertahankan bila hanya jam mulai yang disebut. */
export function planMove(item: ScheduleItem, when: When, now = new Date()): { ok: true; plan: MovePlan } | { ok: false; error: string } {
  const today = todayKeyWIB(now)
  const oldDate = dateKey(item.date)
  const spanDays = dayNumber(dateKey(item.endDate || item.date)) - dayNumber(oldDate)
  const date = when.date ?? oldDate
  const startTime = when.start ?? item.startTime
  let endTime = item.endTime
  let endDate: string | null = null
  if (when.end) endTime = when.end
  else if (when.start) {
    const duration = spanDays * 1440 + toMin(item.endTime) - toMin(item.startTime)
    const total = toMin(startTime) + Math.max(duration, 15)
    const extraDays = Math.floor(total / 1440)
    endTime = `${String(Math.floor((total % 1440) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
    endDate = extraDays > 0 ? addDaysKey(date, extraDays) : null
  } else if (spanDays > 0) endDate = addDaysKey(date, spanDays)
  if (when.end || !when.start) {
    if (!endDate && endTime <= startTime) endDate = addDaysKey(date, 1)
    if (when.end && !endDate && endTime <= startTime) endDate = addDaysKey(date, 1)
  }
  if (date < today) return { ok: false, error: 'Tanggal yang sudah lewat tidak dapat dipilih.' }
  if (date === today && startTime < timeWIB(now)) return { ok: false, error: 'Jam mulai sudah lewat. Pilih jam berikutnya.' }
  return { ok: true, plan: { date, endDate, startTime, endTime } }
}

export const describePlan = (plan: MovePlan) =>
  `${plan.date} ${plan.startTime}–${plan.endDate ? `${plan.endDate} ` : ''}${plan.endTime}`
