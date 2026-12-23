import { useState } from 'react'
import type { InvitationItem, ProfileItem, WorkspaceItem, WorkspaceMember } from '../types'
import { Avatar, Header } from '../ui'
import { copyWithFeedback } from '../clipboard'
import { ArrowLeftIcon, CopyIcon, MegaphoneIcon } from '../icons'
import { tr } from '@/components/agenda/i18n'

export function Members({
  workspace,
  profile,
  onBack,
  onInvite,
  onBroadcast,
  invitations,
  onApprove,
  onReject,
  onRename,
  onAccessChange,
  onSetOwner,
  onRemoveMember,
  onLeave,
  onDelete,
}: {
  workspace: WorkspaceItem
  profile: ProfileItem
  onBack: () => void
  onInvite: () => void
  onBroadcast: () => void
  invitations: InvitationItem[]
  onApprove: (id: string | number) => void
  onReject: (id: string | number) => void
  onRename: (name: string) => void
  onAccessChange: (inviteCode: string, joinPolicy: 'approval' | 'open') => void
  onSetOwner: (memberId: string) => void
  onRemoveMember: (member: WorkspaceMember) => void
  onLeave: () => void
  onDelete: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [name, setName] = useState(workspace.name)
  const [inviteCode, setInviteCode] = useState(workspace.inviteCode)
  const [joinPolicy, setJoinPolicy] = useState<'approval' | 'open'>(
    workspace.joinPolicy === 'open' ? 'open' : 'approval',
  )
  const members = workspace.members.length
    ? workspace.members
    : [
        {
          id: 'creator-fallback',
          profileKey: profile.profileKey,
          name: workspace.ownerName,
          email: profile.email,
          position: profile.title || 'Jabatan belum diatur',
          isCreator: true,
          avatarUrl: profile.avatarUrl,
        },
      ]
  const pendingInvitations = invitations.filter(
    (item) =>
      item.status === 'pending' &&
      (item.workspaceId === String(workspace.id) ||
        (!item.workspaceId && item.workspaceName === workspace.name)),
  )
  const isOwner = workspace.ownerProfileKey
    ? workspace.ownerProfileKey === profile.profileKey
    : members.some((member) => member.profileKey === profile.profileKey && member.isCreator)
  const isCreator = members.some(
    (member) => member.profileKey === profile.profileKey && Boolean(member.isCreator),
  )
  // Hanya pembuat atau pemilik grup yang bisa mengubah pengaturan grup & mengirim pengumuman.
  const canManageGroup = isOwner || isCreator
  const joinRequests = canManageGroup
    ? pendingInvitations.filter((item) => item.requestType === 'join')
    : []
  const directInvitations = pendingInvitations.filter((item) => item.requestType !== 'join')
  const owner =
    members.find((member) => member.profileKey === workspace.ownerProfileKey) ||
    members.find((member) => member.name === workspace.ownerName)

  return (
    <main className="page-wrap">
      <button
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#1E3A8A]"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        {tr('Kembali ke daftar grup')}
      </button>
      <Header eyebrow="Detail Grup" title={workspace.name} />
      <section className="mb-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 md:grid-cols-2">
        <label className="field-label">
          {tr('Nama Grup')}
          <div className="mt-2 flex">
            <input
              value={name}
              disabled={!canManageGroup}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              className={`input ${canManageGroup ? 'rounded-r-none' : 'cursor-not-allowed bg-slate-50 text-slate-500'}`}
            />
            {canManageGroup && (
              <button
                onClick={() => onRename(name)}
                disabled={!name.trim() || name === workspace.name}
                className="rounded-r-xl bg-[#1E3A8A] px-4 text-xs font-bold text-white disabled:bg-slate-300"
              >
                {tr('Simpan')}
              </button>
            )}
          </div>
        </label>
        <label className="field-label">
          {tr('Pemilik Grup')}
          <select
            disabled={!canManageGroup}
            value={owner?.id || ''}
            onChange={(event) => onSetOwner(event.target.value)}
            className="input mt-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
          >
            <option value="" disabled>
              {tr('Pilih anggota')}
            </option>
            {members
              .filter((member) => member.id && member.id !== 'creator-fallback')
              .map((member) => (
                <option key={member.id} value={member.id || ''}>
                  {member.name} · {member.position}
                </option>
              ))}
          </select>
        </label>
        <label className="field-label">
          {tr('Kode Grup')}
          <input
            disabled={!canManageGroup}
            value={inviteCode}
            onChange={(event) =>
              setInviteCode(
                event.target.value
                  .toUpperCase()
                  .replace(/[^A-Z0-9-]/g, '')
                  .slice(0, 12),
              )
            }
            minLength={6}
            maxLength={12}
            className="input mt-2 font-bold tracking-[0.14em] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
          />
        </label>
        <label className="field-label">
          {tr('Persetujuan Gabung via Kode / Tautan')}
          <select
            disabled={!canManageGroup}
            value={joinPolicy}
            onChange={(event) => setJoinPolicy(event.target.value as 'approval' | 'open')}
            className="input mt-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
          >
            <option value="approval">{tr('Harus disetujui pembuat / pemilik')}</option>
            <option value="open">{tr('Langsung menjadi anggota')}</option>
          </select>
        </label>
        {canManageGroup && (
          <div className="flex justify-end md:col-span-2">
            <button
              onClick={() => onAccessChange(inviteCode, joinPolicy)}
              disabled={
                inviteCode.length < 6 ||
                (inviteCode === workspace.inviteCode &&
                  joinPolicy === (workspace.joinPolicy === 'open' ? 'open' : 'approval'))
              }
              className="primary-button disabled:opacity-50"
            >
              {tr('Simpan Kode & Persetujuan')}
            </button>
          </div>
        )}
        <label className="field-label md:col-span-2">
          {tr('Tautan Undangan')}
          <div className="mt-2 flex">
            <input
              className="input rounded-r-none bg-slate-50"
              readOnly
              value={workspace.inviteLink}
            />
            <button
              onClick={() => {
                copyWithFeedback(
                  new URL(workspace.inviteLink, window.location.origin).toString(),
                  'Tautan',
                ).then((ok) => ok && setCopied(true))
              }}
              className="flex items-center gap-2 rounded-r-xl bg-[#1E3A8A] px-4 text-xs font-bold text-white"
            >
              <CopyIcon />
              {copied ? 'Disalin' : 'Salin'}
            </button>
          </div>
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
          <p className="text-xs text-slate-500">
            Dibuat oleh{' '}
            <span className="font-bold text-slate-700">
              {members.find((member) => member.isCreator)?.name || workspace.ownerName}
            </span>{' '}
            · Pemilik saat ini{' '}
            <span className="font-bold text-slate-700">{owner?.name || workspace.ownerName}</span>
          </p>
          {canManageGroup && (
            <div className="flex flex-col items-end gap-1">
              <button
                onClick={onDelete}
                disabled={members.length > 1}
                className="rounded-xl border border-red-200 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
              >
                {tr('Hapus Grup')}
              </button>
              {members.length > 1 && (
                <span className="max-w-56 text-right text-[10px] text-slate-400">
                  {tr('Bisa dihapus setelah semua anggota lain keluar.')}
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold text-slate-900">
          Nama dan Jabatan{' '}
          <span className="ml-1 text-sm font-medium text-slate-400">({members.length})</span>
        </h2>
      </div>

      {/* Tombol Pengumuman & + Undang Anggota berdampingan kanan-kiri di bawah Nama dan Jabatan */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
        {canManageGroup && (
          <button
            onClick={onBroadcast}
            className="secondary-button w-full justify-center gap-2 sm:w-auto"
          >
            <MegaphoneIcon className="h-4 w-4 shrink-0" />
            <span>{tr('Pengumuman')}</span>
          </button>
        )}
        <button
          onClick={onInvite}
          className={`primary-button w-full justify-center sm:w-auto ${!canManageGroup ? 'col-span-2' : ''}`}
        >
          + Undang Anggota
        </button>
      </div>

      {joinRequests.map((request) => (
        <section
          key={request.id}
          className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                {tr('Menunggu Persetujuan')}
              </p>
              <p className="mt-1 text-sm font-bold text-slate-800">{request.recipient}</p>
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
        </section>
      ))}
      {directInvitations.map((request) => (
        <section
          key={request.id}
          className="mb-4 rounded-2xl border border-blue-100 bg-blue-50/60 p-4"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A]">
            {tr('Undangan Langsung')}
          </p>
          <p className="mt-1 text-sm font-bold text-slate-800">{request.recipient}</p>
          <p className="mt-1 text-xs text-slate-500">
            {tr('Menunggu persetujuan dari pengguna yang diundang.')}
          </p>
        </section>
      ))}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {members.map((member) => (
          <div
            key={member.id || member.profileKey || member.name}
            className="flex flex-col gap-3 border-b border-slate-100 p-4 last:border-0 sm:flex-row sm:items-center sm:p-5"
          >
            <Avatar
              size="md"
              profile={{
                id: member.id || member.name,
                name: member.name,
                email: member.email || '',
                avatarUrl:
                  member.profileKey === profile.profileKey ? profile.avatarUrl : member.avatarUrl,
              }}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className="max-w-full truncate text-sm font-bold text-slate-800">{member.name}</p>
                {member.isCreator && (
                  <span className="rounded-full bg-blue-50 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#1E3A8A]">
                    {tr('Pembuat')}
                  </span>
                )}
                {member.profileKey === workspace.ownerProfileKey && (
                  <span className="rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                    {tr('Pemilik')}
                  </span>
                )}
                {!member.isCreator && member.profileKey !== workspace.ownerProfileKey && (
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-slate-600">
                    {tr('Anggota')}
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-slate-400">
                {member.email || 'Email tidak tersedia'}
              </p>
            </div>
            <div className="w-full rounded-xl bg-slate-50 px-3 py-2 sm:w-auto sm:min-w-44">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                {tr('Jabatan dari Profil')}
              </p>
              <p className="mt-1 text-xs font-bold text-slate-700">{member.position}</p>
            </div>
            {canManageGroup && !member.isCreator && member.id && (
              <button
                onClick={() => onRemoveMember(member)}
                className="self-start rounded-lg px-3 py-2 text-xs font-bold text-red-500 hover:bg-red-50 sm:self-auto"
              >
                {tr('Keluarkan')}
              </button>
            )}
          </div>
        ))}
      </section>
      <div className="mt-6 flex justify-center">
        <button
          onClick={onLeave}
          className="rounded-xl border border-red-200 px-5 py-2.5 text-xs font-bold text-red-600 hover:bg-red-50"
        >
          {tr('Keluar dari Grup')}
        </button>
      </div>
    </main>
  )
}
