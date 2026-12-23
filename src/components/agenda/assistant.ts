import { addDaysKey, itemsOn, findConflicts, isActive, rangeLabel, toMinutes, toTime, formatDuration } from './timeline'
import type { ScheduleItem } from './types'
import { timeWIB, todayKeyWIB, toInstant } from '@/lib/time'
import { dateKey } from './dateKey'

/** Jam kerja yang dipakai untuk menghitung "jam kosong". */
const WORK_START = 8 * 60
const WORK_END = 17 * 60
const MIN_FREE = 30

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const MONTHS = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember']

const weekday = (key: string) => new Date(`${key}T12:00:00Z`).getUTCDay()
const dayLabel = (key: string, today: string) => {
  const prefix = key === today ? 'Hari ini' : key === addDaysKey(today, 1) ? 'Besok' : DAY_NAMES[weekday(key)]
  const [, month, day] = key.split('-')
  return `${prefix}, ${Number(day)} ${MONTHS[Number(month) - 1].replace(/^./, (m) => m.toUpperCase())}`
}

const line = (item: ScheduleItem) =>
  `• ${item.startTime}–${item.endTime} ${item.title}${item.location ? ` (${item.location})` : ''}${item.continuesFrom ? ' — lanjutan' : ''}`

function busyIntervals(all: ScheduleItem[], key: string) {
  const merged: Array<[number, number]> = []
  const spans = itemsOn(all.filter(isActive), key)
    .map((item) => [toMinutes(item.startTime), toMinutes(item.endTime)] as [number, number])
    .sort((a, b) => a[0] - b[0])
  for (const [start, end] of spans) {
    const last = merged[merged.length - 1]
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else merged.push([start, end])
  }
  return merged
}

/** Jam kosong dalam jam kerja pada satu hari (untuk hari ini: hanya yang masih akan datang). */
export function freeWindows(all: ScheduleItem[], key: string, now: { today: string; minutes: number }) {
  let from = WORK_START
  if (key === now.today) from = Math.max(from, Math.ceil(now.minutes / 15) * 15)
  const slots: Array<{ start: number; end: number }> = []
  let cursor = from
  for (const [start, end] of busyIntervals(all, key)) {
    if (end <= cursor) continue
    if (start > cursor) slots.push({ start: cursor, end: Math.min(start, WORK_END) })
    cursor = Math.max(cursor, end)
    if (cursor >= WORK_END) break
  }
  if (cursor < WORK_END) slots.push({ start: cursor, end: WORK_END })
  return slots.filter((slot) => slot.end - slot.start >= MIN_FREE)
}

type Range = { keys: string[]; label: string; explicit: boolean }

function parseRange(text: string, today: string): Range | null {
  const has = (re: RegExp) => re.test(text)
  const one = (key: string, label?: string): Range => ({ keys: [key], label: label || dayLabel(key, today), explicit: true })
  if (has(/\bhari ini\b|\bsekarang\b|\btoday\b/)) return one(today)
  if (has(/\blusa\b/)) return one(addDaysKey(today, 2))
  if (has(/\bbesok\b|\btomorrow\b/)) return one(addDaysKey(today, 1))
  const range = (from: string, days: number, label: string): Range => ({
    keys: Array.from({ length: days }, (_, i) => addDaysKey(from, i)),
    label,
    explicit: true,
  })
  if (has(/minggu depan|pekan depan|next week/)) {
    const toMonday = ((8 - weekday(today)) % 7) || 7
    return range(addDaysKey(today, toMonday), 7, 'Minggu depan')
  }
  if (has(/minggu ini|pekan ini|this week/)) {
    const toSunday = (7 - weekday(today)) % 7
    return range(today, toSunday + 1, 'Sisa minggu ini')
  }
  const days = text.match(/(\d{1,2})\s*hari\s*(ke\s*depan|kedepan|lagi|mendatang)/)
  if (days) return range(today, Math.min(14, Math.max(1, Number(days[1]))), `${Math.min(14, Number(days[1]))} hari ke depan`)
  const named = text.match(/\b(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|ahad)\b/)
  if (named) {
    const target = { senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6, minggu: 0, ahad: 0 }[named[1]]!
    return one(addDaysKey(today, (target - weekday(today) + 7) % 7))
  }
  const dm = text.match(new RegExp(`\\b(\\d{1,2})\\s+(${MONTHS.join('|')})(?:\\s+(\\d{4}))?`))
  if (dm) {
    const year = dm[3] || today.slice(0, 4)
    return one(`${year}-${String(MONTHS.indexOf(dm[2]) + 1).padStart(2, '0')}-${dm[1].padStart(2, '0')}`)
  }
  const slash = text.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?\b/)
  if (slash) {
    const year = slash[3] || today.slice(0, 4)
    return one(`${year}-${slash[2].padStart(2, '0')}-${slash[1].padStart(2, '0')}`)
  }
  return null
}

