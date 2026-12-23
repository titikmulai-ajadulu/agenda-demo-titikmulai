import { addDaysKey, dayNumber, timeWIB, todayKeyWIB } from '@/lib/time'

const MONTHS = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember']
const DAYS: Record<string, number> = { minggu: 0, ahad: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6 }
const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const weekday = (key: string) => new Date(`${key}T12:00:00Z`).getUTCDay()

export const ADD_USAGE = [
  'Cara menambah jadwal lewat bot:',
  '',
  '/tambah Rapat tim besok 10:00-11:00 di Ruang A',
  '/tambah Konsultasi Jumat 13.30-14.30',
  '/tambah Ibadah 25 Desember 08:00-09:30 @Gereja',
  'atau cukup kalimat biasa: rapat jam 7 pagi sampai setengah 8 pagi di gedung E memakai baju batik',
  '',
  'Tanggal: hari ini, besok, lusa, nama hari, 25/12, atau 25 Desember.',
  'Jam: 10:00-11:00, jam 7 pagi, setengah 8, jam 3 sore (tanpa jam selesai = 1 jam). Lokasi: setelah "di" atau "@". Catatan: tulis setelah kata "memakai/bawa/catatan".',
  'Jadwal disimpan setelah Anda menekan tombol Simpan.',
].join('\n')

export type CalendarOption = {
  label: string
  kind: 'personal' | 'group' | 'shared'
  workspaceId?: string
  ownerProfileKey?: string
}

const escapeRe = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Cari sebutan kalender di kalimat ("di kalender saya", "di grup Dinas") dan keluarkan dari teks. */
export function pickCalendar(text: string, calendars: CalendarOption[]): { calendar: CalendarOption | null; text: string } {
  const personal = calendars.find((c) => c.kind === 'personal') || null
  const lead = '(?:\\b(?:di|ke|pada|untuk|masuk(?:kan)?\\s+ke|ke\\s+dalam)\\s+)?'
  const marker = '(?:(?:kalender|grup|agenda|workspace)\\s*[:\\-]?\\s*)'
  // Kandidat: nama lengkap, lalu awalan nama (mis. "Dinas" untuk "Dinas FT"), nama terpanjang lebih dulu.
  const candidates: Array<{ option: CalendarOption; phrase: string }> = []
  for (const option of calendars) {
    const words = option.label.trim().split(/\s+/)
    for (let n = words.length; n >= 1; n -= 1) {
      const phrase = words.slice(0, n).join(' ')
      if (n < words.length && phrase.length < 3) continue
      candidates.push({ option, phrase })
    }
  }
  candidates.sort((x, y) => y.phrase.length - x.phrase.length)
  for (const { option, phrase } of candidates) {
    // Dengan kata penanda ("kalender/grup/agenda X"): cocok untuk nama lengkap maupun awalan.
    const isFull = phrase === option.label.trim()
    const strongMarker = '(?:(?:kalender|grup|workspace)\\s*[:\\-]?\\s*)'
    const withMarker = new RegExp(`${lead}\\b${isFull ? marker : strongMarker}+${escapeRe(phrase)}(?![\\w])`, 'i')
    const m = text.match(withMarker)
    if (m) return { calendar: option, text: text.replace(m[0], ' ') }
  }
  // Tanpa kata penanda hanya diterima bila nama lengkap didahului "di/ke/untuk" ("di ORANG SIBUK").
  for (const option of [...calendars].sort((x, y) => y.label.length - x.label.length)) {
    if (option.kind === 'personal') continue
    const bare = new RegExp(`\\b(?:di|ke|untuk|pada)\\s+${escapeRe(option.label.trim())}(?![\\w])`, 'i')
    const m = text.match(bare)
    if (m) return { calendar: option, text: text.replace(m[0], ' ') }
  }
  const mine = text.match(/(?:\b(?:di|ke|pada|untuk)\s+)?\b(?:kalender|agenda)\s*[:\-]?\s*(?:saya|pribadi|sendiri|ku)\b|\b(?:di|ke)\s+pribadi\b|\bpribadi\s+saya\b/i)
  if (mine) return { calendar: personal, text: text.replace(mine[0], ' ') }
  return { calendar: null, text }
}

