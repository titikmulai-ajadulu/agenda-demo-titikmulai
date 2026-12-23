'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

import {
  DEFAULT_PREFS,
  PREFS_COOKIE,
  serializePrefs,
  type Lang,
  type Prefs,
} from '@/lib/prefs'

import { EN } from './i18nEn'

/**
 * Terjemahan berbasis teks Indonesia sebagai kunci: `t('Simpan')`.
 * Teks yang belum punya terjemahan otomatis tampil apa adanya (Indonesia), jadi tidak pernah kosong/rusak.
 */
let activeLang: Lang = 'id'

export function translate(key: string, vars?: Record<string, string | number>) {
  let text = activeLang === 'en' ? (EN[key] ?? key) : key
  if (vars) for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value))
  return text
}

/** Untuk kode non-React (mis. toast dari aksi): terjemahan sesuai bahasa aktif saat ini. */
export const tr = translate

/** Kode locale untuk format tanggal/jam di layar. */
export const dateLocale = () => (activeLang === 'en' ? 'en-GB' : 'id-ID')

type Ctx = {
  prefs: Prefs
  setPrefs: (patch: Partial<Prefs>) => void
  t: typeof translate
}

const PreferencesContext = createContext<Ctx>({
  prefs: DEFAULT_PREFS,
  setPrefs: () => {},
  t: translate,
})

function applyToDocument(prefs: Prefs) {
  const root = document.documentElement
  root.setAttribute('lang', prefs.lang)
  root.setAttribute('data-theme', prefs.theme)
  root.setAttribute('data-font', prefs.font)
  const dark =
    prefs.theme === 'dark' ||
    (prefs.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  root.setAttribute('data-resolved', dark ? 'dark' : 'light')
}

export function PreferencesProvider({
  initial,
  children,
}: {
  initial: Prefs
  children: React.ReactNode
}) {
  const [prefs, setPrefsState] = useState<Prefs>(initial)
  activeLang = prefs.lang

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefsState((current) => {
      const next = { ...current, ...patch }
      try {
        document.cookie = `${PREFS_COOKIE}=${serializePrefs(next)}; path=/; max-age=31536000; samesite=lax${
          location.protocol === 'https:' ? '; secure' : ''
        }`
      } catch {
        /* cookie diblokir: pengaturan tetap berlaku untuk sesi ini */
      }
      applyToDocument(next)
      return next
    })
  }, [])

  // Mode "ikuti sistem": perbarui otomatis bila tema perangkat berganti.
  useEffect(() => {
    if (prefs.theme !== 'system') return
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyToDocument(prefs)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [prefs])

  const value = useMemo(() => ({ prefs, setPrefs, t: translate }), [prefs, setPrefs])
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export const usePreferences = () => useContext(PreferencesContext)

/** Hook terjemahan; komponen otomatis dirender ulang saat bahasa diganti. */
export function useT() {
  return useContext(PreferencesContext).t
}
