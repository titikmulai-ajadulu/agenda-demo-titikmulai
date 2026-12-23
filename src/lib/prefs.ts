/** Preferensi tampilan per perangkat (bahasa, ukuran teks, tema). Disimpan di cookie agar server ikut tahu. */
export type Lang = 'id' | 'en'
export type Theme = 'system' | 'light' | 'dark'
export type FontScale = 'sm' | 'md' | 'lg' | 'xl'

export type Prefs = { lang: Lang; theme: Theme; font: FontScale }

export const PREFS_COOKIE = 'agendain_prefs'
export const DEFAULT_PREFS: Prefs = { lang: 'id', theme: 'system', font: 'md' }

export const FONT_SCALE_PERCENT: Record<FontScale, number> = { sm: 90, md: 100, lg: 112.5, xl: 125 }

const LANGS: Lang[] = ['id', 'en']
const THEMES: Theme[] = ['system', 'light', 'dark']
const FONTS: FontScale[] = ['sm', 'md', 'lg', 'xl']

/** Format cookie: "id.system.md" — nilai tidak dikenal otomatis jatuh ke bawaan. */
export function parsePrefs(raw?: string | null): Prefs {
  const [lang, theme, font] = (raw || '').split('.')
  return {
    lang: LANGS.includes(lang as Lang) ? (lang as Lang) : DEFAULT_PREFS.lang,
    theme: THEMES.includes(theme as Theme) ? (theme as Theme) : DEFAULT_PREFS.theme,
    font: FONTS.includes(font as FontScale) ? (font as FontScale) : DEFAULT_PREFS.font,
  }
}

export const serializePrefs = (prefs: Prefs) => `${prefs.lang}.${prefs.theme}.${prefs.font}`

/** Skrip kecil di <head>: menentukan tema terang/gelap sebelum halaman digambar (tanpa kedip). */
export const THEME_BOOT_SCRIPT = `(function(){try{var d=document.documentElement;var t=d.getAttribute('data-theme');var r=t==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t;d.setAttribute('data-resolved',r==='dark'?'dark':'light')}catch(e){}})()`