export type DraftSchedule = {
  title: string
  date: string
  endDate: string | null
  startTime: string
  endTime: string
  location: string
  notes?: string
}

const pad = (n: number) => String(n).padStart(2, '0')
const validDay = (key: string) => /^\d{4}-\d{2}-\d{2}$/.test(key) && !Number.isNaN(Date.parse(key)) && new Date(`${key}T00:00:00Z`).toISOString().slice(0, 10) === key
const hhmm = (h: number, m: number) => (h >= 0 && h <= 23 && m >= 0 && m <= 59 ? `${pad(h)}:${pad(m)}` : null)

const WEEKDAY_RE = new RegExp(
  `(?:\\b(?:besok|lusa|hari)\\s+)?\\b(${Object.keys(DAYS).join('|').replace('minggu', 'minggu(?!\\s+(?:depan|ini|lalu))')})\\b(?:\\s+(depan|ini))?`,
  'i',
)
const mondayStart = (key: string) => dayNumber(key) - ((weekday(key) + 6) % 7)

function takeDate(input: string, today: string): { key: string; rest: string } | null {
  // Nama hari didahulukan: "besok senin" = hari Senin yang akan datang, "senin depan" = Senin pekan depan.
  const named = input.match(WEEKDAY_RE)
  if (named) {
    const target = DAYS[named[1].toLowerCase().replace(/\(.*$/, '')]
    let ahead = (target - weekday(today) + 7) % 7
    if (named[2]?.toLowerCase() === 'depan') {
      if (ahead === 0) ahead = 7
      if (mondayStart(addDaysKey(today, ahead)) === mondayStart(today)) ahead += 7
    }
    return { key: addDaysKey(today, ahead), rest: input.replace(named[0], ' | ') }
  }
  const rules: Array<[RegExp, (m: RegExpMatchArray) => string | null]> = [
    [/\bhari ini\b/i, () => today],
    [/\bkemarin\b/i, () => addDaysKey(today, -1)],
    [/\blusa\b/i, () => addDaysKey(today, 2)],
    [/\bbesok\b/i, () => addDaysKey(today, 1)],
    [/\b(\d{1,3})\s+hari\s+(?:lagi|dari sekarang|ke depan|kedepan)\b/i, (m) => addDaysKey(today, Number(m[1]))],
    [/\b(?:minggu|pekan)\s+depan\b/i, () => addDaysKey(today, 7)],
    [new RegExp(`\\b(\\d{1,2})\\s+(${MONTHS.join('|')})(?:\\s+(\\d{4}))?\\b`, 'i'), (m) => `${m[3] || today.slice(0, 4)}-${pad(MONTHS.indexOf(m[2].toLowerCase()) + 1)}-${pad(Number(m[1]))}`],
    [/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/, (m) => `${m[3] || today.slice(0, 4)}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`],
  ]
  for (const [re, build] of rules) {
    const m = input.match(re)
    if (!m) continue
    const key = build(m)
    if (!key || !validDay(key)) return null
    return { key, rest: input.replace(m[0], ' | ') }
  }
  return null
}

type Atom = { h: number; m: number; period?: string }

const ATOM = '(?:(setengah)\\s+)?(\\d{1,2})(?:[.:](\\d{2}))?(?:\\s*(pagi|siang|sore|malam))?'
const SEP = '(?:-|–|—|sampai(?:\\s+dengan)?|s/d|s\\.d\\.?|sd|hingga)'

function atomFrom(half: string | undefined, hour: string, minute: string | undefined, period: string | undefined, inherit?: string): Atom | null {
  let h = Number(hour)
  let m = Number(minute || 0)
  if (half) {
    if (minute) return null
    h = h - 1
    m = 30
  }
  const p = (period || inherit || '').toLowerCase()
  if (p === 'sore' && h >= 1 && h < 12) h += 12
  else if (p === 'malam') h = h === 12 ? 0 : h >= 4 && h < 12 ? h + 12 : h
  else if (p === 'siang' && h >= 1 && h <= 4) h += 12
  if (h < 0 || h > 23 || m < 0 || m > 59) return null
  return { h, m, period: period?.toLowerCase() }
}

const fmt = (a: Atom) => `${pad(a.h)}:${pad(a.m)}`

function takeTime(input: string, defaultPeriod?: string): { start: string; end: string | null; rest: string } | null {
  const range = input.match(new RegExp(`(?:\\b(?:jam|pukul)\\s*)?\\b${ATOM}\\s*${SEP}\\s*(?:(?:jam|pukul)\\s*)?${ATOM}(?!\\d)`, 'i'))
  if (range) {
    // Periode (pagi/sore/…) boleh ditulis hanya di salah satu sisi: "jam 2 sampai 4 sore".
    const endPeriod = range[8]
    const startPeriod = range[4]
    const start = atomFrom(range[1], range[2], range[3], startPeriod, endPeriod ?? defaultPeriod)
    const end = atomFrom(range[5], range[6], range[7], endPeriod, startPeriod ?? defaultPeriod)
    if (start && end) return { start: fmt(start), end: fmt(end), rest: input.replace(range[0], ' | ') }
  }
  const single =
    input.match(new RegExp(`\\b(?:jam|pukul)\\s*${ATOM}`, 'i')) ||
    input.match(/\b(setengah)\s+(\d{1,2})(?:\s*(pagi|siang|sore|malam))?\b/i) ||
    input.match(/\b(\d{1,2})[.:](\d{2})(?:\s*(pagi|siang|sore|malam))?\b/)
  if (single) {
    const m = single
    const atom = m[0].match(/setengah/i)
      ? atomFrom('setengah', m[0].match(/setengah\s+(\d{1,2})/i)![1], undefined, m[0].match(/(pagi|siang|sore|malam)/i)?.[1], defaultPeriod)
      : /^\d/.test(m[0])
        ? atomFrom(undefined, m[1], m[2], m[3], defaultPeriod)
        : atomFrom(m[1], m[2], m[3], m[4], defaultPeriod)
    if (atom) return { start: fmt(atom), end: null, rest: input.replace(m[0], ' | ') }
  }
  return null
}

const NOTE_WORDS = /\b(memakai|pakai|berpakaian|dress\s?code|dresscode|catatan|bawa|membawa|jangan lupa)\b/i

/** Kalimat bebas yang tampaknya membuat jadwal (ada jam, bukan pertanyaan / permintaan data). */
export function looksLikeAdd(text: string) {
  if (/\?/.test(text)) return false
  if (/\b(jam kosong|waktu kosong|jadwal|agenda saya|kosong|lengang|bentrok|kapan|cara|berapa|apa)\b/i.test(text)) return false
  return /\b(?:jam|pukul)\s*\d|\b\d{1,2}[.:]\d{2}\b|\bsetengah\s+\d/i.test(text)
}

export function parseAddRequest(raw: string, now = new Date()): { ok: true; draft: DraftSchedule } | { ok: false; error: string } {
  let text = raw
    .replace(/^\/\w+(?:@\w+)?/, '')
    .replace(/^\s*(tambah|buat|bikin|catat)\s+(jadwal|agenda|kegiatan)?\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return { ok: false, error: ADD_USAGE }
  const today = todayKeyWIB(now)

  // Catatan (mis. "memakai baju batik"): dari kata kunci sampai koma / kata tanggal-jam berikutnya / akhir kalimat.
  // Boleh di awal maupun di tengah kalimat, sehingga urutan kata bebas.
  let notes = ''
  const dayWordsForNote = `hari ini|besok|lusa|${Object.keys(DAYS).join('|')}`
  const note = text.match(NOTE_WORDS)
  if (note && note.index !== undefined) {
    let tail = text.slice(note.index)
    let back = ''
    const explicit = /^catatan\b/i.test(tail)
    const timeDate = `\\b(?:jam|pukul)\\s*\\d|\\b\\d{1,2}[:.]\\d{2}\\b|\\b(?:${dayWordsForNote})\\b|\\btanggal\\s+\\d`
    // "catatan:" memakan sampai akhir; catatan di awal kalimat berhenti di koma; lainnya berhenti di kata tanggal/jam.
    const stop = explicit
      ? -1
      : tail.search(new RegExp(note.index === 0 ? `[,;]|${timeDate}` : timeDate, 'i'))
    if (stop > 0) {
      back = tail.slice(stop).replace(/^[,;]\s*/, '')
      tail = tail.slice(0, stop)
    }
    notes = tail.replace(/^catatan\s*:?\s*/i, '').trim()
    text = `${text.slice(0, note.index)} | ${back}`.replace(/\s+/g, ' ').trim()
  }

  // "besok malam jam 8": periode yang menempel pada kata tanggal berlaku untuk jam yang tidak punya periode.
  const dayWords = `hari ini|besok|lusa|${Object.keys(DAYS).join('|')}`
  const attached = text.match(new RegExp(`\\b(${dayWords})\\s+(pagi|siang|sore|malam)\\b`, 'i'))
  if (attached) text = text.replace(attached[0], attached[1])
  const time = takeTime(text, attached?.[2])
  if (!time) return { ok: false, error: 'Jam belum terbaca. Tulis jam seperti 10:00-11:00 atau "jam 10".\n\n' + ADD_USAGE }
  text = time.rest
  const day = takeDate(text, today)
  let date = day?.key ?? today
  if (day) text = day.rest
  // Tanpa tanggal & jamnya sudah lewat hari ini: anggap besok (ditampilkan di konfirmasi).
  if (!day && date === today && time.start < timeWIB(now)) date = addDaysKey(today, 1)

  let location = ''
  // Lokasi: dari "di"/"@"/"lokasi" sampai batas (koma, bekas tanggal/jam, atau akhir kalimat).
  const loc = text.match(/(?:\s|^)(?:@|lokasi\s*:?\s*|di\s+)([^|,;]+)/i)
  if (loc && loc.index !== undefined) {
    location = loc[1].trim()
    text = text.slice(0, loc.index) + ' | ' + text.slice(loc.index + loc[0].length)
  }
  location = location.replace(/\b([a-z])(?=\s+\d)/g, (c) => c.toUpperCase()) // "gedung e 11" -> "gedung E 11"
  const title = text
    .replace(/\|/g, ' ')
    .replace(/^\s*(?:dari|mulai|pada|untuk)\s+/i, '')
    .replace(/\b(untuk|tanggal|pada|jam|pukul|dari|mulai)\b/gi, ' ').replace(/[,;:]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!title) return { ok: false, error: 'Judul jadwal belum ada.\n\n' + ADD_USAGE }

  let end = time.end
  if (!end) {
    const [h, m] = time.start.split(':').map(Number)
    end = h >= 23 ? '23:59' : hhmm(h + 1, m)!
  }
  // Jam selesai <= jam mulai: dianggap berlanjut ke hari berikutnya (sama seperti jadwal lintas hari di aplikasi).
  const endDate = end <= time.start ? addDaysKey(date, 1) : null

  if (date < today) return { ok: false, error: 'Tanggal yang sudah lewat tidak dapat dipilih.' }
  if (date === today && time.start < timeWIB(now)) return { ok: false, error: 'Jam mulai sudah lewat. Pilih jam berikutnya.' }
  if (dayNumber(date) - dayNumber(today) > 366) return { ok: false, error: 'Tanggal terlalu jauh. Maksimal 1 tahun ke depan.' }

  return {
    ok: true,
    draft: {
      title: title.slice(0, 120).replace(/^./, (c) => c.toUpperCase()),
      date,
      endDate,
      startTime: time.start,
      endTime: end,
      location: (location || 'Belum ditentukan').replace(/^./, (c) => c.toUpperCase()).slice(0, 160),
      notes: notes ? notes.replace(/^./, (c) => c.toUpperCase()).slice(0, 300) : '',
    },
  }
}

/** Teks konfirmasi (polos). Dibaca kembali saat tombol Simpan ditekan. */
export function confirmText(draft: DraftSchedule, warning?: string, calendarLabel = 'Agenda Pribadi') {
  const dayName = DAY_NAMES[weekday(draft.date)]
  return [
    'Buat jadwal ini?',
    '',
    `Judul: ${draft.title}`,
    `Mulai: ${draft.date} ${draft.startTime} WIB (${dayName})`,
    `Selesai: ${draft.endDate || draft.date} ${draft.endTime} WIB`,
    `Lokasi: ${draft.location}`,
    ...(draft.notes ? [`Catatan: ${draft.notes}`] : []),
    `Kalender: ${calendarLabel}`,
    ...(warning ? ['', warning] : []),
  ].join('\n')
}

/** Baca kembali draf dari teks konfirmasi, lalu validasi ulang (tidak mempercayai teks begitu saja). */
export function draftFromConfirmText(text: string, now = new Date()): { ok: true; draft: DraftSchedule } | { ok: false; error: string } {
  const field = (name: string) => text.match(new RegExp(`^${name}: (.+)$`, 'm'))?.[1]?.trim()
  const start = field('Mulai')?.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/)
  const end = field('Selesai')?.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/)
  const title = field('Judul')
  const location = field('Lokasi')
  const notes = field('Catatan') || ''
  if (!start || !end || !title || !location) return { ok: false, error: 'Data jadwal tidak terbaca. Silakan ulangi perintah /tambah.' }
  const [, date, startTime] = start
  const [, endDay, endTime] = end
  if (!validDay(date) || !validDay(endDay) || !hhmm(...(startTime.split(':').map(Number) as [number, number])) || !hhmm(...(endTime.split(':').map(Number) as [number, number]))) {
    return { ok: false, error: 'Data jadwal tidak valid. Silakan ulangi perintah /tambah.' }
  }
  const days = dayNumber(endDay) - dayNumber(date)
  if (days < 0 || days > 1 || (days === 0 && endTime <= startTime)) return { ok: false, error: 'Jam jadwal tidak valid. Silakan ulangi perintah /tambah.' }
  const today = todayKeyWIB(now)
  if (date < today || (date === today && startTime < timeWIB(now))) return { ok: false, error: 'Jam mulai sudah lewat. Silakan ulangi perintah /tambah dengan jam berikutnya.' }
  return {
    ok: true,
    draft: { title: title.slice(0, 120), date, endDate: days === 1 ? endDay : null, startTime, endTime, location: location.slice(0, 160), notes: notes.slice(0, 300) },
  }
}

