import type { ReactNode } from 'react'

import type { FontScale, Lang, Theme } from '@/lib/prefs'

import { GlobeIcon, MonitorIcon, MoonIcon, SunIcon, TextSizeIcon, BellIcon } from '../icons'
import { usePreferences, useT } from '../i18n'
import { PushNotificationToggle } from '../PushNotificationToggle'

function Section({
  icon,
  title,
  hint,
  bare = false,
  children,
}: {
  icon: ReactNode
  title: string
  hint?: string
  /** Tanpa kotak pembungkus (isi sudah berupa kartu sendiri) */
  bare?: boolean
  children: ReactNode
}) {
  return (
    <section className={bare ? '' : 'rounded-2xl border border-slate-200 p-4'}>
      <div className="mb-3 flex items-center gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-50 text-[#1E3A8A]">
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          {hint && <p className="text-[11px] leading-snug text-slate-400">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: Array<{ value: T; label: string; icon?: ReactNode; preview?: string }>
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-bold transition ${
              active
                ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A] ring-1 ring-[#1E3A8A]'
                : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
            }`}
          >
            {option.icon}
            {option.preview && (
              <span className="leading-none" style={{ fontSize: option.preview }}>
                Aa
              </span>
            )}
            <span className="max-w-full truncate">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Preferensi aplikasi per perangkat: bahasa, ukuran teks, tema, dan notifikasi perangkat. */
export function PreferencesPanel({ profileKey }: { profileKey?: string }) {
  const { prefs, setPrefs } = usePreferences()
  const t = useT()
  return (
    <div className="grid gap-3 sm:gap-4">
      <Section
        icon={<GlobeIcon />}
        title={t('Bahasa')}
        hint={t('Berlaku di perangkat ini.')}
      >
        <Segmented<Lang>
          label={t('Bahasa')}
          value={prefs.lang}
          onChange={(lang) => setPrefs({ lang })}
          options={[
            { value: 'id', label: 'Bahasa Indonesia' },
            { value: 'en', label: 'English' },
          ]}
        />
      </Section>

      <Section
        icon={<TextSizeIcon />}
        title={t('Ukuran Teks')}
        hint={t('Perbesar agar lebih nyaman dibaca.')}
      >
        <Segmented<FontScale>
          label={t('Ukuran Teks')}
          value={prefs.font}
          onChange={(font) => setPrefs({ font })}
          options={[
            { value: 'sm', label: t('Kecil'), preview: '12px' },
            { value: 'md', label: t('Normal'), preview: '15px' },
            { value: 'lg', label: t('Besar'), preview: '18px' },
            { value: 'xl', label: t('Sangat Besar'), preview: '21px' },
          ]}
        />
      </Section>

      <Section
        icon={<MoonIcon />}
        title={t('Tema Tampilan')}
        hint={t('Terang, gelap, atau mengikuti pengaturan perangkat.')}
      >
        <Segmented<Theme>
          label={t('Tema Tampilan')}
          value={prefs.theme}
          onChange={(theme) => setPrefs({ theme })}
          options={[
            { value: 'light', label: t('Terang'), icon: <SunIcon className="h-5 w-5" /> },
            { value: 'dark', label: t('Gelap'), icon: <MoonIcon className="h-5 w-5" /> },
            { value: 'system', label: t('Otomatis'), icon: <MonitorIcon className="h-5 w-5" /> },
          ]}
        />
      </Section>

      <Section
        icon={<BellIcon />}
        title={t('Perangkat & Notifikasi')}
        hint={t('Tautkan perangkat ini untuk menerima pengingat.')}
        bare
      >
        <PushNotificationToggle profileKey={profileKey} />
      </Section>
    </div>
  )
}
