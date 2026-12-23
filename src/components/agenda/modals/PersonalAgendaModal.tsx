import type { ProfileItem } from '../types'
import { Avatar, UserPin } from '../ui'
import { tr } from '@/components/agenda/i18n'

export type PersonalAgendaMember = {
  /** id undangan anggota (dipakai untuk mengeluarkan) */
  id: string | number
  name: string
  avatarUrl?: string | null
}

export type PersonalAgendaSheet = {
  title: string
  isOwner: boolean
  ownerName: string
  ownerProfileKey?: string
  ownerAvatarUrl?: string | null
  members: PersonalAgendaMember[]
}

const policies = [
  {
    value: 'open' as const,
    label: 'Langsung bergabung',
    hint: 'Siapa pun yang memakai PIN atau tautan Anda langsung menjadi anggota.',
  },
  {
    value: 'approval' as const,
    label: 'Perlu persetujuan',
    hint: 'Permintaan masuk menunggu Setujui / Tolak dari Anda.',
  },
]

export function PersonalAgendaModal({
  sheet,
  profile,
  onClose,
  onInvite,
  onPolicyChange,
  onRemoveMember,
  onLeave,
}: {
  sheet: PersonalAgendaSheet
  profile: ProfileItem
  onClose: () => void
  onInvite: () => void
  onPolicyChange: (policy: 'approval' | 'open') => void
  onRemoveMember: (member: PersonalAgendaMember) => void
  onLeave: () => void
}) {
  const policy = profile.personalJoinPolicy === 'open' ? 'open' : 'approval'
  const total = sheet.members.length + 1
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0088CC]">
              {tr('Agenda Pribadi')}
            </p>
            <h2 className="mt-1 truncate text-xl font-bold text-slate-900">{sheet.title}</h2>
            <p className="mt-1 text-xs text-slate-400">{total} anggota</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Tutup')}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-xl text-slate-500"
          >
            ×
          </button>
        </div>
        {sheet.isOwner && (
          <div className="mt-3">
            <UserPin value={profile.userPin} compact />
          </div>
        )}
        {sheet.isOwner && (
          <section className="mt-5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {tr('Aturan bergabung')}
            </p>
            <div className="mt-2 grid gap-2">
              {policies.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => policy !== option.value && onPolicyChange(option.value)}
                  aria-pressed={policy === option.value}
                  className={`rounded-xl border p-3 text-left transition ${policy === option.value ? 'border-[#1E3A8A] bg-blue-50/60' : 'border-slate-200 bg-white'}`}
                >
                  <span className="text-xs font-bold text-slate-800">{option.label}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">{option.hint}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        <ul className="mt-5 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200">
          <li className="flex items-center gap-3 p-3.5">
            <Avatar
              size="sm"
              profile={{
                id: sheet.ownerProfileKey || sheet.ownerName,
                name: sheet.ownerName,
                email: '',
                avatarUrl: sheet.isOwner ? profile.avatarUrl : sheet.ownerAvatarUrl,
              }}
            />
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-slate-800">
              {sheet.ownerName}
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-emerald-700">
              {tr('Pemilik')}
            </span>
          </li>
          {sheet.members.map((member) => (
            <li key={member.id} className="flex items-center gap-3 p-3.5">
              <Avatar
                size="sm"
                profile={{
                  id: member.id,
                  name: member.name,
                  email: '',
                  avatarUrl: member.avatarUrl,
                }}
              />
              <span className="min-w-0 flex-1 truncate text-sm font-bold text-slate-800">
                {member.name}
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-slate-600">
                {tr('Anggota')}
              </span>
              {sheet.isOwner && (
                <button
                  type="button"
                  onClick={() => onRemoveMember(member)}
                  className="rounded-lg px-2 py-1.5 text-xs font-bold text-red-500 hover:bg-red-50"
                >
                  {tr('Keluarkan')}
                </button>
              )}
            </li>
          ))}
        </ul>
        {sheet.isOwner ? (
          <button
            onClick={() => {
              onClose()
              onInvite()
            }}
            className="primary-button mt-5 w-full justify-center py-3.5"
          >
            + Undang Rekan
          </button>
        ) : (
          <button
            type="button"
            onClick={onLeave}
            className="mt-5 w-full rounded-xl border border-red-200 py-3 text-xs font-bold text-red-600 hover:bg-red-50"
          >
            {tr('Keluar dari agenda ini')}
          </button>
        )}
      </div>
    </div>
  )
}