export type When = { date?: string; start?: string; end?: string | null }

/** Baca tujuan waktu bebas: "besok jam 10-11", "Senin 13:00", "jam 3 sore". Null bila tidak ada tanggal/jam. */
export function parseWhen(raw: string, now = new Date()): When | null {
  let text = raw.replace(/\s+/g, ' ').trim()
  const today = todayKeyWIB(now)
  const dayWords = `hari ini|besok|lusa|${Object.keys(DAYS).join('|')}`
  const attached = text.match(new RegExp(`\\b(${dayWords})\\s+(pagi|siang|sore|malam)\\b`, 'i'))
  if (attached) text = text.replace(attached[0], attached[1])
  const time = takeTime(text, attached?.[2])
  if (time) text = time.rest
  const day = takeDate(text, today)
  if (!time && !day) return null
  return { date: day?.key, start: time?.start, end: time?.end }
}

/** Susun ulang draf menjadi kalimat yang bisa diedit lalu dikirim lagi. */
export function draftToSentence(draft: DraftSchedule, calendarLabel?: string) {
  const [y, m, d] = draft.date.split('-')
  return [
    draft.title,
    `${d}/${m}/${y}`,
    `jam ${draft.startTime}-${draft.endTime}`,
    draft.location && draft.location !== 'Belum ditentukan' ? `di ${draft.location}` : '',
    calendarLabel ? `di kalender ${calendarLabel}` : '',
    draft.notes ? `catatan ${draft.notes}` : '',
  ]
    .filter(Boolean)
    .join(' ')
}
