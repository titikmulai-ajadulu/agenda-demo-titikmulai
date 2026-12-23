export type ScheduleItem = {
  id: string | number
  title: string
  date: string
  /** Tanggal selesai bila jadwal melewati tengah malam / lebih dari 1 hari */
  endDate?: string | null
  startTime: string
  endTime: string
  location: string
  notes?: string | null
  reminder?: string | null
  reminderAmount?: number | null
  reminderUnit?: string | null
  status?: string | null
  leaderName: string
  createdBy: string
  workspaceId?: string | null
  ownerProfileKey?: string | null
  attendance?: Array<{ profileKey: string; name: string; response: 'attending' | 'declined' }>
  /** Hanya untuk potongan per hari (Gantt/rekap): jadwal ini berlanjut dari hari sebelumnya / ke hari berikutnya */
  continuesFrom?: boolean
  continuesTo?: boolean
}

export type ProfileItem = {
  id: string | number
  name: string
  email: string
  title?: string | null
  telegramUsername?: string | null
  userPin?: string | null
  avatarUrl?: string | null
  profileKey?: string
  telegramConnected?: boolean
  /** Aturan bergabung ke Agenda Pribadi saya */
  personalJoinPolicy?: 'approval' | 'open'
}

export type InvitationItem = {
  id: string | number
  workspaceName: string
  workspaceId?: string | null
  sourceType?: 'personal' | 'workspace' | null
  sourceProfileKey?: string | null
  sourceProfileName?: string | null
  requestType?: 'direct' | 'join' | null
  recipient: string
  recipientProfileKey?: string | null
  /** Foto pengirim / penerima undangan (null bila belum punya foto). */
  sourceAvatarUrl?: string | null
  recipientAvatarUrl?: string | null
  method: string
  status: string
}

export type ActivityLogItem = {
  id: string | number
  action: 'add' | 'edit' | 'delete' | 'invite' | 'approve'
  detail: string
  workspaceName: string
  actorName: string
  entityType: 'schedule' | 'workspace' | 'invitation'
  entityId: string
  createdAt: string
}

export type NotificationItem = {
  id: string | number
  type: string
  title: string
  body: string
  read: boolean
  entityId?: string
  createdAt: string
}

export type InviteSource =
  | { type: 'personal'; name: string; profileKey: string; inviteLink: string }
  | { type: 'workspace'; workspace: WorkspaceItem }

export type WorkspaceMember = {
  id?: string | null
  profileKey?: string | null
  name: string
  email?: string | null
  position: string
  isCreator?: boolean | null
  avatarUrl?: string | null
}

export type WorkspaceItem = {
  id: string | number
  name: string
  ownerName: string
  ownerProfileKey?: string | null
  inviteCode: string
  inviteLink: string
  joinPolicy?: 'approval' | 'open' | null
  createdAt: string
  members: WorkspaceMember[]
}

export type View =
  | 'login'
  | 'setup'
  | 'schedule'
  | 'groups'
  | 'members'
  | 'logs'
  | 'recap'
