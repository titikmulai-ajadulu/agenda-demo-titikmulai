/** Seluruh logika tanggal aplikasi memakai WIB (Asia/Jakarta, UTC+7). */
export const APP_TZ = 'Asia/Jakarta'
const WIB_OFFSET = '+07:00'

export function todayKeyWIB(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: APP_TZ }).format(now) // YYYY-MM-DD
}

export function timeWIB(now = new Date()) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now) // HH:MM
}

export function toInstant(dateKey: string, time: string) {
  return new Date(`${dateKey}T${time}:00${WIB_OFFSET}`)
}

export function reminderLeadMs(
  reminder?: string | null,
  amount?: number | null,
  unit?: string | null,
) {
  if (reminder === '15m') return 15 * 60_000
  if (reminder === '1h') return 60 * 60_000
  if (reminder === 'custom' && amount) {
    const factor = unit === 'seconds' ? 1_000 : unit === 'hours' ? 3_600_000 : 60_000
    return amount * factor
  }
  return 30 * 60_000
}

export function formatWIB(dateKey: string, time: string) {
  return `${new Intl.DateTimeFormat('id-ID', {
    timeZone: APP_TZ,
    dateStyle: 'full',
  }).format(toInstant(dateKey, time))} pukul ${time} WIB`
}

/** Nomor hari (UTC) dari kunci tanggal YYYY-MM-DD — dasar hitung rentang lintas hari. */
export const dayNumber = (key: string) => Math.floor(Date.parse(`${key.slice(0, 10)}T00:00:00Z`) / 86_400_000)

/** Geser kunci tanggal YYYY-MM-DD sebanyak n hari. */
export function addDaysKey(key: string, days: number) {
  return new Date(Date.parse(`${key.slice(0, 10)}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10)
}

const clockMinutes = (time: string) => {
  const [hour, minute] = time.split(':').map(Number)
  return (hour || 0) * 60 + (minute || 0)
}

/**
 * Rentang jadwal dalam menit absolut (hari ke-N × 1440 + jam).
 * `endDate` kosong = selesai di tanggal yang sama.
 */
export function spanOf(item: {
  date: string
  endDate?: string | null
  startTime: string
  endTime: string
}) {
  return {
    start: dayNumber(item.date) * 1440 + clockMinutes(item.startTime),
    end: dayNumber(item.endDate || item.date) * 1440 + clockMinutes(item.endTime),
  }
}

/** Batas jumlah hari untuk satu jadwal. */
export const MAX_SCHEDULE_DAYS = 31

/** "Kamis, 18 Des" — label singkat tanggal. */
export function formatShortDate(key: string) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${key.slice(0, 10)}T12:00:00Z`))
}

/** Teks jam selesai untuk notifikasi: "02:00" atau "Kam, 18 Des 02:00". */
export function endLabel(item: { date: string; endDate?: string | null; endTime: string }) {
  return item.endDate && item.endDate.slice(0, 10) !== item.date.slice(0, 10)
    ? `${formatShortDate(item.endDate)} ${item.endTime}`
    : item.endTime
}
