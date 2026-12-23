'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import {
  approveInvitation,
  deleteSchedule,
  respondAttendance,
  deleteWorkspace,
  getSnapshot,
  markNotificationsRead,
  rejectInvitation,
  leavePersonalAgenda,
  leaveWorkspace,
  removePersonalMember,
  removeWorkspaceMember,
  renameWorkspace,
  requestPersonalAccess,
  setWorkspaceOwner,
  updatePersonalAccess,
  updateWorkspaceAccess,
} from '@/components/agenda/clientActions'
import { AssistantChat } from './agenda/AssistantChat'
import { usePreferences } from './agenda/i18n'
import { useLiveSync } from './agenda/useLiveSync'
import { sharedAgendasFor } from './agenda/utils'
import type { ActivityLogItem, InvitationItem, InviteSource, NotificationItem, ProfileItem, ScheduleItem, View, WorkspaceItem, WorkspaceMember } from './agenda/types'
import { AutoUpdate } from './agenda/AutoUpdate'
import { Login } from './agenda/views/Login'
import { Setup } from './agenda/views/Setup'
import { AppDialog, Sidebar } from './agenda/ui'
import { Schedule } from './agenda/views/Schedule'
import { Groups } from './agenda/views/Groups'
import { Members } from './agenda/views/Members'
import { Recap } from './agenda/views/Recap'
import { Logs } from './agenda/views/Logs'
import { ScheduleModal } from './agenda/modals/ScheduleModal'
import { BroadcastModal } from './agenda/modals/BroadcastModal'
import { InviteModal } from './agenda/modals/InviteModal'
import { CreateGroupModal } from './agenda/modals/CreateGroupModal'
import { JoinCodeModal } from './agenda/modals/JoinCodeModal'
import { ProfileModal } from './agenda/modals/ProfileModal'

export type {
  ActivityLogItem,
  InvitationItem,
  NotificationItem,
  ProfileItem,
  ScheduleItem,
  WorkspaceItem,
  WorkspaceMember,
} from './agenda/types'

