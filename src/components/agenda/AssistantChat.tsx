'use client'

import { useEffect, useRef, useState } from 'react'
import { answerLocally, NOT_UNDERSTOOD, QUICK_REPLIES } from './assistant'
import { MicIcon, SendIcon, SparkleIcon } from './icons'
import { createRecognition, normalizeSpeech, speechErrorMessage, speechSupported, type Recognition } from './speech'
import { createSchedule, deleteSchedule, updateSchedule } from './clientActions'
import { describePlan, findTargets, looksLikeManage, planMove, type ManageKind, type MovePlan } from './assistantActions'
import { confirmText, draftToSentence, looksLikeAdd, parseAddRequest, parseWhen, pickCalendar, type CalendarOption, type DraftSchedule, type When } from '@/lib/botSchedule'
import { overlaps } from './timeline'
import { tr, usePreferences } from './i18n'
import type { ProfileItem, ScheduleItem } from './types'

type Message = {
  id: number
  from: 'user' | 'bot'
  text: string
  /** Kartu konfirmasi "tambah jadwal" */
  draft?: DraftSchedule
  calendar?: CalendarOption
  state?: 'pending' | 'saving' | 'saved' | 'cancelled' | 'edited'
  /** Kartu hapus / kosongkan / pindahkan jadwal */
  manage?: Manage
}

type Candidate = {
  item: ScheduleItem
  state: 'idle' | 'confirmDelete' | 'confirmMove' | 'working' | 'deleted' | 'moved' | 'failed'
  plan?: MovePlan
  error?: string
}
type Manage = { kind: ManageKind; destination: When | null; candidates: Candidate[]; bulk?: 'idle' | 'confirm' | 'working' }

const ADD_INTENT = /^\/?tambah\b|^(buat|bikin|catat)\s+(jadwal|agenda|kegiatan)\b/i

