/** Input suara lewat Web Speech API (gratis, berjalan di browser). Hasilnya hanya teks di kolom chat. */

type RecognitionEvent = {
  resultIndex: number
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>
}
export type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

export function createRecognition(lang: string): Recognition | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition
  if (!Ctor) return null
  const recognition = new Ctor()
  recognition.lang = lang
  recognition.continuous = false
  recognition.interimResults = true
  recognition.maxAlternatives = 1
  return recognition
}

export const speechSupported = () =>
  typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)

export function speechErrorMessage(code: string) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Izin mikrofon ditolak. Aktifkan lewat ikon gembok di address bar, lalu coba lagi.'
    case 'no-speech':
      return 'Tidak ada suara terdengar. Coba lagi dan bicara lebih dekat ke mikrofon.'
    case 'audio-capture':
      return 'Mikrofon tidak ditemukan.'
    case 'network':
      return 'Pengenalan suara membutuhkan koneksi internet.'
    case 'aborted':
      return ''
    default:
      return 'Suara tidak dapat diproses. Coba lagi atau ketik pesan Anda.'
  }
}

const UNITS: Record<string, number> = { nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11 }

/** "dua puluh lima" → 25, "dua belas" → 12. null bila bukan bilangan. */
export function wordsToNumber(phrase: string): number | null {
  const words = phrase.toLowerCase().trim().split(/\s+/)
  if (words.length === 1 && words[0] in UNITS) return UNITS[words[0]]
  if (words.length === 2 && words[1] === 'belas' && words[0] in UNITS && UNITS[words[0]] <= 9) return UNITS[words[0]] + 10
  if (words.length >= 2 && words[1] === 'puluh' && words[0] in UNITS && UNITS[words[0]] >= 2 && UNITS[words[0]] <= 9) {
    if (words.length === 2) return UNITS[words[0]] * 10
    if (words.length === 3 && words[2] in UNITS && UNITS[words[2]] >= 1 && UNITS[words[2]] <= 9) return UNITS[words[0]] * 10 + UNITS[words[2]]
  }
  return null
}

const NUM = '(?:(?:nol|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan)\\s+(?:belas|puluh)(?:\\s+(?:satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan))?|sepuluh|sebelas|nol|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan)'

/**
 * Ubah angka berhuruf menjadi angka HANYA pada konteks jam/tanggal ("jam tujuh", "sampai sebelas siang",
 * "tanggal dua puluh lima", "tiga hari lagi"), agar kata biasa seperti "satu orang" tidak berubah.
 */
export function normalizeSpeech(raw: string) {
  const text = raw.replace(/\s+/g, ' ').trim()
  const convert = (match: string, prefix: string, phrase: string) => {
    const n = wordsToNumber(phrase)
    return n === null ? match : `${prefix} ${n}`
  }
  return text
    .replace(new RegExp(`\\b(jam|pukul|setengah|sampai|hingga|tanggal)\\s+(${NUM})\\b`, 'gi'), convert)
    .replace(new RegExp(`\\b(${NUM})(?=\\s+hari\\s+lagi\\b)`, 'gi'), (m, phrase) => {
      const n = wordsToNumber(phrase)
      return n === null ? m : String(n)
    })
}
