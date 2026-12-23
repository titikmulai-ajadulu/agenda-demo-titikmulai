import { useState, useTransition } from 'react'
import {
  createInvitation,
} from '@/components/agenda/clientActions'
import type { InvitationItem, InviteSource } from '../types'
import { copyWithFeedback } from '../clipboard'
import { CopyIcon, PeopleIcon } from '../icons'
import { tr } from '@/components/agenda/i18n'

export function InviteModal({
  onClose,
  source,
  onNotice,
  onCreated,
}: {
  onClose: () => void
  source: InviteSource
  onNotice: (message: string) => void
  onCreated: (item: InvitationItem) => void
}) {
  const [copied, setCopied] = useState(false)
  const [method, setMethod] = useState<'pin' | 'google' | 'link'>('pin')
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const isPersonal = source.type === 'personal'
  const sourceName = isPersonal ? source.name : source.workspace.name
  const workspaceId = isPersonal ? undefined : String(source.workspace.id)
  const rawLink = isPersonal ? source.inviteLink : source.workspace.inviteLink
  const inviteLink =
    rawLink.startsWith('/') && typeof window !== 'undefined'
      ? `${window.location.origin}${rawLink}`
      : rawLink
  const ready = method === 'pin' ? value.length === 6 : value.includes('@')

  const submitInvite = () => {
    setError('')
    const formData = new FormData()
    formData.set('sourceType', isPersonal ? 'personal' : 'workspace')
    if (workspaceId) formData.set('workspaceId', workspaceId)
    formData.set('method', method)
    formData.set(method === 'pin' ? 'userPin' : 'recipient', value)
    startTransition(async () => {
      const result = await createInvitation(formData)
      if (!result.success) return setError(result.error)
      onCreated({
        id: result.data.id,
        workspaceName: sourceName,
        workspaceId,
        sourceType: isPersonal ? 'personal' : 'workspace',
        sourceProfileKey: isPersonal ? source.profileKey : undefined,
        sourceProfileName: isPersonal ? source.name : undefined,
        requestType: 'direct',
        method,
        recipient: result.data.recipient,
        status: 'pending',
      })
      onClose()
      onNotice(`Undangan untuk ${result.data.recipient} terkirim lewat notifikasi dan Telegram.`)
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 backdrop-blur-[2px] sm:items-center sm:p-5"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl sm:p-6">
        <div className="flex justify-between">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-[#1E3A8A]">
            <PeopleIcon />
          </div>
          <button onClick={onClose} aria-label={tr('Tutup')} className="text-2xl text-slate-400">
            ×
          </button>
        </div>
        <h2 className="mt-5 text-xl font-bold text-slate-900">
          {isPersonal ? 'Undang ke Agenda Pribadi' : 'Undang Rekan ke Grup'}
        </h2>
        <p className="mt-1 text-xs font-bold text-[#0088CC]">{sourceName}</p>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {(
            [
              ['pin', 'PIN'],
              ['google', 'Akun Google'],
              ['link', 'Tautan'],
            ] as const
          ).map(([option, label]) => (
            <button
              key={option}
              onClick={() => {
                setMethod(option)
                setValue('')
                setError('')
              }}
              className={`rounded-xl px-2 py-2.5 text-xs font-bold ${method === option ? 'bg-[#1E3A8A] text-white' : 'bg-slate-100 text-slate-500'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {method === 'pin' && (
          <label className="field-label mt-4">
            {tr('PIN rekan (6 digit)')}
            <input
              value={value}
              onChange={(event) => setValue(event.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="off"
              className="input mt-2 text-center font-bold tracking-[0.2em]"
              placeholder="000000"
            />
            <span className="mt-1.5 block text-[11px] font-medium text-slate-400">
              {tr('PIN ada di Pengaturan Profil rekan Anda.')}
            </span>
          </label>
        )}
        {method === 'google' && (
          <label className="field-label mt-4">
            {tr('Email akun Google')}
            <input
              type="email"
              value={value}
              onChange={(event) => setValue(event.target.value.trim())}
              className="input mt-2"
              placeholder="nama@gmail.com"
            />
          </label>
        )}
        {method === 'link' && (
          <div className="mt-4">
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1.5">
              <input
                className="min-w-0 flex-1 bg-transparent px-2 text-xs text-slate-600 outline-none"
                readOnly
                value={inviteLink}
                aria-label={tr('Tautan undangan')}
                onFocus={(event) => event.currentTarget.select()}
              />
              <button
                onClick={() => {
                  copyWithFeedback(inviteLink, 'Tautan').then((ok) => ok && setCopied(true))
                }}
                className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#1E3A8A] shadow-sm"
              >
                <CopyIcon />
                {copied ? 'Tersalin' : 'Salin'}
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              {isPersonal
                ? 'Siapa pun yang membuka tautan ini perlu persetujuan Anda sebelum bisa melihat Agenda Pribadi.'
                : 'Pengguna yang membuka tautan akan bergabung sesuai aturan persetujuan grup.'}
            </p>
          </div>
        )}

        {error && <p className="mt-3 text-xs font-semibold text-red-500">{error}</p>}
        {method === 'link' ? (
          <button onClick={onClose} className="secondary-button mt-5 w-full justify-center py-3.5">
            {tr('Selesai')}
          </button>
        ) : (
          <button
            onClick={submitInvite}
            disabled={pending || !ready}
            className="primary-button mt-5 w-full justify-center py-3.5 disabled:opacity-50"
          >
            {pending ? 'Mengirim...' : 'Kirim Undangan'}
          </button>
        )}
      </div>
    </div>
  )
}
