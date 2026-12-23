import { useEffect, useRef, useState, useTransition } from 'react'
import {
  createSchedule,
  updateSchedule,
} from '@/components/agenda/clientActions'
import type { ScheduleItem } from '../types'
import {
  addDaysKey,
  conflictsFor,
  crossConflictsFor,
  formatDuration,
  freeSlots,
  itemsOn,
  rangeLabel,
  scopeKey,
} from '../timeline'
import { dateKey, formatLongDate, todayKey } from '../utils'
import { AlertTriangleIcon, BanIcon, ClockIcon, TelegramIcon } from '../icons'
import { dayNumber, formatShortDate, MAX_SCHEDULE_DAYS, reminderLeadMs, spanOf, toInstant } from '@/lib/time'
import { dateLocale, tr } from '@/components/agenda/i18n'

export function ScheduleModal({
  onClose,
  onSaved,
  item,
  calendarName,
  calendarWorkspaceId,
  calendarOwnerProfileKey,
  schedules,
  prefill,
  reminderAudience,
}: {
  onClose: () => void
  onSaved: (item: ScheduleItem) => void
  item?: ScheduleItem
  calendarName: string
  calendarWorkspaceId?: string
  /** Pemilik Agenda Pribadi tujuan (saya, atau pemilik agenda yang dibagikan kepada saya) */
  calendarOwnerProfileKey?: string
  /** Seluruh jadwal pengguna, untuk deteksi bentrok */
  schedules: ScheduleItem[]
  /** Tanggal & jam awal saat menambah jadwal dari jam kosong */
  prefill?: { date: string; startTime: string; endTime: string }
  /** Penerima pengingat, mis. "seluruh anggota grup X (3 orang)" */
  reminderAudience?: string
}) {
  const [notes, setNotes] = useState(item?.notes || '')
  useEffect(() => {
    // Kunci gulir halaman di belakang modal agar form tidak ikut bergoyang di ponsel.
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])
  const [reminder, setReminder] = useState(item?.reminder || '30m')
  const [reminderAmount, setReminderAmount] = useState(String(item?.reminderAmount || 10))
  const [reminderUnit, setReminderUnit] = useState(item?.reminderUnit || 'minutes')
  const [date, setDate] = useState(item?.date?.slice(0, 10) || prefill?.date || todayKey())
  const [startTime, setStartTime] = useState(item?.startTime || prefill?.startTime || '09:00')
  const [endTime, setEndTime] = useState(item?.endTime || prefill?.endTime || '10:30')
  // Jadwal lebih dari 1 hari (atau melewati tengah malam).
  const [multiDay, setMultiDay] = useState(Boolean(item?.endDate))
  const [endDateInput, setEndDateInput] = useState(item?.endDate?.slice(0, 10) || '')
  const nextDay = /^\d{4}-\d{2}-\d{2}$/.test(date) ? addDaysKey(date, 1) : ''
  const endDate = multiDay ? (endDateInput > date ? endDateInput : nextDay) : ''
  // Jam selesai ≤ jam mulai tanpa pilihan multi-hari = otomatis berakhir keesokan harinya.
  const overnight = !multiDay && Boolean(startTime && endTime) && endTime <= startTime
  const effectiveEndDate = multiDay ? endDate || null : overnight ? nextDay || null : null
  const span =
    date && startTime && endTime
      ? spanOf({ date, endDate: effectiveEndDate, startTime, endTime })
      : null
  const totalDays = effectiveEndDate ? dayNumber(effectiveEndDate) - dayNumber(date) + 1 : 1
  const tooLong = totalDays > MAX_SCHEDULE_DAYS
  const [confirmOpen, setConfirmOpen] = useState(false)
  const pendingForm = useRef<FormData | null>(null)
  const confirmRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (confirmOpen) confirmRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [confirmOpen])
  // Bentrok dihitung per kalender: grup berbeda & agenda pribadi tidak saling mencampuri.
  const scopeWorkspaceId = item ? item.workspaceId : calendarWorkspaceId
  const isGroup = Boolean(scopeWorkspaceId)
  const scopeOwnerKey = item ? item.ownerProfileKey : calendarOwnerProfileKey
  const clashes = conflictsFor(
    {
      date,
      endDate: effectiveEndDate,
      startTime,
      endTime,
      excludeId: item?.id,
      workspaceId: scopeWorkspaceId,
      ownerProfileKey: scopeOwnerKey,
    },
    schedules,
  )
  // Bentrok lintas jenis (grup vs pribadi): hanya peringatan kuning, tetap boleh disimpan.
  const crossClashes = crossConflictsFor(
    {
      date,
      endDate: effectiveEndDate,
      startTime,
      endTime,
      excludeId: item?.id,
      workspaceId: scopeWorkspaceId,
    },
    schedules,
  )
  // Grup: bentrok di grup yang sama ditolak. Pribadi: hanya peringatan, tetap boleh disimpan.
  const blocked = isGroup && clashes.length > 0

  // Pratinjau pengingat — mengikuti pilihan pengingat, tanggal, dan jam mulai.
  const customAmount = Number(reminderAmount)
  const customValid = reminder !== 'custom' || (customAmount >= 1 && customAmount <= 999)
  const startInstant = /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(startTime)
    ? toInstant(date, startTime)
    : null
  const remindAt =
    startInstant && !Number.isNaN(startInstant.getTime()) && customValid
      ? new Date(startInstant.getTime() - reminderLeadMs(reminder, customAmount, reminderUnit))
      : null
  const leadLabel =
    reminder === 'custom'
      ? `${customAmount || 0} ${reminderUnit === 'hours' ? 'jam' : reminderUnit === 'seconds' ? 'detik' : 'menit'}`
      : reminder === '1h'
        ? '1 jam'
        : reminder === '15m'
          ? '15 menit'
          : '30 menit'
  const remindText = remindAt
    ? new Intl.DateTimeFormat(dateLocale(), {
        timeZone: 'Asia/Jakarta',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
        .format(remindAt)
        .replace(/\./g, ':')
    : ''
  const sinceRemind = remindAt ? Date.now() - remindAt.getTime() : 0
  const previewNote =
    remindAt && sinceRemind > 60 * 60_000
      ? 'Waktu pengingat sudah lewat — pengingat tidak akan terkirim.'
      : remindAt && sinceRemind >= 0
        ? 'Waktu pengingat sudah lewat — pengingat dikirim segera setelah jadwal disimpan.'
        : ''
  const freeToday = freeSlots(
    itemsOn(
      schedules.filter(
        (other) =>
          String(other.id) !== String(item?.id ?? '') &&
          scopeKey(other) ===
            scopeKey({ workspaceId: scopeWorkspaceId, ownerProfileKey: scopeOwnerKey }),
      ),
      date,
    ),
  )
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const submit = (formData: FormData) => {
    setError('')
    formData.set('reminder', reminder)
    formData.set('reminderAmount', reminderAmount)
    formData.set('reminderUnit', reminderUnit)
    formData.set('leaderName', item?.leaderName || calendarName)
    const targetWorkspaceId = item ? item.workspaceId : calendarWorkspaceId
    if (targetWorkspaceId) formData.set('workspaceId', targetWorkspaceId)
    else if (!item && calendarOwnerProfileKey) formData.set('ownerProfileKey', calendarOwnerProfileKey)
    if (item) formData.set('id', String(item.id))
    formData.set('endDate', effectiveEndDate || '')
    // Melewati tengah malam tanpa pilihan multi-hari → minta konfirmasi dulu.
    if (overnight) {
      pendingForm.current = formData
      setConfirmOpen(true)
      return
    }
    send(formData)
  }
  const send = (formData: FormData) => {
    startTransition(async () => {
      const result = item ? await updateSchedule(formData) : await createSchedule(formData)
      if (!result.success) return setError(result.error)
      onSaved(result.data)
      onClose()
    })
  }
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overscroll-none bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="max-h-[94dvh] w-full max-w-2xl touch-pan-y overflow-y-auto overflow-x-hidden overscroll-contain rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-7">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0088CC]">
              {item ? 'Atur Ulang Agenda' : 'Agenda Baru'}
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              {item ? 'Edit atau Reschedule' : 'Tambah Jadwal'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-xl text-slate-500"
          >
            ×
          </button>
        </div>
        <form
          // onSubmit (bukan action) agar isian tidak dikosongkan saat konfirmasi / error.
          onSubmit={(event) => {
            event.preventDefault()
            submit(new FormData(event.currentTarget))
          }}
          className="grid gap-4"
        >
          <label className="field-label">
            {tr('Judul')}
            <input
              name="title"
              required
              className="input mt-2"
              defaultValue={item?.title}
              placeholder={tr('Contoh: Rapat Koordinasi')}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field-label">
              {tr('Tanggal')}
              <input
                name="date"
                required
                type="date"
                min={item && dateKey(item.date) < todayKey() ? dateKey(item.date) : todayKey()}
                className="input mt-2"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </label>
            <label className="field-label">
              {tr('Jam Mulai–Selesai')}
              <div className="mt-2 flex items-center gap-2">
                <input
                  name="startTime"
                  required
                  type="time"
                  className="input"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                />
                <span className="text-slate-300">–</span>
                <input
                  name="endTime"
                  required
                  type="time"
                  className="input"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                />
              </div>
            </label>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <label className="flex cursor-pointer items-start gap-3 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={multiDay}
                onChange={(event) => {
                  setMultiDay(event.target.checked)
                  if (event.target.checked && !endDateInput) setEndDateInput(nextDay)
                }}
                className="mt-0.5 h-4 w-4 accent-[#1E3A8A]"
              />
              <span>
                {tr('Jadwal lebih dari 1 hari')}
                <span className="block text-xs font-normal text-slate-500">
                  {tr('Aktifkan bila kegiatan berlangsung beberapa hari, mis. mulai Senin 09:00 sampai Rabu 17:00.')}
                </span>
              </span>
            </label>
            {multiDay && (
              <label className="field-label mt-3 block">
                {tr('Sampai tanggal')}
                <input
                  type="date"
                  min={nextDay}
                  className="input mt-2"
                  value={endDate}
                  onChange={(event) => setEndDateInput(event.target.value)}
                />
              </label>
            )}
          </div>
          {span && effectiveEndDate && (
            <div
              role="status"
              className={`rounded-xl border p-3 text-xs ${tooLong ? 'border-red-300 bg-red-50 text-red-700' : 'border-amber-300 bg-amber-50 text-amber-800'}`}
            >
              <p className="flex items-center gap-1.5 font-bold">
                {tooLong ? <BanIcon /> : <ClockIcon />}
                {tooLong
                  ? `Maksimal ${MAX_SCHEDULE_DAYS} hari untuk satu jadwal`
                  : `Jadwal ini berlangsung ${totalDays} hari`}
              </p>
              {!tooLong && (
                <p className="mt-1">
                  {overnight &&
                    `Jam selesai (${endTime}) lebih awal dari jam mulai (${startTime}), jadi jadwal berakhir keesokan harinya. `}
                  Mulai {formatShortDate(date)} {startTime} WIB → selesai {formatShortDate(effectiveEndDate)}{' '}
                  {endTime} WIB (total {formatDuration(span.end - span.start)}).
                </p>
              )}
            </div>
          )}
          {clashes.length > 0 && (
            <div
              role="alert"
              className={`rounded-xl border p-3 text-xs ${isGroup ? 'border-red-300 bg-red-50 text-red-700' : 'border-amber-300 bg-amber-50 text-amber-800'}`}
            >
              <p className="flex items-start gap-1.5 font-bold">
                <span className="mt-0.5 shrink-0">{isGroup ? <BanIcon /> : <AlertTriangleIcon />}</span>
                {isGroup
                  ? `Jam bentrok di grup ${item?.leaderName || calendarName} — jadwal tidak dapat disimpan`
                  : 'Jam bentrok dengan agenda pribadi Anda yang lain'}
              </p>
              <p className="mt-1">
                Waktu {startTime}–{endTime} WIB pada {formatLongDate(date)}
                {effectiveEndDate ? ` s.d. ${formatLongDate(effectiveEndDate)}` : ''} bertabrakan dengan:
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {clashes.map((other) => (
                  <li key={other.id}>
                    <span className="font-bold">{other.title}</span> — {rangeLabel(other)} WIB
                    {other.location ? ` (${other.location})` : ''}
                  </li>
                ))}
              </ul>
              <p className="mt-1 font-semibold">
                {isGroup
                  ? 'Ubah tanggal atau jam hingga tidak bentrok.'
                  : 'Hanya peringatan — Anda tetap dapat menyimpan jika memang disengaja.'}
              </p>
            </div>
          )}
          {crossClashes.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800"
            >
              <p className="flex items-start gap-1.5 font-bold">
                <span className="mt-0.5 shrink-0">
                  <AlertTriangleIcon />
                </span>
                {isGroup ? 'Jam bentrok dengan Agenda Pribadi Anda' : 'Jam bentrok dengan jadwal grup'}
              </p>
              <p className="mt-1">
                Waktu {startTime}–{endTime} WIB pada {formatLongDate(date)}
                {effectiveEndDate ? ` s.d. ${formatLongDate(effectiveEndDate)}` : ''} bertabrakan dengan:
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {crossClashes.map((other) => (
                  <li key={other.id}>
                    <span className="font-bold">{other.title}</span> — {rangeLabel(other)} WIB
                    {` · ${other.leaderName}`}
                    {other.location ? ` (${other.location})` : ''}
                  </li>
                ))}
              </ul>
              <p className="mt-1 font-semibold">
                {tr('Hanya peringatan — Anda tetap dapat menyimpan jadwal ini jika memang disengaja.')}
              </p>
            </div>
          )}
          {clashes.length === 0 && crossClashes.length === 0 && freeToday.length > 0 && (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
              Jam kosong pada tanggal ini:{' '}
              {freeToday.map((slot) => `${slot.start}–${slot.end} (${formatDuration(slot.minutes)})`).join(' · ')}
            </p>
          )}
          <label className="field-label">
            {tr('Lokasi')}
            <input
              name="location"
              required
              className="input mt-2"
              defaultValue={item?.location}
              placeholder={tr('Masukkan lokasi agenda')}
            />
          </label>
          <label className="field-label">
            {tr('Catatan')}
            <textarea
              name="notes"
              maxLength={1000}
              className="input mt-2 min-h-20 resize-none"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={tr('Tambahkan catatan (opsional)')}
            />
            {notes.length > 800 && (
              <span className="mt-1 block text-right text-[10px] font-semibold text-slate-400">
                {notes.length}/1000
              </span>
            )}
          </label>
          <div>
            <p className="field-label mb-2">{tr('Pengingat Bot')}</p>
            <div className="flex flex-wrap gap-2">
              {[
                ['15m', '15m'],
                ['30m', '30m'],
                ['1h', '1j'],
                ['custom', 'Custom'],
              ].map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  onClick={() => setReminder(value)}
                  className={`rounded-full px-4 py-2 text-xs font-bold ${reminder === value ? 'bg-[#1E3A8A] text-white' : 'bg-slate-100 text-slate-500'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {reminder === 'custom' && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-blue-100 min-[420px]:grid-cols-[1fr_1.4fr] bg-blue-50/50 p-4">
              <label className="field-label">
                {tr('Durasi')}
                <input
                  value={reminderAmount}
                  onChange={(event) =>
                    setReminderAmount(event.target.value.replace(/\D/g, '').slice(0, 3))
                  }
                  required
                  min="1"
                  max="999"
                  inputMode="numeric"
                  className="input mt-2"
                />
              </label>
              <label className="field-label">
                {tr('Satuan')}
                <select
                  value={reminderUnit}
                  onChange={(event) => setReminderUnit(event.target.value)}
                  className="input mt-2"
                >
                  <option value="seconds">{tr('Detik')}</option>
                  <option value="minutes">{tr('Menit')}</option>
                  <option value="hours">{tr('Jam')}</option>
                </select>
              </label>
            </div>
          )}
          <div className="flex gap-3 rounded-xl border border-sky-100 bg-sky-50 p-4 text-[#0088CC]">
            <TelegramIcon className="h-5 w-5 shrink-0" />
            <p className="text-xs leading-relaxed">
              <span className="font-bold">{tr('Preview pengingat')}</span>
              <br />
              <span className="text-slate-600">
                {remindAt
                  ? `Bot Telegram akan mengirim pengingat ke ${reminderAudience || 'penerima agenda'} ${leadLabel} sebelum mulai, yaitu ${remindText} WIB.`
                  : 'Isi tanggal, jam mulai, dan durasi pengingat yang valid untuk melihat waktu pengiriman.'}
                {notes.trim() && ' Catatan jadwal ikut terkirim.'}
              </span>
              {previewNote && (
                <span className="mt-1 block font-semibold text-amber-700">{previewNote}</span>
              )}
            </p>
          </div>
          {error && (
            <p className="whitespace-pre-line rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
              {error}
            </p>
          )}
          {confirmOpen && span && effectiveEndDate && (
            <div
              role="alertdialog"
              ref={confirmRef}
              className="rounded-xl border-2 border-amber-400 bg-amber-50 p-4 text-sm text-amber-900"
            >
              <p className="font-bold">Jadwal ini akan menjadi {totalDays} hari. Lanjutkan?</p>
              <p className="mt-1 text-xs">
                {startTime} WIB ({formatShortDate(date)}) → {endTime} WIB ({formatShortDate(effectiveEndDate)}), total{' '}
                {formatDuration(span.end - span.start)}. Jam selesai lebih awal dari jam mulai, sehingga
                kegiatan berakhir di hari berikutnya.
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setConfirmOpen(false)
                    if (pendingForm.current) send(pendingForm.current)
                  }}
                  className="primary-button flex-1 justify-center py-2.5 disabled:opacity-60"
                >
                  Ya, buat jadwal {totalDays} hari
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className="flex-1 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-600 ring-1 ring-slate-200"
                >
                  {tr('Ubah jam')}
                </button>
              </div>
            </div>
          )}
          <button
            disabled={pending || blocked || tooLong || confirmOpen}
            className="primary-button mt-1 w-full justify-center py-3.5 disabled:opacity-60"
          >
            {pending
              ? 'Menyimpan...'
              : blocked
                ? 'Jam bentrok — ubah waktu'
                : item
                  ? 'Simpan Perubahan'
                  : 'Simpan Jadwal'}
          </button>
        </form>
      </div>
    </div>
  )
}