export default function AgendaApp({
  initialSchedules,
  initialProfile,
  initialInvitations,
  initialWorkspaces,
  initialActivityLogs,
  initialNotifications,
  isAuthenticated = false,
  telegramBotUsername,
}: {
  initialSchedules: ScheduleItem[]
  initialProfile: ProfileItem
  initialInvitations: InvitationItem[]
  initialWorkspaces: WorkspaceItem[]
  initialActivityLogs: ActivityLogItem[]
  initialNotifications: NotificationItem[]
  isAuthenticated?: boolean
  telegramBotUsername?: string
}) {
  const [assistantOpen, setAssistantOpen] = useState(false)
  usePreferences() // render ulang seluruh tampilan saat bahasa berubah
  const [view, setView] = useState<View>(
    !isAuthenticated ? 'login' : !initialProfile.telegramConnected ? 'setup' : 'schedule',
  )
  // Penanda perubahan lokal: hasil sinkronisasi yang sudah usang tidak boleh menimpa aksi pengguna.
  const dirtyAt = useRef(0)
  const [schedules, setSchedulesRaw] = useState(initialSchedules)
  const [profile, setProfile] = useState(initialProfile)
  const [invitations, setInvitationsRaw] = useState(initialInvitations)
  const [notifications, setNotificationsRaw] = useState(initialNotifications)
  const [workspaces, setWorkspacesRaw] = useState(initialWorkspaces)
  const setSchedules: typeof setSchedulesRaw = (value) => {
    dirtyAt.current = Date.now()
    setSchedulesRaw(value)
  }
  const setInvitations: typeof setInvitationsRaw = (value) => {
    dirtyAt.current = Date.now()
    setInvitationsRaw(value)
  }
  const setNotifications: typeof setNotificationsRaw = (value) => {
    dirtyAt.current = Date.now()
    setNotificationsRaw(value)
  }
  const setWorkspaces: typeof setWorkspacesRaw = (value) => {
    dirtyAt.current = Date.now()
    setWorkspacesRaw(value)
  }
  const [selectedWorkspace, setSelectedWorkspace] = useState<WorkspaceItem | null>(null)
  const [activeCalendar, setActiveCalendar] = useState(initialWorkspaces[0]?.name || 'Pribadi Saya')
  const [scheduleModal, setScheduleModal] = useState<ScheduleItem | 'new' | null>(null)
  const [schedulePrefill, setSchedulePrefill] = useState<
    { date: string; startTime: string; endTime: string } | undefined
  >(undefined)
  const [inviteModal, setInviteModal] = useState<InviteSource | null>(null)
  const [createGroupModal, setCreateGroupModal] = useState(false)
  const [joinModal, setJoinModal] = useState<string | null>(null)
  const [profileModal, setProfileModal] = useState(false)
  const [broadcastTarget, setBroadcastTarget] = useState<WorkspaceItem | null>(null)
  const [focusDate, setFocusDate] = useState<{ date: string; n: number } | null>(null)
  const [dialog, setDialog] = useState<{
    message: string
    confirmId?: string | number
    confirmAction?: () => void
    confirmLabel?: string
  } | null>(null)
  const [pending, startTransition] = useTransition()
  useEffect(() => {
    // Tautan undangan (?join=KODE atau ?share=PIN). Jika belum login, simpan dulu
    // lalu proses setelah login Google selesai.
    const params = new URLSearchParams(window.location.search)
    let join = params.get('join')?.toUpperCase().slice(0, 12) || null
    let share = params.get('share')?.slice(0, 6) || null
    try {
      if (!isAuthenticated) {
        if (join) sessionStorage.setItem('agendain_join', join)
        if (share) sessionStorage.setItem('agendain_share', share)
        return
      }
      join = join || sessionStorage.getItem('agendain_join')
      share = share || sessionStorage.getItem('agendain_share')
      sessionStorage.removeItem('agendain_join')
      sessionStorage.removeItem('agendain_share')
    } catch {
      // penyimpanan sesi tidak tersedia — lanjut tanpa
    }
    if (join || share) window.history.replaceState(null, '', window.location.pathname)
    if (join) setJoinModal(join)
    if (share) {
      requestPersonalAccess(share).then((result) =>
        setDialog({
          message: result.success
            ? result.data.status === 'existing'
              ? `Anda sudah memiliki akses atau permintaan ke Agenda Pribadi ${result.data.ownerName}.`
              : result.data.status === 'joined'
                ? `Anda sekarang tergabung di Agenda Pribadi ${result.data.ownerName}.`
                : `Permintaan akses terkirim ke ${result.data.ownerName} dan menunggu persetujuan.`
            : result.error,
        }),
      )
    }
  }, [isAuthenticated])
  // Sinkronisasi langsung: perubahan dari pengguna lain, Telegram, atau cron muncul tanpa reload.
  const lastSnapshot = useRef({ schedules: '', workspaces: '', invitations: '', notifications: '' })
  const syncNow = async () => {
    const startedAt = Date.now()
    const result = await getSnapshot()
    if (!result.success) {
      if (result.error.includes('Sesi berakhir')) window.location.assign('/')
      return
    }
    if (dirtyAt.current > startedAt) return // ada aksi lokal selama permintaan → tunggu putaran berikutnya
    const data = result.data
    const changed = (key: keyof typeof lastSnapshot.current, value: unknown) => {
      const json = JSON.stringify(value)
      if (lastSnapshot.current[key] === json) return false
      lastSnapshot.current[key] = json
      return true
    }
    if (changed('schedules', data.schedules)) setSchedulesRaw(data.schedules)
    if (changed('workspaces', data.workspaces)) {
      setWorkspacesRaw(data.workspaces)
      setSelectedWorkspace((current) =>
        current ? (data.workspaces.find((item) => item.id === current.id) ?? null) : current,
      )
    }
    if (changed('invitations', data.invitations)) setInvitationsRaw(data.invitations)
    if (changed('notifications', data.notifications)) setNotificationsRaw(data.notifications)
    setProfile((current) =>
      current.telegramConnected === data.telegramConnected
        ? current
        : { ...current, telegramConnected: data.telegramConnected },
    )
  }
  // Agenda Pribadi milik orang lain yang sudah dibagikan kepada saya (tampil sebagai kalender tersendiri).
  const sharedAgendas = useMemo(
    () => sharedAgendasFor(invitations, profile),
    [invitations, profile],
  )
  useLiveSync({
    enabled: isAuthenticated && view !== 'login' && view !== 'setup',
    onTick: syncNow,
  })
  useEffect(() => {
    // Grup yang sedang dibuka hilang (dikeluarkan/dihapus) → kembali ke daftar grup.
    if (view === 'members' && !selectedWorkspace) setView('groups')
  }, [view, selectedWorkspace])
  useEffect(() => {
    // Kalender aktif sudah tidak ada → kembali ke Agenda Pribadi.
    if (
      activeCalendar !== 'Pribadi Saya' &&
      !workspaces.some((item) => item.name === activeCalendar) &&
      !sharedAgendas.some((agenda) => agenda.name === activeCalendar)
    ) {
      setActiveCalendar('Pribadi Saya')
    }
  }, [workspaces, sharedAgendas, activeCalendar])
  const readNotifications = () => {
    setNotifications((items) => items.map((item) => ({ ...item, read: true })))
    markNotificationsRead()
  }
  const personalInviteSource: InviteSource = {
    type: 'personal',
    name: profile.name,
    profileKey: profile.profileKey || '',
    inviteLink: `/?share=${profile.userPin || ''}`,
  }
  const decideRequest = (id: string | number, decision: 'approved' | 'rejected') => {
    if (decision === 'approved') return approveRequest(id)
    startTransition(async () => {
      const result = await rejectInvitation(id)
      if (result.success) {
        setInvitations((items) =>
          items.map((item) => (item.id === id ? { ...item, status: 'rejected' } : item)),
        )
      } else setDialog({ message: result.error })
    })
  }
  const changePersonalPolicy = (policy: 'approval' | 'open') => {
    startTransition(async () => {
      const result = await updatePersonalAccess(policy)
      if (!result.success) return setDialog({ message: result.error })
      setProfile((current) => ({ ...current, personalJoinPolicy: result.data.personalJoinPolicy }))
    })
  }
  const requestRemovePersonalMember = (member: { id: string | number; name: string }) => {
    setDialog({
      message: `Keluarkan ${member.name} dari Agenda Pribadi Anda?`,
      confirmLabel: 'Keluarkan',
      confirmAction: () => {
        setDialog(null)
        startTransition(async () => {
          const result = await removePersonalMember(member.id)
          if (!result.success) return setDialog({ message: result.error })
          const target = invitations.find((item) => item.id === member.id)
          setInvitations((items) =>
            items.map((item) =>
              item.sourceType === 'personal' &&
              item.sourceProfileKey === profile.profileKey &&
              item.status === 'approved' &&
              (item.id === member.id ||
                (target?.recipientProfileKey &&
                  item.recipientProfileKey === target.recipientProfileKey) ||
                item.recipient.toLowerCase() === target?.recipient.toLowerCase())
                ? { ...item, status: 'rejected' }
                : item,
            ),
          )
        })
      },
    })
  }
  const requestLeavePersonal = (ownerProfileKey: string, ownerName: string) => {
    setDialog({
      message: `Keluar dari Agenda Pribadi ${ownerName}? Jadwalnya tidak akan tampil lagi di kalender Anda.`,
      confirmLabel: 'Keluar',
      confirmAction: () => {
        setDialog(null)
        startTransition(async () => {
          const result = await leavePersonalAgenda(ownerProfileKey)
          if (!result.success) return setDialog({ message: result.error })
          setInvitations((items) =>
            items.map((item) =>
              item.sourceType === 'personal' &&
              item.sourceProfileKey === ownerProfileKey &&
              item.status === 'approved' &&
              (item.recipientProfileKey === profile.profileKey ||
                item.recipient.toLowerCase() === profile.email.toLowerCase())
                ? { ...item, status: 'rejected' }
                : item,
            ),
          )
          setSchedules((items) =>
            items.filter((item) => item.workspaceId || item.ownerProfileKey !== ownerProfileKey),
          )
          setActiveCalendar('Pribadi Saya')
        })
      },
    })
  }
  const activeWorkspaceId = workspaces.find((workspace) => workspace.name === activeCalendar)?.id
  const activeOwnerProfileKey =
    sharedAgendas.find((agenda) => agenda.name === activeCalendar)?.profileKey ||
    profile.profileKey
  const removeSchedule = (id: string | number) => {
    setDialog({ message: 'Hapus jadwal ini? Tindakan ini tidak dapat dibatalkan.', confirmId: id })
  }
  const confirmRemove = (id: string | number) => {
    setDialog(null)
    startTransition(async () => {
      const result = await deleteSchedule(id)
      if (result.success) setSchedules((items) => items.filter((item) => item.id !== id))
      else setDialog({ message: result.error })
    })
  }
  const respondSchedule = (id: string | number, response: 'attending' | 'declined') => {
    startTransition(async () => {
      const result = await respondAttendance(id, response)
      if (result.success) {
        setSchedules((items) => items.map((item) => (item.id === id ? result.data : item)))
      } else setDialog({ message: result.error })
    })
  }
  const approveRequest = (id: string | number) => {
    startTransition(async () => {
      const result = await approveInvitation(id)
      if (result.success) {
        setInvitations((items) =>
          items.map((item) => (item.id === id ? { ...item, status: 'approved' } : item)),
        )
        if (result.data.workspaceId && result.data.member) {
          setWorkspaces((items) =>
            items.map((workspace) =>
              String(workspace.id) === result.data.workspaceId
                ? { ...workspace, members: [...workspace.members, result.data.member!] }
                : workspace,
            ),
          )
          setSelectedWorkspace((workspace) =>
            workspace && String(workspace.id) === result.data.workspaceId
              ? { ...workspace, members: [...workspace.members, result.data.member!] }
              : workspace,
          )
        }
        setDialog({ message: 'Permintaan bergabung telah disetujui melalui aplikasi.' })
      } else setDialog({ message: result.error })
    })
  }
  const changeWorkspaceAccess = (inviteCode: string, joinPolicy: 'approval' | 'open') => {
    if (!selectedWorkspace) return
    startTransition(async () => {
      const result = await updateWorkspaceAccess(selectedWorkspace.id, inviteCode, joinPolicy)
      if (!result.success) return setDialog({ message: result.error })
      const patch = result.data
      setWorkspaces((items) =>
        items.map((workspace) =>
          workspace.id === selectedWorkspace.id ? { ...workspace, ...patch } : workspace,
        ),
      )
      setSelectedWorkspace((workspace) => (workspace ? { ...workspace, ...patch } : workspace))
      setDialog({ message: 'Kode dan aturan persetujuan grup berhasil diperbarui.' })
    })
  }
  const renameSelectedWorkspace = (name: string) => {
    if (!selectedWorkspace) return
    const previousName = selectedWorkspace.name
    startTransition(async () => {
      const result = await renameWorkspace(selectedWorkspace.id, name)
      if (!result.success) return setDialog({ message: result.error })
      const update = (workspace: WorkspaceItem) =>
        workspace.id === selectedWorkspace.id ? { ...workspace, name } : workspace
      setWorkspaces((items) => items.map(update))
      setSelectedWorkspace((workspace) => (workspace ? { ...workspace, name } : workspace))
      if (activeCalendar === previousName) setActiveCalendar(name)
      setDialog({ message: 'Nama grup berhasil diperbarui.' })
    })
  }
  const changeWorkspaceOwner = (memberId: string) => {
    if (!selectedWorkspace) return
    startTransition(async () => {
      const result = await setWorkspaceOwner(selectedWorkspace.id, memberId)
      if (!result.success) return setDialog({ message: result.error })
      const patch = {
        ownerName: result.data.ownerName,
        ownerProfileKey: result.data.ownerProfileKey,
      }
      setWorkspaces((items) =>
        items.map((workspace) =>
          workspace.id === selectedWorkspace.id ? { ...workspace, ...patch } : workspace,
        ),
      )
      setSelectedWorkspace((workspace) => (workspace ? { ...workspace, ...patch } : workspace))
      setDialog({ message: `${result.data.ownerName} sekarang menjadi pemilik grup.` })
    })
  }
  const requestRemoveMember = (member: WorkspaceMember) => {
    if (!selectedWorkspace || !member.id) return
    setDialog({
      message: `Keluarkan ${member.name} dari grup ${selectedWorkspace.name}?`,
      confirmLabel: 'Keluarkan',
      confirmAction: () => {
        setDialog(null)
        startTransition(async () => {
          const result = await removeWorkspaceMember(selectedWorkspace.id, member.id!)
          if (!result.success) return setDialog({ message: result.error })
          const update = (workspace: WorkspaceItem) => ({
            ...workspace,
            members: workspace.members.filter((item) => item.id !== member.id),
          })
          setWorkspaces((items) =>
            items.map((workspace) =>
              workspace.id === selectedWorkspace.id ? update(workspace) : workspace,
            ),
          )
          setSelectedWorkspace((workspace) => (workspace ? update(workspace) : workspace))
        })
      },
    })
  }
  const requestLeaveWorkspace = () => {
    if (!selectedWorkspace) return
    const target = selectedWorkspace
    const alone = target.members.length <= 1
    setDialog({
      message: alone
        ? `Keluar dari grup ${target.name}? Anda anggota terakhir, jadi grup dan seluruh jadwalnya akan ikut terhapus.`
        : `Keluar dari grup ${target.name}? Grup tidak akan tampil lagi di daftar Anda.`,
      confirmLabel: 'Keluar',
      confirmAction: () => {
        setDialog(null)
        startTransition(async () => {
          const result = await leaveWorkspace(target.id)
          if (!result.success) return setDialog({ message: result.error })
          setWorkspaces((items) => items.filter((workspace) => workspace.id !== target.id))
          if (activeCalendar === target.name) setActiveCalendar('Pribadi Saya')
          setSelectedWorkspace(null)
          setView('groups')
        })
      },
    })
  }
  const requestDeleteWorkspace = () => {
    if (!selectedWorkspace) return
    const target = selectedWorkspace
    setDialog({
      message: `Hapus grup ${target.name}? Seluruh keanggotaan grup akan dihapus dan tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus Grup',
      confirmAction: () => {
        setDialog(null)
        startTransition(async () => {
          const result = await deleteWorkspace(target.id)
          if (!result.success) return setDialog({ message: result.error })
          setWorkspaces((items) => items.filter((workspace) => workspace.id !== target.id))
          if (activeCalendar === target.name) setActiveCalendar('Pribadi Saya')
          setSelectedWorkspace(null)
          setView('groups')
        })
      },
    })
  }

  if (view === 'login') {
    return (
      <>
        <AutoUpdate />
        <Login />
      </>
    )
  }
  if (view === 'setup') {
    return (
      <>
        <AutoUpdate />
        <Setup
          setView={setView}
          profile={profile}
          botUsername={telegramBotUsername}
          onConnected={() => {
            setProfile((current) => ({ ...current, telegramConnected: true }))
            setView('schedule')
          }}
        />
      </>
    )
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800">
      <AutoUpdate />
      <Sidebar
        view={view}
        setView={setView}
        profile={profile}
        onProfile={() => setProfileModal(true)}
        onAssistant={() => setAssistantOpen(true)}
      />
      <AssistantChat
        open={assistantOpen}
        onOpen={() => setAssistantOpen(true)}
        onClose={() => setAssistantOpen(false)}
        schedules={schedules}
        profile={profile}
        activeCalendar={activeCalendar}
        calendars={[
          { label: 'Pribadi Saya', kind: 'personal', ownerProfileKey: profile.profileKey },
          ...workspaces.map((workspace) => ({ label: workspace.name, kind: 'group' as const, workspaceId: String(workspace.id) })),
          ...sharedAgendas.map((agenda) => ({ label: agenda.name, kind: 'shared' as const, ownerProfileKey: agenda.profileKey })),
        ]}
        onScheduleDeleted={(id) => setSchedules((items) => items.filter((item) => item.id !== id))}
        onScheduleSaved={(saved) => {
          setSchedules((items) =>
            items.some((item) => item.id === saved.id) ? items.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...items],
          )
          setFocusDate({ date: saved.date.slice(0, 10), n: Date.now() })
        }}
      />
      <div className="pb-[calc(76px+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-[250px]">
        {view === 'schedule' && (
          <Schedule
            onAdd={(prefill) => {
              setSchedulePrefill(prefill)
              setScheduleModal('new')
            }}
            onEdit={(item) => {
              setSchedulePrefill(undefined)
              setScheduleModal(item)
            }}
            schedules={schedules}
            onDelete={removeSchedule}
            onRespond={respondSchedule}
            onProfile={() => setProfileModal(true)}
            onInvitePersonal={() => setInviteModal(personalInviteSource)}
            profile={profile}
            workspaces={workspaces}
            activeCalendar={activeCalendar}
            sharedAgendas={sharedAgendas}
            onCalendarChange={setActiveCalendar}
            notifications={notifications}
            invitations={invitations}
            onReadNotifications={readNotifications}
            onDecide={decideRequest}
            onGoGroups={() => setView('groups')}
            focus={focusDate}
          />
        )}
        {view === 'groups' && (
          <Groups
            onCreateGroup={() => setCreateGroupModal(true)}
            onJoin={() => setJoinModal('')}
            onOpen={(workspace) => {
              setSelectedWorkspace(workspace)
              setActiveCalendar(workspace.name)
              setView('members')
            }}
            onInvitePersonal={() => setInviteModal(personalInviteSource)}
            onOpenPersonal={setActiveCalendar}
            onApprove={approveRequest}
            onReject={(id) => decideRequest(id, 'rejected')}
            onPersonalPolicyChange={changePersonalPolicy}
            onRemovePersonalMember={requestRemovePersonalMember}
            onLeavePersonal={requestLeavePersonal}
            profile={profile}
            workspaces={workspaces}
            invitations={invitations}
          />
        )}
        {view === 'members' && selectedWorkspace && (
          <Members
            workspace={selectedWorkspace}
            profile={profile}
            onBack={() => setView('groups')}
            onInvite={() => setInviteModal({ type: 'workspace', workspace: selectedWorkspace })}
            onBroadcast={() => setBroadcastTarget(selectedWorkspace)}
            invitations={invitations}
            onApprove={approveRequest}
            onReject={(id) => decideRequest(id, 'rejected')}
            onRename={renameSelectedWorkspace}
            onAccessChange={changeWorkspaceAccess}
            onSetOwner={changeWorkspaceOwner}
            onRemoveMember={requestRemoveMember}
            onLeave={requestLeaveWorkspace}
            onDelete={requestDeleteWorkspace}
          />
        )}
        {view === 'recap' && <Recap />}
        {view === 'logs' && <Logs initialLogs={initialActivityLogs} />}
      </div>
      {scheduleModal && (
        <ScheduleModal
          item={scheduleModal === 'new' ? undefined : scheduleModal}
          prefill={schedulePrefill}
          calendarName={activeCalendar}
          calendarWorkspaceId={activeWorkspaceId === undefined ? undefined : String(activeWorkspaceId)}
          calendarOwnerProfileKey={activeOwnerProfileKey}
          reminderAudience={
            activeWorkspaceId === undefined
              ? 'Anda dan anggota Agenda Pribadi'
              : `seluruh anggota grup ${activeCalendar} (${workspaces.find((workspace) => workspace.id === activeWorkspaceId)?.members.length ?? 1} orang)`
          }
          schedules={schedules}
          onClose={() => setScheduleModal(null)}
          onSaved={(saved) => {
            setSchedules((items) =>
              items.some((item) => item.id === saved.id)
                ? items.map((item) => (item.id === saved.id ? saved : item))
                : [saved, ...items],
            )
            setFocusDate({ date: saved.date.slice(0, 10), n: Date.now() })
          }}
        />
      )}
      {broadcastTarget && (
        <BroadcastModal
          workspace={broadcastTarget}
          onClose={() => setBroadcastTarget(null)}
          onNotice={(message) => setDialog({ message })}
        />
      )}
      {inviteModal && (
        <InviteModal
          source={inviteModal}
          onClose={() => setInviteModal(null)}
          onNotice={(message) => setDialog({ message })}
          onCreated={(item) => setInvitations((items) => [item, ...items])}
        />
      )}
      {createGroupModal && (
        <CreateGroupModal
          onClose={() => setCreateGroupModal(false)}
          onCreated={(workspace) => {
            setCreateGroupModal(false)
            setWorkspaces((items) => [workspace, ...items])
            setSelectedWorkspace(workspace)
            setView('members')
          }}
        />
      )}
      {joinModal !== null && (
        <JoinCodeModal
          initialCode={joinModal}
          onClose={() => setJoinModal(null)}
          onNotice={(message) => setDialog({ message })}
          onJoined={(workspace) =>
            setWorkspaces((items) =>
              items.some((item) => item.id === workspace.id) ? items : [workspace, ...items],
            )
          }
        />
      )}
      {profileModal && (
        <ProfileModal
          profile={profile}
          onClose={() => setProfileModal(false)}
          onSaved={(savedProfile) => {
            setProfile(savedProfile)
            const syncProfile = (workspace: WorkspaceItem): WorkspaceItem => ({
              ...workspace,
              members: workspace.members.map((member) =>
                member.profileKey === profile.profileKey
                  ? {
                      ...member,
                      name: savedProfile.name,
                      email: savedProfile.email,
                      position: savedProfile.title || 'Jabatan belum diatur',
                    }
                  : member,
              ),
            })
            setWorkspaces((items) => items.map(syncProfile))
            setSelectedWorkspace((workspace) => (workspace ? syncProfile(workspace) : workspace))
          }}
        />
      )}
      {dialog && (
        <AppDialog
          message={dialog.message}
          onClose={() => setDialog(null)}
          confirmLabel={
            dialog.confirmLabel || (dialog.confirmId !== undefined ? 'Hapus' : undefined)
          }
          onConfirm={
            dialog.confirmAction ||
            (dialog.confirmId !== undefined ? () => confirmRemove(dialog.confirmId!) : undefined)
          }
        />
      )}
      {pending && (
        <div className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-xl">
          Memproses...
        </div>
      )}
    </div>
  )
}
