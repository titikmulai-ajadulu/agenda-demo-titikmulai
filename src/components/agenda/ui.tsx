import Image from 'next/image'
import { Fragment, useState, type ReactNode } from 'react'
import type { ProfileItem, View } from './types'
import { copyWithFeedback } from './clipboard'
import { BellIcon, CalendarIcon, CheckIcon, CopyIcon, LogIcon, PeopleIcon, RecapIcon } from './icons'
import { tr } from '@/components/agenda/i18n'
import { AssistantAvatar } from './AssistantChat'

export function Avatar({ size = 'md', profile }: { size?: 'sm' | 'md' | 'lg'; profile?: ProfileItem }) {
  const classes =
    size === 'lg' ? 'h-16 w-16 text-xl' : size === 'sm' ? 'h-8 w-8 text-xs' : 'h-10 w-10 text-sm'
  const initials =
    profile?.name
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'RM'
  return (
    <div
      className={`${classes} relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-blue-200 to-blue-50 font-bold text-[#1E3A8A] ring-2 ring-white`}
    >
      {profile?.avatarUrl ? (
        <Image
          src={profile.avatarUrl}
          alt={`Foto ${profile.name}`}
          fill
          sizes="64px"
          className="object-cover"
        />
      ) : (
        initials
      )}
    </div>
  )
}