function Avatar({ className = 'h-9 w-9' }: { className?: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-blue-50 text-[#1E3A8A] ${className}`}>
      {failed ? (
        <SparkleIcon />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- webp animasi
        <img src="/maskot1.png" alt="" draggable={false} onError={() => setFailed(true)} className="h-full w-full object-cover" />
      )}
    </span>
  )
}

export { Avatar as AssistantAvatar }

const rowLabel = (item: ScheduleItem) =>
  `${item.date.slice(0, 10)} ${item.startTime}–${item.endDate && item.endDate.slice(0, 10) !== item.date.slice(0, 10) ? `${item.endDate.slice(0, 10)} ` : ''}${item.endTime}`

function ManageCard({
  manage,
  onDelete,
  onConfirmDelete,
  onMove,
  onConfirmMove,
  onCancelRow,
  onBulk,
}: {
  manage: Manage
  onDelete: (c: Candidate) => void
  onConfirmDelete: (c: Candidate) => void
  onMove: (c: Candidate) => void
  onConfirmMove: (c: Candidate) => void
  onCancelRow: (c: Candidate) => void
  onBulk: (step: 'confirm' | 'cancel' | 'run') => void
}) {
  const btn = 'rounded-lg px-3 py-1.5 text-[11px] font-bold disabled:opacity-60'
  const open = manage.candidates.filter((c) => c.state === 'idle' || c.state === 'confirmDelete')
  return (
    <div className="mt-2 space-y-2">
      {manage.candidates.map((candidate) => (
        <div key={String(candidate.item.id)} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <p className="text-xs font-bold text-slate-800">{candidate.item.title}</p>
          <p className="text-[11px] text-slate-500">
            {rowLabel(candidate.item)} · {candidate.item.location}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {candidate.state === 'idle' && (
              <>
                {manage.kind !== 'move' && (
                  <button type="button" onClick={() => onDelete(candidate)} className={`${btn} border border-red-200 text-red-600`}>
                    {tr('Hapus')}
                  </button>
                )}
                {manage.kind !== 'delete' && (
                  <button type="button" onClick={() => onMove(candidate)} className={`${btn} bg-[#1E3A8A] text-white`}>
                    {tr('Pindahkan')}
                  </button>
                )}
              </>
            )}
            {candidate.state === 'confirmDelete' && (
              <>
                <span className="text-[11px] font-semibold text-red-600">{tr('Yakin hapus?')}</span>
                <button type="button" onClick={() => onConfirmDelete(candidate)} className={`${btn} bg-red-600 text-white`}>
                  {tr('Ya, hapus')}
                </button>
                <button type="button" onClick={() => onCancelRow(candidate)} className={`${btn} border border-slate-200 text-slate-600`}>
                  {tr('Batal')}
                </button>
              </>
            )}
            {candidate.state === 'confirmMove' && candidate.plan && (
              <>
                <span className="text-[11px] font-semibold text-slate-700">
                  {tr('Pindah ke')} {describePlan(candidate.plan)}?
                </span>
                <button type="button" onClick={() => onConfirmMove(candidate)} className={`${btn} bg-[#1E3A8A] text-white`}>
                  {tr('Ya, pindahkan')}
                </button>
                <button type="button" onClick={() => onCancelRow(candidate)} className={`${btn} border border-slate-200 text-slate-600`}>
                  {tr('Batal')}
                </button>
              </>
            )}
            {candidate.state === 'working' && <span className="text-[11px] text-slate-500">{tr('Memproses...')}</span>}
            {candidate.state === 'deleted' && <span className="text-[11px] font-bold text-emerald-600">{tr('Dihapus')}</span>}
            {candidate.state === 'moved' && <span className="text-[11px] font-bold text-emerald-600">{tr('Dipindahkan')}</span>}
            {candidate.state === 'failed' && (
              <>
                <span className="text-[11px] text-red-600">{candidate.error || tr('Gagal')}</span>
                <button type="button" onClick={() => onCancelRow(candidate)} className={`${btn} border border-slate-200 text-slate-600`}>
                  {tr('Coba lagi')}
                </button>
              </>
            )}
          </div>
        </div>
      ))}
      {manage.kind !== 'move' && open.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {manage.bulk === 'confirm' ? (
            <>
              <span className="text-[11px] font-semibold text-red-600">{tr('Hapus semua jadwal di atas?')}</span>
              <button type="button" onClick={() => onBulk('run')} className={`${btn} bg-red-600 text-white`}>
                {tr('Ya, hapus semua')}
              </button>
              <button type="button" onClick={() => onBulk('cancel')} className={`${btn} border border-slate-200 text-slate-600`}>
                {tr('Batal')}
              </button>
            </>
          ) : (
            <button type="button" disabled={manage.bulk === 'working'} onClick={() => onBulk('confirm')} className={`${btn} border border-red-200 text-red-600`}>
              {tr('Hapus semua')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function AssistantChat({
  open,
  onOpen,
  onClose,
  schedules,
  profile,
  onScheduleSaved,
  onScheduleDeleted,
  calendars,
  activeCalendar,
}: {
  open: boolean
  onOpen: () => void
  onClose: () => void
  schedules: ScheduleItem[]
  profile: ProfileItem
  onScheduleSaved?: (item: ScheduleItem) => void
  onScheduleDeleted?: (id: string | number) => void
  calendars: CalendarOption[]
  activeCalendar: string
}) {
  const { prefs } = usePreferences()
  const [micSupported, setMicSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const [micError, setMicError] = useState('')
  const recognitionRef = useRef<Recognition | null>(null)
  const [micPerm, setMicPerm] = useState<'granted' | 'denied' | 'prompt' | ''>('')
  useEffect(() => {
    setMicSupported(speechSupported())
    // Hanya membaca status izin (tidak meminta izin). Browser yang menentukan apakah izin diingat.
    try {
      let status: PermissionStatus | null = null
      const read = () => status && setMicPerm(status.state as 'granted' | 'denied' | 'prompt')
      navigator.permissions
        ?.query({ name: 'microphone' as PermissionName })
        .then((result) => {
          status = result
          read()
          result.onchange = read
        })
        .catch(() => {})
    } catch {}
  }, [])
  const stopListening = () => {
    recognitionRef.current?.abort()
    recognitionRef.current = null
    setListening(false)
  }
  // Mikrofon harus mati saat panel ditutup / komponen dilepas.
  useEffect(() => {
    if (!open) stopListening()
    return stopListening
  }, [open])
  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop()
      return
    }
    setMicError('')
    const recognition = createRecognition(prefs.lang === 'en' ? 'en-US' : 'id-ID')
    if (!recognition) return setMicError('Perangkat/browser ini belum mendukung input suara.')
    const base = input.trim()
    recognition.onresult = (event) => {
      let transcript = ''
      for (let i = 0; i < event.results.length; i += 1) transcript += event.results[i][0].transcript
      setInput(normalizeSpeech(`${base} ${transcript}`).slice(0, 500))
    }
    recognition.onerror = (event) => setMicError(speechErrorMessage(event.error))
    recognition.onend = () => {
      recognitionRef.current = null
      setListening(false)
      inputRef.current?.focus()
    }
    recognitionRef.current = recognition
    try {
      recognition.start()
      setListening(true)
    } catch {
      recognitionRef.current = null
      setMicError('Mikrofon tidak dapat dimulai. Coba lagi.')
    }
  }

  const firstName = (profile.name || '').split(' ')[0]
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const idRef = useRef(1)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const schedulesRef = useRef(schedules)
  schedulesRef.current = schedules

  // Kolom ketik melebar ke bawah (bukan ke samping) saat teks sudah tidak muat.
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 152)}px`
  }, [input, open])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages, open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const lock = window.matchMedia('(max-width: 1023px)').matches
    if (lock) document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  const push = (from: Message['from'], text: string, extra: Partial<Message> = {}) =>
    setMessages((list) => [...list, { id: idRef.current++, from, text, ...extra }])
  const patch = (id: number, changes: Partial<Message>) =>
    setMessages((list) => list.map((message) => (message.id === id ? { ...message, ...changes } : message)))

  const save = async (message: Message) => {
    const draft = message.draft
    if (!draft || message.state === 'saving' || message.state === 'saved') return
    patch(message.id, { state: 'saving' })
    const form = new FormData()
    form.set('title', draft.title)
    form.set('date', draft.date)
    form.set('endDate', draft.endDate || '')
    form.set('startTime', draft.startTime)
    form.set('endTime', draft.endTime)
    form.set('location', draft.location)
    form.set('notes', draft.notes || '')
    form.set('reminder', '30m')
    const target = message.calendar
    if (target?.workspaceId) form.set('workspaceId', target.workspaceId)
    else if (target?.ownerProfileKey) form.set('ownerProfileKey', target.ownerProfileKey)
    const result = await createSchedule(form) // toast berhasil/gagal ditampilkan oleh clientActions
    if (result.success) {
      onScheduleSaved?.(result.data)
      patch(message.id, { state: 'saved' })
      push('bot', `Jadwal tersimpan di kalender ${target?.label || activeCalendar}. Pengingat 30 menit sebelum mulai.`)
    } else {
      patch(message.id, { state: 'pending' })
      push('bot', result.error)
    }
  }

  const pendingMoveRef = useRef<ScheduleItem | null>(null)

  const patchCandidate = (messageId: number, itemId: string | number, changes: Partial<Candidate>) =>
    setMessages((list) =>
      list.map((message) =>
        message.id === messageId && message.manage
          ? {
              ...message,
              manage: {
                ...message.manage,
                candidates: message.manage.candidates.map((c) => (c.item.id === itemId ? { ...c, ...changes } : c)),
              },
            }
          : message,
      ),
    )
  const patchManage = (messageId: number, changes: Partial<Manage>) =>
    setMessages((list) =>
      list.map((message) =>
        message.id === messageId && message.manage ? { ...message, manage: { ...message.manage, ...changes } } : message,
      ),
    )

  const removeItem = async (messageId: number, item: ScheduleItem) => {
    patchCandidate(messageId, item.id, { state: 'working' })
    const result = await deleteSchedule(item.id) // toast ditampilkan oleh clientActions
    if (result.success) {
      onScheduleDeleted?.(item.id)
      patchCandidate(messageId, item.id, { state: 'deleted' })
      return true
    }
    patchCandidate(messageId, item.id, { state: 'failed', error: result.error })
    return false
  }

  const removeAll = async (message: Message) => {
    if (!message.manage) return
    patchManage(message.id, { bulk: 'working' })
    for (const candidate of message.manage.candidates) {
      if (candidate.state === 'idle' || candidate.state === 'confirmDelete') await removeItem(message.id, candidate.item)
    }
    patchManage(message.id, { bulk: 'idle' })
  }

  const startMove = (message: Message, candidate: Candidate) => {
    const destination = message.manage?.destination
    if (!destination) {
      pendingMoveRef.current = candidate.item
      push('bot', `Pindahkan "${candidate.item.title}" ke kapan? Contoh: besok jam 10-11, atau Senin 13:00. Ketik "batal" untuk membatalkan.`)
      inputRef.current?.focus()
      return
    }
    const planned = planMove(candidate.item, destination)
    if (!planned.ok) return push('bot', planned.error)
    patchCandidate(message.id, candidate.item.id, { state: 'confirmMove', plan: planned.plan })
  }

  const confirmMove = async (messageId: number, candidate: Candidate) => {
    const plan = candidate.plan
    if (!plan) return
    const item = candidate.item
    patchCandidate(messageId, item.id, { state: 'working' })
    const form = new FormData()
    form.set('id', String(item.id))
    form.set('title', item.title)
    form.set('date', plan.date)
    form.set('endDate', plan.endDate || '')
    form.set('startTime', plan.startTime)
    form.set('endTime', plan.endTime)
    form.set('location', item.location)
    form.set('notes', item.notes || '')
    form.set('reminder', item.reminder || '30m')
    if (item.reminderAmount) form.set('reminderAmount', String(item.reminderAmount))
    if (item.reminderUnit) form.set('reminderUnit', item.reminderUnit)
    form.set('leaderName', item.leaderName)
    const result = await updateSchedule(form)
    if (result.success) {
      onScheduleSaved?.(result.data)
      patchCandidate(messageId, item.id, { state: 'moved', item: result.data })
    } else patchCandidate(messageId, item.id, { state: 'failed', error: result.error })
  }

  const ask = (raw: string) => {
    const text = raw.trim().slice(0, 500)
    if (!text) return
    stopListening()
    setInput('')
    push('user', text)
    // Menunggu tujuan waktu untuk memindahkan jadwal
    if (pendingMoveRef.current) {
      const item = pendingMoveRef.current
      if (/^(batal|tidak jadi|cancel)\b/i.test(text)) {
        pendingMoveRef.current = null
        return push('bot', 'Baik, pemindahan dibatalkan.')
      }
      const when = parseWhen(text)
      if (!when) return push('bot', 'Waktu belum terbaca. Contoh: besok jam 10-11, atau Senin 13:00. Ketik "batal" untuk membatalkan.')
      const planned = planMove(item, when)
      if (!planned.ok) return push('bot', planned.error)
      pendingMoveRef.current = null
      return push('bot', `Pindahkan "${item.title}" ke ${describePlan(planned.plan)}?`, {
        manage: { kind: 'move', destination: when, candidates: [{ item, state: 'confirmMove', plan: planned.plan }] },
      })
    }
    if (!ADD_INTENT.test(text) && looksLikeManage(text)) {
      const found = findTargets(text, schedulesRef.current, calendars, activeCalendar)
      if (!found.ok) return push('bot', found.error)
      const header =
        found.kind === 'delete'
          ? 'Jadwal yang akan dihapus'
          : found.kind === 'move'
            ? 'Jadwal yang akan dipindahkan'
            : 'Jadwal yang menempati waktu itu'
      return push('bot', `${header} (${found.calendarLabel}${found.description ? ` · ${found.description}` : ''}):`, {
        manage: { kind: found.kind, destination: found.destination, candidates: found.items.map((item) => ({ item, state: 'idle' as const })) },
      })
    }
    if (ADD_INTENT.test(text) || looksLikeAdd(text)) {
      // Kalender tujuan: yang disebut pengguna ("di kalender saya", "di grup A"), jika tidak, kalender aktif.
      const picked = pickCalendar(text, calendars)
      const target =
        picked.calendar || calendars.find((option) => option.label === activeCalendar) || calendars.find((option) => option.kind === 'personal')
      const parsed = parseAddRequest(picked.text)
      if (!parsed.ok) {
        return push('bot', /^Cara menambah jadwal/.test(parsed.error) ? `${parsed.error}\n\nKalender: sebut "di kalender saya" atau "di grup Nama". Jika tidak disebut, dipakai kalender aktif (${activeCalendar}).` : parsed.error)
      }
      if (!target) return push('bot', 'Kalender tujuan tidak ditemukan.')
      const clash = schedulesRef.current.find(
        (item) => item.status !== 'cancelled' && item.leaderName === target.label && overlaps(item, parsed.draft),
      )
      const warning = clash ? `Peringatan: bentrok dengan "${clash.title}" (${clash.startTime}–${clash.endTime}).` : undefined
      const label = target.label === activeCalendar && !picked.calendar ? `${target.label} (kalender aktif)` : target.label
      return push('bot', confirmText(parsed.draft, warning, label), { draft: parsed.draft, calendar: target, state: 'pending' })
    }
    push('bot', answerLocally(text, schedulesRef.current)?.text ?? NOT_UNDERSTOOD)
    inputRef.current?.focus()
  }

  return (
    <>
      {/* Tombol mengambang (desktop). Di HP tombol ada di tengah navbar. */}
      {!open && (
        <button
          type="button"
          onClick={onOpen}
          aria-label={tr('Buka Asisten AgendaIn')}
          className="fixed bottom-6 right-6 z-40 hidden items-center gap-2 rounded-full bg-[#1E3A8A] py-2 pl-2 pr-4 text-sm font-bold text-white shadow-[0_10px_30px_rgba(19,43,107,0.35)] transition hover:scale-[1.03] hover:bg-[#162f73] lg:flex"
        >
          <Avatar className="h-9 w-9 bg-white" />
          {tr('Asisten')}
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label={tr('Asisten AgendaIn')}
          className="fixed inset-0 z-[55] flex flex-col bg-white lg:inset-auto lg:bottom-6 lg:right-6 lg:h-[600px] lg:max-h-[calc(100dvh-3rem)] lg:w-[400px] lg:overflow-hidden lg:rounded-2xl lg:border lg:border-slate-200 lg:shadow-2xl"
        >
          <div className="flex shrink-0 items-center gap-3 border-b border-slate-100 bg-[#132B6B] px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white lg:pt-3">
            <Avatar className="h-10 w-10 bg-white" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{tr('Asisten AgendaIn')}</p>
              <p className="text-[11px] text-blue-100">{tr('Tanya jam kosong, jadwal, atau fitur')}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Tutup')}
              className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-xl transition hover:bg-white/20"
            >
              ×
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-slate-50 px-4 py-4">
            <div className="flex gap-2">
              <Avatar className="h-8 w-8" />
              <div className="max-w-[85%] whitespace-pre-line rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-sm text-slate-700 shadow-sm">
                {tr('Halo')}{firstName ? ` ${firstName}` : ''}! {tr('Saya asisten AgendaIn. Pilih pertanyaan cepat di bawah atau ketik sendiri.')}
              </div>
            </div>
            {messages.map((message) =>
              message.from === 'user' ? (
                <div key={message.id} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-line break-words rounded-2xl rounded-tr-sm bg-[#1E3A8A] px-3.5 py-2.5 text-sm text-white">
                    {message.text}
                  </div>
                </div>
              ) : (
                <div key={message.id} className="flex gap-2">
                  <Avatar className="h-8 w-8" />
                  <div className="max-w-[85%] whitespace-pre-line break-words rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-sm text-slate-700 shadow-sm">
                    {message.text}
                    {message.manage && (
                      <ManageCard
                        manage={message.manage}
                        onDelete={(candidate) => patchCandidate(message.id, candidate.item.id, { state: 'confirmDelete' })}
                        onConfirmDelete={(candidate) => removeItem(message.id, candidate.item)}
                        onMove={(candidate) => startMove(message, candidate)}
                        onConfirmMove={(candidate) => confirmMove(message.id, candidate)}
                        onCancelRow={(candidate) => patchCandidate(message.id, candidate.item.id, { state: 'idle', plan: undefined })}
                        onBulk={(step) => (step === 'confirm' ? patchManage(message.id, { bulk: 'confirm' }) : step === 'cancel' ? patchManage(message.id, { bulk: 'idle' }) : removeAll(message))}
                      />
                    )}
                    {message.draft && (
                      <div className="mt-3 flex gap-2">
                        {message.state === 'saved' ? (
                          <span className="text-xs font-bold text-emerald-600">{tr('Tersimpan')}</span>
                        ) : message.state === 'cancelled' ? (
                          <span className="text-xs font-bold text-slate-400">{tr('Dibatalkan')}</span>
                        ) : message.state === 'edited' ? (
                          <span className="text-xs font-bold text-slate-400">{tr('Diubah — perbaiki teks di bawah lalu kirim lagi')}</span>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={message.state === 'saving'}
                              onClick={() => save(message)}
                              className="rounded-xl bg-[#1E3A8A] px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
                            >
                              {message.state === 'saving' ? tr('Menyimpan...') : tr('Simpan')}
                            </button>
                            <button
                              type="button"
                              disabled={message.state === 'saving'}
                              onClick={() => {
                                if (!message.draft) return
                                const label = message.calendar && message.calendar.label !== activeCalendar ? message.calendar.label : undefined
                                setInput(draftToSentence(message.draft, label).slice(0, 500))
                                patch(message.id, { state: 'edited' })
                                inputRef.current?.focus()
                              }}
                              className="rounded-xl border border-blue-200 px-4 py-2 text-xs font-bold text-[#1E3A8A]"
                            >
                              {tr('Ubah')}
                            </button>
                            <button
                              type="button"
                              disabled={message.state === 'saving'}
                              onClick={() => patch(message.id, { state: 'cancelled' })}
                              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                            >
                              {tr('Batal')}
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ),
            )}
            <div ref={endRef} />
          </div>

          <div className="shrink-0 border-t border-slate-100 bg-white">
            <div className="flex gap-2 overflow-x-auto px-3 pt-3 [scrollbar-width:none]">
              {QUICK_REPLIES.map((reply) => (
                <button
                  key={reply}
                  type="button"
                  onClick={() => ask(reply)}
                  className="shrink-0 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] transition hover:bg-blue-100 disabled:opacity-50"
                >
                  {tr(reply)}
                </button>
              ))}
            </div>
            {!listening && !micError && micSupported && micPerm === 'prompt' && (
              <p className="px-4 pt-2 text-[11px] leading-snug text-slate-500">
                {tr('Saat browser meminta izin mikrofon, pilih "Izinkan" (bukan "Izinkan kali ini") agar tidak ditanya lagi.')}
              </p>
            )}
            {!listening && !micError && micSupported && micPerm === 'denied' && (
              <p className="px-4 pt-2 text-[11px] leading-snug text-red-500">
                {tr('Izin mikrofon diblokir. Buka ikon gembok di address bar → Izin → Mikrofon → Izinkan.')}
              </p>
            )}
            {(listening || micError) && (
              <p
                aria-live="polite"
                className={`px-4 pt-2 text-[11px] leading-snug ${micError ? 'text-red-500' : 'text-slate-500'}`}
              >
                {micError
                  ? tr(micError)
                  : tr('Mendengarkan… ucapkan jadwal atau pertanyaan Anda. Suara diproses oleh layanan pengenalan suara browser; yang terkirim ke AgendaIn hanya teks.')}
              </p>
            )}
            <form
              onSubmit={(event) => {
                event.preventDefault()
                ask(input)
              }}
              className="flex items-end gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"
            >
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  // Enter = kirim, Shift+Enter = baris baru (jangan kirim saat memilih huruf lewat IME).
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    ask(input)
                  }
                }}
                maxLength={500}
                placeholder={listening ? tr('Mendengarkan…') : tr('Tulis pertanyaan…')}
                className="input min-w-0 flex-1 resize-none !py-2.5 leading-snug"
                style={{ maxHeight: '9.5rem' }}
              />
              {micSupported && (
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-pressed={listening}
                  aria-label={listening ? tr('Hentikan mikrofon') : tr('Bicara')}
                  title={listening ? tr('Hentikan mikrofon') : tr('Bicara')}
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border transition ${listening ? 'animate-pulse border-red-300 bg-red-50 text-red-600' : 'border-slate-200 bg-white text-[#1E3A8A] hover:bg-slate-50'}`}
                >
                  <MicIcon className="h-5 w-5" />
                </button>
              )}
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label={tr('Kirim')}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#1E3A8A] text-white transition hover:bg-[#162f73] disabled:bg-slate-300"
              >
                <SendIcon className="h-5 w-5" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
