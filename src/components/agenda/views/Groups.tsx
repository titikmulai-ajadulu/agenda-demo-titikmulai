import { useState } from 'react'
import { Mascot } from '../Mascot'
import type { InvitationItem, ProfileItem, WorkspaceItem } from '../types'
import { invitationIsForMe, myAgendaMembers, sharedAgendasFor } from '../utils'
import {
  PersonalAgendaModal,
  type PersonalAgendaMember,
  type PersonalAgendaSheet,
} from '../modals/PersonalAgendaModal'
import { Avatar, Header, UserPin } from '../ui'
import { ArrowRightIcon, Chevron, SearchIcon } from '../icons'
import { dateLocale, tr } from '@/components/agenda/i18n'

export function Groups({
  onCreateGroup,
  onJoin,
  onOpen,
  onInvitePersonal,
  onOpenPersonal,
  onApprove,
  onReject,
  onPersonalPolicyChange,
  onRemovePersonalMember,
  onLeavePersonal,
  profile,
  workspaces,
  invitations,
}: {
  onCreateGroup: () => void
  onJoin: () => void
  onOpen: (workspace: WorkspaceItem) => void
  onInvitePersonal: () => void
  /** Menjadikan agenda pribadi (nama kalender) sebagai kalender aktif */
  onOpenPersonal: (calendarName: string) => void
  onApprove: (id: string | number) => void
  onReject: (id: string | number) => void
  onPersonalPolicyChange: (policy: 'approval' | 'open') => void
  onRemovePersonalMember: (member: PersonalAgendaMember) => void
  onLeavePersonal: (ownerProfileKey: string, ownerName: string) => void
  profile: ProfileItem
  workspaces: WorkspaceItem[]
  invitations: InvitationItem[]
}) {
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState<'all' | 'personal'>('all')
  const [sort, setSort] = useState<'az' | 'oldest' | 'newest'>('newest')
  const [sheetTarget, setSheetTarget] = useState<
    { mode: 'mine' } | { mode: 'shared'; profileKey: string } | null
  >(null)
  const visibleWorkspaces = [...workspaces]
    .filter((workspace) =>
      `${workspace.name} ${workspace.ownerName} ${workspace.members.map((member) => `${member.name} ${member.position}`).join(' ')}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'az'
        ? a.name.localeCompare(b.name, 'id')
        : sort === 'oldest'
          ? Date.parse(a.createdAt) - Date.parse(b.createdAt)
          : Date.parse(b.createdAt) - Date.parse(a.createdAt),
    )
  const receivedPersonalAgendas = invitations.filter(
    (invitation) =>
      invitation.sourceType === 'personal' &&
      invitationIsForMe(invitation, profile) &&
      `${invitation.sourceProfileName || invitation.workspaceName} ${invitation.recipient}`
        .toLocaleLowerCase(dateLocale())
        .includes(search.toLocaleLowerCase(dateLocale())),
  )
  // Rekan yang sudah bergabung ke Agenda Pribadi saya → agenda saya tampil seperti grup.
  const myMembers = myAgendaMembers(invitations, profile)
  // Agenda Pribadi orang lain yang sudah saya terima → tampil sebagai grup atas nama pemiliknya.
  const sharedWithMe = sharedAgendasFor(invitations, profile).filter((agenda) =>
    agenda.name.toLocaleLowerCase(dateLocale()).includes(search.toLocaleLowerCase('id-ID')),
  )
  // Permintaan bergabung ke Agenda Pribadi saya (aturan "perlu persetujuan").
  const incomingPersonalRequests = invitations.filter(
    (invitation) =>
      invitation.sourceType === 'personal' &&
      invitation.requestType === 'join' &&
      invitation.status === 'pending' &&
      invitation.sourceProfileKey === profile.profileKey,
  )
  // Isi lembar anggota dihitung ulang tiap render, sehingga langsung ikut berubah setelah ada yang dikeluarkan.
  const allSharedAgendas = sharedAgendasFor(invitations, profile)
  const sharedTarget =
    sheetTarget?.mode === 'shared'
      ? allSharedAgendas.find((agenda) => agenda.profileKey === sheetTarget.profileKey)
      : undefined
  const sheet: PersonalAgendaSheet | null =
    sheetTarget?.mode === 'mine'
      ? {
          title: 'Agenda Pribadi Saya',
          isOwner: true,
          ownerName: profile.name,
          ownerProfileKey: profile.profileKey,
          members: myMembers.map((member) => ({
            id: member.id,
            name: member.name,
            avatarUrl: member.avatarUrl,
          })),
        }
      : sharedTarget
        ? {
            title: sharedTarget.name,
            isOwner: false,
            ownerName: sharedTarget.name,
            ownerProfileKey: sharedTarget.profileKey,
            ownerAvatarUrl: sharedTarget.avatarUrl,
            members: [{ id: 'me', name: profile.name, avatarUrl: profile.avatarUrl }],
          }
        : null
  const pendingPersonalAgendas = receivedPersonalAgendas.filter(
    (invitation) => invitation.status === 'pending' && invitation.requestType !== 'join',
  )
  const pendingDirectGroupInvitations = invitations.filter(
    (invitation) =>
      invitation.sourceType !== 'personal' &&
      invitation.requestType !== 'join' &&
      invitation.status === 'pending' &&
      invitationIsForMe(invitation, profile),
  )

  return (
    <main className="page-wrap">
      <Header
        eyebrow="Workspace"
        title={tr('Kalender AgendaIn')}
        action={
          <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:items-center">
            <button onClick={onJoin} className="secondary-button w-full justify-center sm:w-auto">
              {tr('Gabung Grup')}
            </button>
            <button
              onClick={onCreateGroup}
              className="primary-button w-full justify-center sm:w-auto"
            >
              + Buat Grup
            </button>
          </div>
        }
      />
      <div className="sticky top-0 z-20 -mx-2 mb-6 rounded-2xl border border-slate-200 bg-[#F8FAFC]/95 p-2 shadow-sm backdrop-blur sm:mx-0 sm:p-3">
        <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-400">
          <SearchIcon />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none"
            placeholder={tr('Cari nama grup, anggota, atau jabatan...')}
          />
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            onClick={() => setScope('all')}
            className={`rounded-full px-4 py-2 text-xs font-bold ${scope === 'all' ? 'bg-[#1E3A8A] text-white' : 'border border-slate-200 bg-white text-slate-500'}`}
          >
            {tr('Semua Grup')}
          </button>
          <button
            onClick={() => setScope('personal')}
            className={`rounded-full px-4 py-2 text-xs font-bold ${scope === 'personal' ? 'bg-[#1E3A8A] text-white' : 'border border-slate-200 bg-white text-slate-500'}`}
          >
            {tr('Agenda Pribadi')}
          </button>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as typeof sort)}
            className="ml-auto rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 outline-none"
          >
            <option value="az">{tr('Urut A–Z')}</option>
            <option value="oldest">{tr('Paling awal dibuat')}</option>
            <option value="newest">{tr('Paling akhir dibuat')}</option>
          </select>
        </div>
      </div>
      {(scope === 'all' || scope === 'personal') && (
        <section className="mb-7">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
            {tr('Agenda Pribadi')}
          </p>
          {myMembers.length === 0 ? (
            <article className="rounded-2xl border-2 border-blue-100 bg-gradient-to-r from-blue-50 to-white p-5 shadow-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <Avatar size="lg" profile={profile} />
                <div className="min-w-0 flex-1">
                  <h2 className="font-bold text-slate-900">{tr('Agenda Pribadi Saya')}</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {profile.name} · {profile.title || 'Jabatan belum diatur'}
                  </p>
                  <div className="mt-2">
                    <UserPin value={profile.userPin} compact />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <button
                    onClick={onInvitePersonal}
                    className="rounded-lg border border-blue-200 bg-white px-4 py-2 text-xs font-bold text-[#1E3A8A]"
                  >
                    {tr('Undang Rekan')}
                  </button>
                  <button
                    onClick={() => setSheetTarget({ mode: 'mine' })}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600"
                  >
                    {tr('Atur Akses')}
                  </button>
                </div>
              </div>
            </article>
          ) : (
            <button
              onClick={() => {
                onOpenPersonal('Pribadi Saya')
                setSheetTarget({ mode: 'mine' })
              }}
              className="group-card w-full text-left md:max-w-md"
            >
              <div className="flex items-start gap-3">
                <Avatar size="lg" profile={profile} />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-bold text-slate-900">{tr('Agenda Pribadi Saya')}</h3>
                  <p className="mt-0.5 truncate text-xs text-slate-400">
                    {profile.name} · {profile.title || 'Jabatan belum diatur'}
                  </p>
                </div>
                <Chevron />
              </div>
              <div className="mt-4 flex items-center -space-x-2">
                <Avatar size="sm" profile={profile} />
                {myMembers.slice(0, 3).map((member) => (
                  <Avatar
                    key={member.id}
                    size="sm"
                    profile={{
                      id: member.id,
                      name: member.name,
                      email: '',
                      avatarUrl: member.avatarUrl,
                    }}
                  />
                ))}
                <span className="pl-4 text-xs font-semibold text-slate-500">
                  {myMembers.length + 1} anggota
                </span>
              </div>
              <div className="mt-4 flex items-center gap-1 border-t border-slate-100 pt-3 text-xs font-bold text-[#1E3A8A]">
                {tr('Lihat nama anggota')}
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </div>
            </button>
          )}
          {incomingPersonalRequests.map((request) => (
            <article
              key={request.id}
              className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                    {tr('Menunggu Persetujuan')}
                  </p>
                  <h3 className="mt-1 text-sm font-bold text-slate-900">{request.recipient}</h3>
                  <p className="mt-1 text-xs text-slate-500">{tr('Ingin bergabung ke Agenda Pribadi Anda.')}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => onApprove(request.id)} className="primary-button">
                    {tr('Setujui')}
                  </button>
                  <button onClick={() => onReject(request.id)} className="secondary-button">
                    {tr('Tolak')}
                  </button>
                </div>
              </div>
            </article>
          ))}
          {pendingPersonalAgendas.map((invitation) => (
            <article
              key={invitation.id}
              className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                    {tr('Undangan Agenda Pribadi')}
                  </p>
                  <h3 className="mt-1 text-sm font-bold text-slate-900">
                    {invitation.sourceProfileName || invitation.workspaceName}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Dikirim oleh akun {invitation.sourceProfileName || invitation.workspaceName}
                  </p>
                </div>
                <button onClick={() => onApprove(invitation.id)} className="primary-button">
                  {tr('Terima Agenda')}
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
      {scope === 'all' && pendingDirectGroupInvitations.length > 0 && (
        <section className="mb-7">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
            {tr('Undangan Grup untuk Anda')}
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {pendingDirectGroupInvitations.map((invitation) => (
              <article
                key={invitation.id}
                className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  {tr('Perlu Persetujuan Anda')}
                </p>
                <h3 className="mt-1 font-bold text-slate-900">{invitation.workspaceName}</h3>
                <p className="mt-1 text-xs text-slate-500">{tr('Anda diundang langsung ke grup ini.')}</p>
                <button onClick={() => onApprove(invitation.id)} className="primary-button mt-4">
                  {tr('Terima Undangan')}
                </button>
              </article>
            ))}
          </div>
        </section>
      )}
      {scope === 'all' && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
              {tr('Kalender yang Anda Kelola')}
            </p>
            <span className="text-xs text-slate-400">
              {visibleWorkspaces.length + sharedWithMe.length} grup
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {sharedWithMe.map((agenda) => (
              <button
                key={`personal-${agenda.profileKey}`}
                onClick={() => {
                  onOpenPersonal(agenda.name)
                  setSheetTarget({ mode: 'shared', profileKey: agenda.profileKey })
                }}
                className="group-card text-left"
              >
                <div className="flex items-start gap-3">
                  <Avatar
                    size="md"
                    profile={{
                      id: agenda.profileKey,
                      name: agenda.name,
                      email: '',
                      avatarUrl: agenda.avatarUrl,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-bold text-slate-900">{agenda.name}</h3>
                    <p className="mt-0.5 truncate text-xs text-slate-400">{tr('Agenda Pribadi dibagikan')}</p>
                  </div>
                  <Chevron />
                </div>
                <div className="mt-4 flex items-center gap-1 border-t border-slate-100 pt-3 text-xs font-bold text-[#1E3A8A]">
                  {tr('Lihat nama anggota')}
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </div>
              </button>
            ))}
            {visibleWorkspaces.map((workspace) => {
              const members = workspace.members.length
                ? workspace.members
                : [
                    {
                      name: workspace.ownerName,
                      position: profile.title || 'Pembuat Grup',
                      isCreator: true,
                      avatarUrl: profile.avatarUrl,
                    },
                  ]
              return (
                <button
                  key={workspace.id}
                  onClick={() => onOpen(workspace)}
                  className="group-card text-left"
                >
                  <div className="flex items-start gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-bold text-[#1E3A8A]">
                      {workspace.name
                        .split(' ')
                        .map((part) => part[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-bold text-slate-900">
                        {workspace.name}
                      </h3>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        Dibuat{' '}
                        {new Date(workspace.createdAt).toLocaleDateString(dateLocale(), {
                          dateStyle: 'medium',
                        })}
                      </p>
                    </div>
                    <Chevron />
                  </div>
                  <div className="mt-4 flex items-center -space-x-2">
                    {members.slice(0, 4).map((member) => (
                      <span
                        key={`${member.profileKey || member.name}-${member.position}`}
                        title={`${member.name} · ${member.position}`}
                        className="inline-block"
                      >
                        <Avatar
                          size="sm"
                          profile={{
                            id: member.id || member.name,
                            name: member.name,
                            email: member.email || '',
                            avatarUrl: member.avatarUrl,
                          }}
                        />
                      </span>
                    ))}
                    <span className="pl-4 text-xs font-semibold text-slate-500">
                      {members.length} anggota
                    </span>
                  </div>
                  <div className="mt-4 flex items-center gap-1 border-t border-slate-100 pt-3 text-xs font-bold text-[#1E3A8A]">
                    {tr('Lihat nama dan jabatan')}
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </div>
                </button>
              )
            })}
            {visibleWorkspaces.length === 0 && sharedWithMe.length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <Mascot />
                <p className="font-bold text-slate-700">{tr('Belum ada grup')}</p>
                <button onClick={onCreateGroup} className="primary-button mt-4">
                  + Buat Grup
                </button>
              </div>
            )}
          </div>
        </section>
      )}
      {sheet && (
        <PersonalAgendaModal
          sheet={sheet}
          profile={profile}
          onClose={() => setSheetTarget(null)}
          onInvite={onInvitePersonal}
          onPolicyChange={onPersonalPolicyChange}
          onRemoveMember={onRemovePersonalMember}
          onLeave={() => {
            if (sheet.ownerProfileKey) onLeavePersonal(sheet.ownerProfileKey, sheet.ownerName)
            setSheetTarget(null)
          }}
        />
      )}
    </main>
  )
}