export function Sidebar({
  view,
  setView,
  profile,
  onProfile,
  onAssistant,
}: {
  view: View
  setView: (view: View) => void
  profile: ProfileItem
  onProfile: () => void
  onAssistant?: () => void
}) {
  const [hoveredId, setHoveredId] = useState<View | null>(null)

  const items = [
    { id: 'schedule' as View, label: 'Jadwal', shortLabel: 'Jadwal', icon: <CalendarIcon /> },
    { id: 'groups' as View, label: 'Grup & Anggota', shortLabel: 'Grup', icon: <PeopleIcon /> },
    { id: 'recap' as View, label: 'Rekap', shortLabel: 'Rekap', icon: <RecapIcon /> },
    { id: 'logs' as View, label: 'Riwayat Log', shortLabel: 'Log', icon: <LogIcon /> },
  ]
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[250px] flex-col bg-[#132B6B] px-4 py-7 text-white lg:flex">
        <button
          onClick={() => setView('schedule')}
          className="flex items-center gap-3 px-3 text-left"
        >
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/12">
            <CalendarIcon />
          </div>
          <p className="text-lg font-bold tracking-tight">{tr('AgendaIn')}</p>
        </button>
        <nav className="mt-12 space-y-2">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
                view === item.id || (item.id === 'groups' && view === 'members')
                  ? 'bg-white text-[#1E3A8A] shadow-lg shadow-blue-950/20'
                  : 'text-blue-100 hover:bg-white/10'
              }`}
            >
              {item.icon}
              {tr(item.label)}
            </button>
          ))}
        </nav>
        <div className="mt-auto rounded-2xl bg-white/8 p-3">
          <button onClick={onProfile} className="flex w-full items-center gap-3 text-left">
            <Avatar profile={profile} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{profile.name}</p>
              <p className="text-xs text-blue-200">{tr('Pengaturan profil')}</p>
            </div>
          </button>
        </div>
      </aside>

      {/* Floating Ultra-Glossy Liquid Glass Navbar (iOS Style) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="relative w-full max-w-[390px]">
        {/* Tombol asisten: melayang di atas takik (cekungan) tengah navbar */}
        {onAssistant && (
          <button
            type="button"
            onClick={onAssistant}
            aria-label={tr('Buka Asisten AgendaIn')}
            className="pointer-events-auto absolute left-1/2 top-0 z-10 grid h-14 w-14 -translate-x-1/2 -translate-y-[58%] place-items-center rounded-full border-[3px] border-white bg-[#1E3A8A] shadow-[0_8px_22px_rgba(19,43,107,0.4)] transition active:scale-95"
          >
            <AssistantAvatar className="h-full w-full bg-white" />
          </button>
        )}
        <nav
          aria-label={tr('Navigasi Mobile')}
          className={`${onAssistant ? 'nav-notch ' : ''}pointer-events-auto relative grid w-full grid-cols-5 items-center gap-2 rounded-full border border-white/80 bg-white/25 p-2 shadow-[0_12px_40px_rgba(19,43,107,0.16),inset_0_1.5px_1px_rgba(255,255,255,0.95),inset_0_-1.5px_2px_rgba(255,255,255,0.45)] backdrop-blur-2xl backdrop-saturate-200`}
        >
          {/* Kilau refleksi kaca di bagian atas kapsul */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-0 h-[1px] bg-gradient-to-r from-transparent via-white to-transparent opacity-90"
          />

          {items.map((item, index) => {
            const active = view === item.id || (item.id === 'groups' && view === 'members')
            const hovered = hoveredId === item.id

            return (
              <Fragment key={item.id}>
              {index === 2 && onAssistant && <span aria-hidden="true" />}
              <button
                type="button"
                onClick={() => setView(item.id)}
                onMouseEnter={() => setHoveredId(item.id)}
                onMouseLeave={() => setHoveredId(null)}
                onTouchStart={() => setHoveredId(item.id)}
                onTouchEnd={() => setHoveredId(null)}
                onTouchCancel={() => setHoveredId(null)}
                className={`relative flex flex-col items-center justify-center rounded-full py-2.5 text-[11px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] select-none ${
                  hovered
                    ? 'scale-110 -translate-y-1 text-[#132B6B]'
                    : active
                      ? 'text-[#132B6B]'
                      : 'text-slate-700/80 hover:text-slate-900'
                }`}
              >
                {/* Lensa Kaca Pembesar Glossy */}
                {(active || hovered) && (
                  <span
                    aria-hidden="true"
                    className={`absolute inset-0 -z-10 rounded-full border transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                      hovered
                        ? 'scale-105 border-white bg-gradient-to-b from-white/85 via-white/35 to-white/65 shadow-[0_8px_24px_rgba(19,43,107,0.2),inset_0_2px_3px_rgba(255,255,255,1),inset_0_-1px_2px_rgba(255,255,255,0.6)] backdrop-blur-md'
                        : 'border-white/90 bg-gradient-to-b from-white/75 via-white/30 to-white/55 shadow-[0_4px_14px_rgba(19,43,107,0.12),inset_0_1.5px_2px_rgba(255,255,255,0.95)]'
                    }`}
                  />
                )}

                {/* Ikon dengan efek lensa */}
                <span
                  className={`transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    hovered ? 'scale-125' : active ? 'scale-110' : 'scale-100'
                  }`}
                >
                  {item.icon}
                </span>

                <span className="mt-1 tracking-tight">{tr(item.shortLabel)}</span>
              </button>
              </Fragment>
            )
          })}
        </nav>
        </div>
      </div>
    </>
  )
}

export function Header({
  eyebrow,
  title,
  action,
}: {
  eyebrow: string
  title: string
  action?: ReactNode
}) {
  return (
    <header className="mb-5 flex items-start justify-between gap-3 sm:mb-7 sm:gap-4">
      <div className="min-w-0">
        <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-[#0088CC]">
          {tr(eyebrow)}
        </p>
        <h1 className="break-words text-xl font-bold tracking-tight text-slate-900 sm:text-3xl">{tr(title)}</h1>
      </div>
      {action}
    </header>
  )
}

export function UserPin({ value, compact = false }: { value?: string | null; compact?: boolean }) {
  const [copied, setCopied] = useState(false)
  if (!value) return <span className="text-xs font-medium text-slate-400">{tr('PIN belum diatur')}</span>
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 text-[#1E3A8A] ${compact ? 'px-2 py-1 text-[10px]' : 'px-3 py-2 text-xs'}`}
    >
      <span className="font-bold tracking-[0.18em]">PIN {value}</span>
      <button
        type="button"
        onClick={async () => {
          if (await copyWithFeedback(value, 'PIN')) {
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          }
        }}
        className="inline-flex items-center gap-1 font-bold"
        aria-label={tr('Salin PIN pengguna')}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
        {copied && !compact ? tr('Disalin') : ''}
      </button>
    </span>
  )
}

export function AppDialog({
  message,
  onClose,
  confirmLabel,
  onConfirm,
}: {
  message: string
  onClose: () => void
  confirmLabel?: string
  onConfirm?: () => void
}) {
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-[2px] sm:p-5">
      <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 text-center shadow-2xl sm:p-6">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-blue-50 text-[#1E3A8A]">
          <BellIcon />
        </div>
        <p className="mt-4 text-sm leading-relaxed text-slate-600">{message}</p>
        <div className="mt-6 flex gap-2">
          {onConfirm && (
            <button onClick={onClose} className="secondary-button flex-1 justify-center">
              {tr('Batal')}
            </button>
          )}
          <button
            onClick={() => {
              onConfirm?.()
              if (!onConfirm) onClose()
            }}
            className="primary-button flex-1 justify-center"
          >
            {confirmLabel || 'Tutup'}
          </button>
        </div>
      </div>
    </div>
  )
}
