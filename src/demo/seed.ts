import { addDaysKey, todayKeyWIB } from '@/lib/time'
import type { ActivityLogItem, InvitationItem, NotificationItem, ProfileItem, ScheduleItem, WorkspaceItem } from '@/components/agenda/types'

export const DEMO_ME = {
  id: 'demo-me',
  profileKey: 'demo-me',
  name: 'Rina Pratama',
  email: 'rina@contoh-perusahaan.id',
  title: 'Marketing Manager',
}

export type DemoState = {
  profile: ProfileItem
  schedules: ScheduleItem[]
  workspaces: WorkspaceItem[]
  invitations: InvitationItem[]
  notifications: NotificationItem[]
  logs: ActivityLogItem[]
}

const member = (id: string, name: string, position: string, extra: Partial<WorkspaceItem['members'][number]> = {}) => ({
  id: `mem-${id}`, profileKey: `pk-${id}`, name, email: `${id}@contoh-perusahaan.id`, position, isCreator: false, avatarUrl: null, ...extra,
})

export function seedState(): DemoState {
  const today = todayKeyWIB()
  const d = (n: number) => addDaysKey(today, n)
  const now = Date.now()
  const iso = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString()

  const workspaces: WorkspaceItem[] = [
    {
      id: 'ws-1', name: 'Tim Marketing', ownerName: DEMO_ME.name, ownerProfileKey: DEMO_ME.profileKey, inviteCode: 'MKT-2026',
      inviteLink: '/?join=MKT-2026', joinPolicy: 'approval', createdAt: iso(60 * 24 * 30),
      members: [
        member('me', DEMO_ME.name, DEMO_ME.title, { profileKey: DEMO_ME.profileKey, email: DEMO_ME.email, isCreator: true }),
        member('budi', 'Budi Santoso', 'Sales Lead'),
        member('sari', 'Sari Wulandari', 'Creative Designer'),
        member('dimas', 'Dimas Aditya', 'Finance Officer'),
      ],
    },
    {
      id: 'ws-2', name: 'Divisi Produk', ownerName: 'Maya Kusuma', ownerProfileKey: 'pk-maya', inviteCode: 'PRD-2026',
      inviteLink: '/?join=PRD-2026', joinPolicy: 'open', createdAt: iso(60 * 24 * 20),
      members: [
        member('maya', 'Maya Kusuma', 'Product Director', { isCreator: true }),
        member('me', DEMO_ME.name, DEMO_ME.title, { profileKey: DEMO_ME.profileKey, email: DEMO_ME.email }),
        member('andra', 'Andra Putra', 'Product Manager'),
      ],
    },
  ]

  const s = (id: string, title: string, day: number, start: string, end: string, location: string, ws: WorkspaceItem | null, notes = '', createdBy = DEMO_ME.name): ScheduleItem => ({
    id: `sch-${id}`, title, date: d(day), endDate: null, startTime: start, endTime: end, location, notes, reminder: '30m', status: 'pending',
    leaderName: ws ? ws.name : 'Pribadi Saya', createdBy, workspaceId: ws ? String(ws.id) : null,
    ownerProfileKey: ws ? undefined : DEMO_ME.profileKey, attendance: [],
  })

  const schedules: ScheduleItem[] = [
    s('1', 'Weekly Sync Tim Marketing', 0, '09:00', '10:00', 'Ruang Rapat Lt. 3', workspaces[0], 'Bahas target kampanye minggu ini'),
    s('2', 'Review Desain Landing Page', 0, '13:00', '14:30', 'Zoom', workspaces[0], 'Siapkan feedback dari tim sales', 'Sari Wulandari'),
    s('3', 'Makan Siang dengan Klien PT Maju Jaya', 1, '12:00', '13:30', 'Restoran Sunda Rasa', null, 'Bawa company profile'),
    s('4', 'Sprint Planning Produk', 1, '10:00', '11:30', 'Ruang Meeting A', workspaces[1], '', 'Maya Kusuma'),
    s('5', 'Presentasi Strategi Q1', 2, '14:00', '16:00', 'Aula Kantor Pusat', workspaces[0], 'Pakai dress code formal'),
    s('6', 'Gym & Olahraga', 2, '18:00', '19:00', 'Fitness Center', null),
    s('7', 'Rapat Anggaran Kampanye', 3, '09:30', '11:00', 'Ruang Finance', workspaces[0], 'Bawa rekap pengeluaran bulan lalu', 'Dimas Aditya'),
    s('8', 'Demo Fitur Baru ke Stakeholder', 4, '15:00', '16:00', 'Google Meet', workspaces[1], '', 'Andra Putra'),
    s('9', 'Dinner Gathering Tim', 5, '19:00', '21:00', 'Kafe Senja', workspaces[0], 'Reservasi atas nama Rina'),
    s('10', 'Workshop Content Strategy', 6, '09:00', '12:00', 'Co-working Space Hub', null, 'Jangan lupa bawa laptop'),
  ]

  const invitations: InvitationItem[] = [
    {
      id: 'inv-1', workspaceName: 'Agenda Rina Pratama', workspaceId: null, sourceType: 'personal', sourceProfileKey: DEMO_ME.profileKey,
      sourceProfileName: DEMO_ME.name, requestType: 'join', recipient: 'andi.wijaya@contoh-perusahaan.id', recipientProfileKey: 'pk-andi',
      sourceAvatarUrl: null, recipientAvatarUrl: null, method: 'pin', status: 'pending',
    },
  ]

  const notifications: NotificationItem[] = [
    { id: 'ntf-1', type: 'schedule', title: 'Jadwal Baru · Tim Marketing', body: 'Dinner Gathering Tim — kafe Senja, 19:00 WIB.', read: false, entityId: 'sch-9', createdAt: iso(25) },
    { id: 'ntf-2', type: 'system', title: 'Selamat datang di AgendaIn (Demo)', body: 'Ini mode demo: semua data hanya contoh dan hilang saat halaman di-reload.', read: false, createdAt: iso(5) },
  ]

  const logs: ActivityLogItem[] = [
    { id: 'log-1', action: 'add', detail: 'Menambahkan jadwal "Weekly Sync Tim Marketing"', workspaceName: 'Tim Marketing', actorName: DEMO_ME.name, entityType: 'schedule', entityId: 'sch-1', createdAt: iso(180) },
    { id: 'log-2', action: 'add', detail: 'Menambahkan jadwal "Review Desain Landing Page"', workspaceName: 'Tim Marketing', actorName: 'Sari Wulandari', entityType: 'schedule', entityId: 'sch-2', createdAt: iso(120) },
  ]

  return {
    profile: { id: DEMO_ME.id, profileKey: DEMO_ME.profileKey, name: DEMO_ME.name, email: DEMO_ME.email, title: DEMO_ME.title, telegramUsername: 'rina_demo', telegramConnected: true, userPin: '482913', personalJoinPolicy: 'approval', avatarUrl: null },
    schedules, workspaces, invitations, notifications, logs,
  }
}
