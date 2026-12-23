import { useEffect, useMemo, useRef, useState } from 'react'
import { Mascot } from '../Mascot'
import type { InvitationItem, NotificationItem, ProfileItem, ScheduleItem, WorkspaceItem } from '../types'
import { dateKey, formatLongDate, toLocalDate, todayKey, type SharedAgenda } from '../utils'
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  Chevron,
  PeopleIcon,
  SearchIcon,
} from '../icons'
import { NotificationBell } from '../NotificationBell'
import { Avatar, Header } from '../ui'
import { ScheduleCard } from '../ScheduleCard'
import {
  coversDate,
  findConflicts,
  formatDuration,
  freeSlots,
  isMultiDay,
  itemsOn,
  lastDate,
  rangeLabel,
  segmentOn,
  toMinutes,
  toTime,
} from '../timeline'
import { dateLocale, tr } from '@/components/agenda/i18n'

/** Menit sejak 00:00 WIB saat ini. */
const nowMinutesWIB = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date())
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value || 0)
  return get('hour') * 60 + get('minute')
}

export function Schedule({
  onAdd,
  onEdit,
  schedules,
  onDelete,
  onRespond,
  onProfile,
  onInvitePersonal,
  profile,
  workspaces,
  sharedAgendas,
  activeCalendar,
  onCalendarChange,
  notifications,
  invitations,
  onReadNotifications,
  onDecide,
  onGoGroups,
  focus,
}: {
  onAdd: (prefill?: { date: string; startTime: string; endTime: string }) => void
  onEdit: (item: ScheduleItem) => void
  schedules: ScheduleItem[]
  onDelete: (id: string | number) => void
  onRespond: (id: string | number, response: 'attending' | 'declined') => void
  onProfile: () => void
  onInvitePersonal: () => void
  profile: ProfileItem
  workspaces: WorkspaceItem[]
  /** Agenda Pribadi milik orang lain yang dibagikan kepada saya */
  sharedAgendas: SharedAgenda[]
  activeCalendar: string
  onCalendarChange: (name: string) => void
  notifications: NotificationItem[]
  invitations: InvitationItem[]
  onReadNotifications: () => void
  onDecide: (id: string | number, decision: 'approved' | 'rejected') => void
  onGoGroups: () => void
  /** Setelah menyimpan jadwal, tampilkan tanggal jadwal tersebut */
  focus?: { date: string; n: number } | null
}) {
  const [viewMode, setViewMode] = useState<'day' | 'upcoming' | 'calendar'>('day')
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const [leaderSearch, setLeaderSearch] = useState('')
  const [scheduleSearch, setScheduleSearch] = useState('')
  const [selectedDate, setSelectedDate] = useState(todayKey())
  const todayRef = useRef(todayKey())
  const stripRef = useRef<HTMLDivElement>(null)
  // Di HP deretan hari bisa digeser: otomatis geser agar hari terpilih (mis. Sabtu/Minggu) selalu terlihat.
  useEffect(() => {
    const strip = stripRef.current
    const button = strip?.querySelector<HTMLElement>(`[data-day="${selectedDate}"]`)
    if (!strip || !button) return
    const target = button.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2
    strip.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
  }, [selectedDate, viewMode])
  const [nowMinutes, setNowMinutes] = useState(nowMinutesWIB)
  useEffect(() => {
    // Perbarui jam sekarang tiap menit agar jam kosong yang sudah lewat ikut bergeser.
    const tick = () => setNowMinutes(nowMinutesWIB())
    const timer = setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  const calendarSchedules = schedules.filter((item) => item.leaderName === activeCalendar)
  // Konfirmasi kehadiran (Hadir / Tidak Hadir) hanya muncul untuk pemilik kalender/grup terkait.
  const canConfirmFor = (item: ScheduleItem) => {
    const meKey = profile.profileKey || ''
    if (!meKey) return false
    if (!item.workspaceId) {
      return item.ownerProfileKey ? item.ownerProfileKey === meKey : item.leaderName === 'Pribadi Saya'
    }
    const ws = workspaces.find((w) => String(w.id) === String(item.workspaceId))
    if (!ws) return item.ownerProfileKey === meKey
    return ws.ownerProfileKey
      ? ws.ownerProfileKey === meKey
      : ws.members.some((m) => m.profileKey === meKey && m.isCreator)
  }
  // Seluruh jadwal pengguna (semua kalender): dasar deteksi bentrok & jam kosong.
  const conflicts = useMemo(() => findConflicts(schedules), [schedules])

  useEffect(() => {
    // Ganti kalender → selalu mulai dari hari ini.
    setSelectedDate(todayKey())
  }, [activeCalendar])

  useEffect(() => {
    // Setelah menyimpan jadwal, buka tanggal jadwal itu.
    if (focus) setSelectedDate(focus.date)
  }, [focus])

  useEffect(() => {
    // Pergantian hari otomatis (WIB): jika masih di "hari ini" lama, ikut maju ke hari baru.
    const check = () => {
      const now = todayKey()
      const previous = todayRef.current
      if (now === previous) return
      todayRef.current = now
      setSelectedDate((current) => (current === previous ? now : current))
    }
    const timer = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
    }
  }, [])

  const searchTerm = scheduleSearch.trim().toLocaleLowerCase(dateLocale())
  const searchedSchedules = calendarSchedules
    .filter((item) =>
      `${item.title} ${item.date} ${formatLongDate(item.date)} ${item.location} ${item.notes || ''} ${item.createdBy} ${item.status || ''}`
        .toLocaleLowerCase(dateLocale())
        .includes(searchTerm),
    )
    .sort((a, b) =>
      `${dateKey(a.date)}${a.startTime}`.localeCompare(`${dateKey(b.date)}${b.startTime}`),
    )
  const daySchedules = searchedSchedules.filter((item) => coversDate(item, selectedDate))
  // "Semua mendatang": mulai hari ini; kegiatan yang sudah lewat tidak ditampilkan.
  const upcomingSchedules = searchedSchedules.filter((item) => lastDate(item) >= todayKey())
  const upcomingGroups = Object.entries(
    upcomingSchedules.reduce<Record<string, ScheduleItem[]>>((groups, item) => {
      // Jadwal lintas hari yang sudah mulai ditampilkan di hari ini.
      const key = dateKey(item.date) < todayKey() ? todayKey() : dateKey(item.date)
      ;(groups[key] ||= []).push(item)
      return groups
    }, {}),
  )
  // Jam kosong per tanggal (hanya kalender yang sedang dibuka: pribadi atau grup tersebut). Khusus hari ini: yang sudah lewat dibuang,
  // yang sedang berjalan dipotong mulai dari sekarang (dibulatkan ke 5 menit berikutnya).
  const gapsFor = (key: string) => {
    const slots = freeSlots(itemsOn(calendarSchedules, key))
    if (key !== todayKey()) return slots
    const from = Math.ceil(nowMinutes / 5) * 5
    return slots.flatMap((slot) => {
      const end = toMinutes(slot.end)
      const start = Math.max(toMinutes(slot.start), from)
      return end - start >= 30
        ? [{ start: toTime(start), end: slot.end, minutes: end - start }]
        : []
    })
  }
  const filteredWorkspaces = workspaces.filter((workspace) =>
    `${workspace.name} ${workspace.ownerName}`
      .toLocaleLowerCase(dateLocale())
      .includes(leaderSearch.toLocaleLowerCase(dateLocale())),
  )

  const filteredSharedAgendas = sharedAgendas.filter((agenda) =>
    agenda.name.toLocaleLowerCase(dateLocale()).includes(leaderSearch.toLocaleLowerCase('id-ID')),
  )

  const selected = toLocalDate(selectedDate)
  const weekStart = new Date(selected)
  weekStart.setDate(selected.getDate() - ((selected.getDay() + 6) % 7))
  const weekDates = Array.from({ length: 7 }, (_, index) => {
    const value = new Date(weekStart)
    value.setDate(weekStart.getDate() + index)
    return value
  })
  const monthStart = new Date(selected.getFullYear(), selected.getMonth(), 1, 12)
  const gridStart = new Date(monthStart)
  gridStart.setDate(1 - ((monthStart.getDay() + 6) % 7))
  const monthDates = Array.from({ length: 42 }, (_, index) => {
    const value = new Date(gridStart)
    value.setDate(gridStart.getDate() + index)
    return value
  })
  const keyForDate = (value: Date) =>
    `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
  const moveMonth = (direction: number) => {
    const next = new Date(selected.getFullYear(), selected.getMonth() + direction, 1, 12)
    setSelectedDate(keyForDate(next))
  }

  const emptyState = (
    <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <Mascot />
      <p className="font-bold text-slate-700">{tr('Agenda tidak ditemukan')}</p>
      <p className="mt-1 text-sm text-slate-400">{tr('Coba tanggal atau kata pencarian lain.')}</p>
      <button onClick={() => onAdd()} className="primary-button mt-5">
        + Tambah Jadwal
      </button>
    </div>
  )

  return (
    <main className="page-wrap">
      <div className="mb-7 flex items-center justify-between gap-3">
        <button
          onClick={() => setSwitcherOpen(true)}
          className="flex min-w-0 max-w-[75%] items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left shadow-sm sm:max-w-none sm:px-4"
        >
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-50 text-[10px] font-bold text-[#1E3A8A]">
            {activeCalendar
              .split(' ')
              .map((part) => part[0])
              .slice(0, 2)
              .join('')
              .toUpperCase()}
          </div>
          <span className="min-w-0">
            <span className="block truncate text-[10px] font-semibold text-slate-400">
              {tr('KALENDER AKTIF')}
            </span>
            <span className="block truncate text-sm font-bold text-slate-800">
              {activeCalendar}
            </span>
          </span>
          <Chevron />
        </button>
        <div className="flex items-center gap-3">
          <NotificationBell
            items={notifications}
            invitations={invitations}
            onOpen={onReadNotifications}
            onDecide={onDecide}
            onGoGroups={onGoGroups}
          />
          <button onClick={onProfile} aria-label={tr('Buka pengaturan profil')}>
            <Avatar profile={profile} />
          </button>
        </div>
      </div>
      <Header
        eyebrow={formatLongDate(selectedDate)}
        title={`Agenda ${activeCalendar}`}
        action={
          <div className="hidden gap-2 sm:flex">
            {activeCalendar === 'Pribadi Saya' && (
              <button onClick={onInvitePersonal} className="secondary-button">
                <PeopleIcon /> Undang Rekan
              </button>
            )}
            <button onClick={() => onAdd()} className="primary-button">
              + Tambah Jadwal
            </button>
          </div>
        }
      />

      <section className="mb-5 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex flex-col gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex rounded-lg bg-slate-100 p-1">
            {(
              [
                ['day', 'Per Hari'],
                ['upcoming', 'Semua Mendatang'],
                ['calendar', 'Kalender Penuh'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`flex-1 rounded-md px-3 py-2 text-xs font-bold sm:flex-none sm:px-4 ${viewMode === mode ? 'bg-white text-[#1E3A8A] shadow-sm' : 'text-slate-500'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-xs font-medium text-slate-400">
            {viewMode === 'day'
              ? `${daySchedules.length} agenda pada tanggal ini`
              : viewMode === 'upcoming'
                ? `${upcomingSchedules.length} agenda mendatang`
                : `${calendarSchedules.length} agenda di kalender`}
          </span>
        </div>
        {viewMode !== 'calendar' && (
          <div ref={stripRef} className="relative flex items-center gap-2 overflow-x-auto pb-1">
            {weekDates.map((value) => {
              const key = keyForDate(value)
              const hasAgenda = calendarSchedules.some((item) => coversDate(item, key))
              return (
                <button
                  key={key}
                  data-day={key}
                  onClick={() => setSelectedDate(key)}
                  className={`relative flex min-w-[61px] flex-1 flex-col items-center rounded-xl py-2.5 ${selectedDate === key ? 'bg-[#1E3A8A] text-white shadow-md shadow-blue-900/20' : 'text-slate-500 hover:bg-slate-50'}`}
                >
                  <span className="text-[11px] font-medium">
                    {value.toLocaleDateString(dateLocale(), { weekday: 'short' })}
                  </span>
                  <span className="mt-0.5 text-lg font-bold">{value.getDate()}</span>
                  {hasAgenda && (
                    <span
                      className={`absolute bottom-1.5 h-1 w-1 rounded-full ${selectedDate === key ? 'bg-sky-300' : 'bg-[#0088CC]'}`}
                    />
                  )}
                </button>
              )
            })}
            <button
              onClick={() => setSelectedDate(todayKey())}
              className="ml-2 shrink-0 rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-[#1E3A8A]"
            >
              {tr('Hari Ini')}
            </button>
          </div>
        )}
      </section>

      <label className="mb-5 flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-400 shadow-sm">
        <SearchIcon />
        <input
          value={scheduleSearch}
          onChange={(event) => setScheduleSearch(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
          placeholder={tr('Cari judul, tanggal, lokasi, pembuat, atau status...')}
        />
        {scheduleSearch && (
          <button
            onClick={() => setScheduleSearch('')}
            className="text-xs font-bold text-[#1E3A8A]"
          >
            {tr('Hapus')}
          </button>
        )}
      </label>

      {viewMode === 'day' && (
        <>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-slate-900">{formatLongDate(selectedDate)}</h2>
            <span className="text-xs font-medium text-slate-400">{daySchedules.length} agenda</span>
          </div>
          <section className="grid gap-4 xl:grid-cols-2">
            {daySchedules.map((item) => (
              <ScheduleCard
                key={item.id}
                item={item}
                me={profile.profileKey || ''}
                canConfirm={canConfirmFor(item)}
                onEdit={onEdit}
                onDelete={onDelete}
                onRespond={onRespond}
                conflicts={conflicts.get(String(item.id))}
              />
            ))}
            {daySchedules.length === 0 && emptyState}
          </section>
        </>
      )}

      {viewMode === 'upcoming' && (
        <section className="space-y-7">
          {upcomingGroups.map(([key, items]) => {
            const entries = [
              ...items.map((item) => ({ kind: 'item' as const, at: toMinutes(segmentOn(item, key).startTime), item })),
              ...gapsFor(key).map((slot) => ({ kind: 'gap' as const, at: toMinutes(slot.start), slot })),
            ].sort((x, y) => x.at - y.at)
            return (
              <div key={key}>
                <div className="mb-3 flex items-center gap-3">
                  <h2 className="shrink-0 text-sm font-bold text-slate-800">{formatLongDate(key)}</h2>
                  <span className="h-px w-full bg-slate-200" />
                </div>
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  {entries.map((entry) =>
                    entry.kind === 'gap' ? (
                      <button
                        key={`gap-${entry.slot.start}`}
                        type="button"
                        onClick={() =>
                          onAdd({ date: key, startTime: entry.slot.start, endTime: entry.slot.end })
                        }
                        title={tr('Klik untuk menambah jadwal di jam kosong ini')}
                        className="flex w-full items-center gap-4 border-b border-dashed border-emerald-200 bg-emerald-50 px-4 py-3 text-left text-xs font-semibold text-emerald-700 hover:bg-emerald-100 sm:px-5"
                      >
                        <time className="w-24 shrink-0 font-bold">
                          {entry.slot.start}–{entry.slot.end}
                        </time>
                        <span className="min-w-0 flex-1">
                          Jam kosong · {formatDuration(entry.slot.minutes)}
                        </span>
                        <span className="shrink-0 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white">
                          + Tambah
                        </span>
                      </button>
                    ) : (
                      <button
                        key={entry.item.id}
                        onClick={() => onEdit(entry.item)}
                        className="flex w-full items-center gap-4 border-b border-slate-100 p-4 text-left last:border-0 hover:bg-slate-50 sm:px-5"
                      >
                        <time
                          className={`${isMultiDay(entry.item) ? 'w-36' : 'w-24'} shrink-0 text-xs font-bold text-[#1E3A8A]`}
                        >
                          {rangeLabel(entry.item)}
                        </time>
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-50 text-[#1E3A8A]">
                          <CalendarIcon />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold text-slate-800">{entry.item.title}</span>
                          <span className="block truncate text-xs text-slate-400">{entry.item.location}</span>
                          {conflicts.has(String(entry.item.id)) && (
                            <span className="mt-1 flex items-start gap-1 text-[11px] font-bold text-red-600">
                              <AlertTriangleIcon className="mt-px h-3 w-3 shrink-0" />
                              <span>Bentrok dengan{' '}
                              {(conflicts.get(String(entry.item.id)) ?? []).map((other) => other.title).join(', ')}</span>
                            </span>
                          )}
                        </span>
                        <span className="hidden text-xs font-bold text-[#1E3A8A] sm:flex sm:items-center sm:gap-1">
                          Edit <ArrowRightIcon className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    ),
                  )}
                </div>
              </div>
            )
          })}
          {upcomingGroups.length === 0 && emptyState}
        </section>
      )}

      {viewMode === 'calendar' && (
        <>
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 p-4 sm:px-6">
              <button
                onClick={() => moveMonth(-1)}
                className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-500"
                aria-label={tr('Bulan sebelumnya')}
              >
                <ArrowLeftIcon />
              </button>
              <h2 className="font-bold capitalize text-slate-900">
                {selected.toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric' })}
              </h2>
              <button
                onClick={() => moveMonth(1)}
                className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-500"
                aria-label={tr('Bulan berikutnya')}
              >
                <ArrowRightIcon />
              </button>
            </div>
            <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50">
              {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((day) => (
                <div
                  key={day}
                  className="p-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:p-2"
                >
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthDates.map((value) => {
                const key = keyForDate(value)
                const items = searchedSchedules.filter((item) => coversDate(item, key))
                const inMonth = value.getMonth() === selected.getMonth()
                return (
                  <button
                    key={key}
                    onClick={() => setSelectedDate(key)}
                    className={`min-h-16 border-b border-r border-slate-100 p-1 text-left sm:min-h-24 sm:p-2 transition hover:bg-blue-50/40 ${!inMonth ? 'bg-slate-50/60 text-slate-300' : 'text-slate-700'} ${selectedDate === key ? 'bg-blue-50 ring-2 ring-inset ring-[#1E3A8A]' : ''}`}
                  >
                    <span
                      className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${key === todayKey() ? 'bg-[#1E3A8A] text-white' : ''}`}
                    >
                      {value.getDate()}
                    </span>
                    {items.length > 0 && (
                      <span className="mt-1 flex gap-0.5 sm:hidden">
                        {items.slice(0, 3).map((item) => (
                          <span key={item.id} className="h-1.5 w-1.5 rounded-full bg-[#0088CC]" />
                        ))}
                      </span>
                    )}
                    <span className="hidden space-y-1 sm:mt-1 sm:block">
                      {items.slice(0, 2).map((item) => (
                        <span
                          key={item.id}
                          className="block truncate rounded bg-sky-50 px-1.5 py-1 text-[9px] font-bold text-[#1E3A8A]"
                        >
                          {dateKey(item.date) === key ? item.startTime : <ArrowRightIcon className="inline h-3 w-3 align-[-2px]" />}{' '}
                          {item.title}
                        </span>
                      ))}
                      {items.length > 2 && (
                        <span className="block text-[9px] font-bold text-slate-400">
                          +{items.length - 2} lainnya
                        </span>
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
          <div className="mb-4 mt-6 flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Agenda {formatLongDate(selectedDate)}</h2>
            <span className="text-xs text-slate-400">{daySchedules.length} agenda</span>
          </div>
          <section className="grid gap-4 xl:grid-cols-2">
            {daySchedules.map((item) => (
              <ScheduleCard
                key={item.id}
                item={item}
                me={profile.profileKey || ''}
                canConfirm={canConfirmFor(item)}
                onEdit={onEdit}
                onDelete={onDelete}
                onRespond={onRespond}
                conflicts={conflicts.get(String(item.id))}
              />
            ))}
            {daySchedules.length === 0 && emptyState}
          </section>
        </>
      )}

      <div className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] right-4 z-30 flex gap-2 sm:hidden">
        {activeCalendar === 'Pribadi Saya' && (
          <button
            onClick={onInvitePersonal}
            className="grid h-12 w-12 place-items-center rounded-full bg-white text-[#1E3A8A] shadow-xl"
            aria-label={tr('Undang rekan')}
          >
            <PeopleIcon />
          </button>
        )}
        <button
          onClick={() => onAdd()}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-[#1E3A8A] text-2xl text-white shadow-xl shadow-blue-900/30"
        >
          +
        </button>
      </div>

      {switcherOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"
          onMouseDown={(event) => event.target === event.currentTarget && setSwitcherOpen(false)}
        >
          <div className="flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
            <div className="border-b border-slate-100 p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0088CC]">
                    {tr('Ganti Kalender')}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">{tr('Pilih agenda')}</h2>
                </div>
                <button
                  onClick={() => setSwitcherOpen(false)}
                  className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-xl text-slate-500"
                >
                  ×
                </button>
              </div>
              <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-400">
                <SearchIcon />
                <input
                  autoFocus
                  value={leaderSearch}
                  onChange={(event) => setLeaderSearch(event.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none"
                  placeholder={tr('Cari nama agenda atau pemilik...')}
                />
              </label>
            </div>
            <div className="overflow-y-auto p-3">
              <p className="sticky top-0 z-10 bg-white px-2 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {tr('Kalender Saya')}
              </p>
              <button
                onClick={() => {
                  onCalendarChange('Pribadi Saya')
                  setSwitcherOpen(false)
                }}
                className={`flex w-full items-center gap-3 rounded-xl p-3 text-left ${activeCalendar === 'Pribadi Saya' ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
              >
                <div className="grid h-10 w-10 place-items-center rounded-full bg-[#1E3A8A] text-xs font-bold text-white">
                  {profile.name
                    .split(' ')
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <span className="flex-1">
                  <span className="block text-sm font-bold text-slate-800">
                    {tr('Agenda Pribadi Saya')}
                  </span>
                  <span className="text-xs text-slate-500">
                    {profile.name} · {profile.title || 'Jabatan belum diatur'}
                  </span>
                </span>
                {activeCalendar === 'Pribadi Saya' && <span className="text-[#0088CC]"><CheckIcon /></span>}
              </button>
              {filteredSharedAgendas.length > 0 && (
                <>
                  <p className="sticky top-0 z-10 mt-3 bg-white px-2 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Agenda Dibagikan ({filteredSharedAgendas.length})
                  </p>
                  {filteredSharedAgendas.map((agenda) => (
                    <button
                      key={agenda.profileKey}
                      onClick={() => {
                        onCalendarChange(agenda.name)
                        setSwitcherOpen(false)
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl p-3 text-left ${activeCalendar === agenda.name ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                    >
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sky-50 text-xs font-bold text-[#0088CC]">
                        {agenda.name
                          .split(' ')
                          .map((part) => part[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()}
                      </div>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-slate-800">
                          {agenda.name}
                        </span>
                        <span className="block truncate text-xs text-slate-400">
                          {tr('Agenda Pribadi dibagikan')}
                        </span>
                      </span>
                      {activeCalendar === agenda.name && <span className="text-[#0088CC]"><CheckIcon /></span>}
                    </button>
                  ))}
                </>
              )}
              <p className="sticky top-0 z-10 mt-3 bg-white px-2 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Grup Tersedia ({filteredWorkspaces.length})
              </p>
              {filteredWorkspaces.map((workspace) => (
                <button
                  key={workspace.id}
                  onClick={() => {
                    onCalendarChange(workspace.name)
                    setSwitcherOpen(false)
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl p-3 text-left ${activeCalendar === workspace.name ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                >
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                    {workspace.name
                      .split(' ')
                      .map((part) => part[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase()}
                  </div>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-slate-800">
                      {workspace.name}
                    </span>
                    <span className="block truncate text-xs text-slate-400">
                      {workspace.ownerName} · {workspace.members.length} anggota
                    </span>
                  </span>
                  {activeCalendar === workspace.name && <span className="text-[#0088CC]"><CheckIcon /></span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