const HELP = [
  'Saya bisa membantu dengan:',
  '• Jam kosong — "jam kosong besok", "jam kosong hari Jumat"',
  '• Jadwal — "jadwal hari ini", "jadwal minggu ini"',
  '• Kapan lengang/penuh — "kapan paling lengang minggu ini?"',
  '• Kegiatan berikutnya dan jadwal yang bentrok',
  '• Tambah jadwal — "tambah Rapat besok 10:00-11:00 di Ruang A"',
  '• Cara memakai fitur AgendaIn — tanya "cara undang rekan", "cara hubungkan Telegram", dll.',
].join('\n')

const GUIDES: Array<{ re: RegExp; text: string }> = [
  { re: /(tambah|buat|bikin|input).*(jadwal|agenda|kegiatan)|cara.*jadwal/, text: 'Menambah jadwal: buka menu Jadwal, tekan "+ Tambah Jadwal" (atau klik jam kosong di Gantt), isi judul, tanggal, jam, dan lokasi, lalu Simpan. Untuk kegiatan lewat tengah malam atau beberapa hari, aktifkan "Jadwal lebih dari 1 hari".' },
  { re: /undang|invite|gabung|bergabung/, text: 'Mengundang rekan: buka Grup & Anggota → pilih grup → "Undang Rekan", lalu masukkan PIN 6 digit rekan atau bagikan tautan undangan. Rekan juga bisa bergabung lewat "Gabung Grup / Agenda" memakai kode atau tautan.' },
  { re: /telegram|bot|pin/, text: 'Menghubungkan Telegram: buka Profil → PIN Pengguna → Salin, lalu kirim "/start PIN" ke bot AgendaIn. PIN ada di Profil (Pengaturan Profil).' },
  { re: /notifikasi|pengingat|push|reminder/, text: 'Notifikasi di perangkat: buka Profil → tab Preferensi → "Perangkat & Notifikasi", lalu aktifkan. Pengingat jadwal juga dikirim lewat bot Telegram.' },
  { re: /rekap|laporan|pdf|excel|xlsx|unduh|ekspor|export/, text: 'Rekap: buka menu Rekap, pilih bulan/kalender, lalu unduh sebagai PDF atau Excel (Gantt + tabel).' },
  { re: /tema|gelap|terang|bahasa|font|teks|ukuran/, text: 'Tampilan: buka Profil → tab Preferensi untuk mengganti Bahasa, Ukuran Teks, dan Tema (terang/gelap/otomatis).' },
  { re: /foto|avatar/, text: 'Foto profil: buka Profil → "Tambah/Ganti Foto", atur posisi di pemotong bulat, lalu Simpan Perubahan. "Hapus Foto" juga tersedia.' },
  { re: /hadir|konfirmasi|kehadiran/, text: 'Konfirmasi kehadiran: pada kartu jadwal tekan Hadir atau Tidak hadir. Pembuat jadwal mendapat pemberitahuan.' },
  { re: /broadcast|pengumuman/, text: 'Pengumuman: di Grup & Anggota pilih grup, tekan "Pengumuman", tulis pesannya, dan kirim ke seluruh anggota.' },
  { re: /fitur|bisa apa|apa saja|bantuan|help|\bcara\b|panduan/, text: HELP },
]

export const NOT_UNDERSTOOD =
  'Maaf, saya belum paham pertanyaan itu. Coba tanya soal jam kosong, jadwal, kegiatan berikutnya, jadwal bentrok, atau cara memakai fitur AgendaIn. Pilih juga salah satu pertanyaan cepat.'

export const HELP_TEXT = HELP

export type AssistantAnswer = { text: string } | null

/** Jawaban berbasis data jadwal pengguna (tanpa AI). Mengembalikan null bila pertanyaan tidak dikenali. */
export function answerLocally(rawText: string, schedules: ScheduleItem[], now = new Date()): AssistantAnswer {
  const text = rawText.toLowerCase().replace(/\s+/g, ' ').trim()
  if (!text) return null
  const today = todayKeyWIB(now)
  const clock = timeWIB(now)
  const nowInfo = { today, minutes: toMinutes(clock) }
  const active = schedules.filter(isActive)
  const range = parseRange(text, today)

  if (/^(halo|hai|hi|hello|selamat (pagi|siang|sore|malam))\b/.test(text)) {
    return { text: 'Halo! Ada yang bisa saya bantu soal jadwal Anda? Coba tanya "jam kosong hari ini" atau "jadwal besok".' }
  }
  if (/terima kasih|makasih|thanks|thank you/.test(text)) return { text: 'Sama-sama! Kabari saya kalau butuh yang lain.' }

  // Panduan fitur diperiksa dulu agar "cara tambah jadwal" tidak dianggap pertanyaan jadwal.
  if (!/jam kosong|waktu kosong|lowong|lengang|longgar|bentrok|jadwal (hari|besok|lusa|minggu|saya)/.test(text)) {
    const guide = GUIDES.find((entry) => entry.re.test(text))
    if (guide) return { text: guide.text }
  }

  if (/bentrok|tabrakan|konflik|bersinggungan/.test(text)) {
    const horizon = addDaysKey(today, 14)
    const upcoming = active.filter((item) => dateKey(item.date) >= today && dateKey(item.date) <= horizon)
    const map = findConflicts(upcoming)
    const seen = new Set<string>()
    const rows: string[] = []
    for (const [id, others] of map) {
      const a = upcoming.find((item) => String(item.id) === String(id))
      if (!a) continue
      for (const b of others) {
        const pair = [String(a.id), String(b.id)].sort().join('|')
        if (seen.has(pair)) continue
        seen.add(pair)
        rows.push(`• ${dayLabel(dateKey(a.date), today)}: "${a.title}" (${a.startTime}–${a.endTime}) bentrok dengan "${b.title}" (${b.startTime}–${b.endTime})`)
      }
    }
    return {
      text: rows.length
        ? `Ada ${rows.length} jadwal bentrok dalam 14 hari ke depan:\n${rows.slice(0, 8).join('\n')}${rows.length > 8 ? `\n…dan ${rows.length - 8} lainnya` : ''}`
        : 'Tidak ada jadwal yang bentrok dalam 14 hari ke depan.',
    }
  }

  if (/(selanjutnya|berikutnya|berikut|next|sebentar lagi|terdekat)/.test(text) && /(jadwal|agenda|kegiatan|rapat|acara)/.test(text)) {
    const startMs = (item: ScheduleItem) => toInstant(dateKey(item.date), item.startTime).getTime()
    const next = active
      .filter((item) => startMs(item) >= now.getTime())
      .sort((a, b) => startMs(a) - startMs(b))[0]
    if (!next) return { text: 'Belum ada kegiatan mendatang di jadwal Anda.' }
    const item = next
    return { text: `Kegiatan berikutnya:\n${dayLabel(dateKey(item.date), today)}\n• ${rangeLabel(item)} ${item.title}${item.location ? ` (${item.location})` : ''}` }
  }

  if (/jam kosong|waktu kosong|lowong|longgar|free|kosong/.test(text) && !/kapan|paling/.test(text)) {
    const r = range || { keys: [today], label: dayLabel(today, today), explicit: false }
    const parts: string[] = []
    for (const key of r.keys) {
      const slots = freeWindows(schedules, key, nowInfo)
      const body = slots.length
        ? slots.map((s) => `• ${toTime(s.start)}–${toTime(s.end)} (${formatDuration(s.end - s.start)})`).join('\n')
        : '• Tidak ada jam kosong dalam jam kerja'
      parts.push(`${dayLabel(key, today)}\n${body}`)
    }
    return { text: `Jam kosong (jam kerja 08.00–17.00, semua kalender Anda):\n\n${parts.join('\n\n')}` }
  }

  if (/kapan|paling (lengang|kosong|longgar|sepi|padat|penuh|sibuk)|lengang|penuh|padat|sibuk|senggang/.test(text)) {
    const r = range && range.keys.length > 1 ? range : { keys: Array.from({ length: 7 }, (_, i) => addDaysKey(today, i)), label: '7 hari ke depan', explicit: false }
    const rows = r.keys.map((key) => {
      const busy = busyIntervals(schedules, key).reduce((sum, [s, e]) => sum + Math.max(0, Math.min(e, WORK_END) - Math.max(s, WORK_START)), 0)
      const count = itemsOn(active, key).length
      return { key, busy, count }
    })
    const sorted = [...rows].sort((a, b) => a.busy - b.busy)
    const status = (busy: number, count: number) =>
      count === 0 ? 'kosong' : busy >= (WORK_END - WORK_START) * 0.8 ? 'penuh' : busy >= (WORK_END - WORK_START) * 0.5 ? 'padat' : 'masih longgar'
    const list = rows.map((row) => `• ${dayLabel(row.key, today)}: ${status(row.busy, row.count)}${row.count ? ` (${row.count} kegiatan)` : ''}`).join('\n')
    const best = sorted[0]
    const worst = sorted[sorted.length - 1]
    return {
      text: `${r.label}:\n${list}\n\nPaling lengang: ${dayLabel(best.key, today)}.${worst.busy > 0 ? `\nPaling padat: ${dayLabel(worst.key, today)}.` : ''}`,
    }
  }

  if (/jadwal|agenda|kegiatan|acara|rapat|ada apa/.test(text)) {
    const r = range || { keys: [today], label: dayLabel(today, today), explicit: false }
    const parts: string[] = []
    let total = 0
    for (const key of r.keys) {
      const items = itemsOn(active, key).sort((a, b) => a.startTime.localeCompare(b.startTime))
      total += items.length
      if (items.length || r.keys.length === 1) parts.push(`${dayLabel(key, today)}\n${items.length ? items.map(line).join('\n') : '• Tidak ada kegiatan'}`)
    }
    if (!total && r.keys.length > 1) return { text: `Tidak ada kegiatan pada ${r.label.toLowerCase()}.` }
    return { text: `${parts.join('\n\n')}` }
  }

  const guide = GUIDES.find((entry) => entry.re.test(text))
  if (guide) return { text: guide.text }
  return null
}

export const QUICK_REPLIES = [
  'Jam kosong hari ini',
  'Jadwal hari ini',
  'Jadwal besok',
  'Kapan paling lengang minggu ini?',
  'Kegiatan berikutnya',
  'Ada yang bentrok?',
  'Apa saja fitur AgendaIn?',
  'Tambah jadwal',
]
