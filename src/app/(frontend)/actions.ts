/**
 * VERSI DEMO — pengganti server action produksi.
 * Seluruh data hanya ada di memori browser: tidak ada database, tidak ada server.
 * Reload halaman = data kembali ke contoh awal.
 */
import { DEMO_ME, seedState, type DemoState } from '@/demo/seed'
import { addDaysKey, dayNumber, endLabel, MAX_SCHEDULE_DAYS, spanOf, timeWIB, todayKeyWIB } from '@/lib/time'
import type { WorkspaceItem } from '@/components/agenda/types'
import type { ActionResult } from '@/lib/types'

export type { ActionResult }

let state: DemoState | null = null
const db = () => (state ??= seedState())
let counter = 1000
const nextId = (prefix: string) => `${prefix}-${++counter}`
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value))
const delay = () => new Promise((resolve) => setTimeout(resolve, 120)) // terasa seperti proses nyata
const text = (value: FormDataEntryValue | null, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''
const ok = <T,>(data: T): ActionResult<T> => ({ success: true, data })
const fail = (error: string): { success: false; error: string } => ({ success: false, error })
const randomDigits = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('')

function addLog(action: 'add' | 'edit' | 'delete' | 'invite' | 'approve', entityType: 'schedule' | 'workspace' | 'invitation', detail: string, workspaceName: string, entityId = '') {
  db().logs.unshift({ id: nextId('log'), action, detail, workspaceName, actorName: DEMO_ME.name, entityType, entityId, createdAt: new Date().toISOString() })
}
function addNotification(title: string, body: string, entityId?: string) {
  db().notifications.unshift({ id: nextId('ntf'), type: 'system', title, body, read: false, entityId, createdAt: new Date().toISOString() })
}

/* ------------------------------ Jadwal ------------------------------ */

function parseSchedule(formData: FormData) {
  const title = text(formData.get('title'), 120)
  const date = text(formData.get('date'), 10)
  const startTime = text(formData.get('startTime'), 5)
  const endTime = text(formData.get('endTime'), 5)
  const endDateInput = text(formData.get('endDate'), 10)
  const location = text(formData.get('location'), 160)
  const notes = text(formData.get('notes'), 1000)
  const reminderInput = text(formData.get('reminder'), 10)
  const reminder = ['15m', '30m', '1h', 'custom'].includes(reminderInput) ? reminderInput : '30m'
  const customAmount = Number(text(formData.get('reminderAmount'), 3))
  const unitInput = text(formData.get('reminderUnit'), 10)
  const reminderUnit = ['seconds', 'minutes', 'hours'].includes(unitInput) ? unitInput : undefined

  if (!title || !date || !startTime || !endTime || !location) return { ok: false, error: 'Lengkapi judul, tanggal, waktu, dan lokasi.' } as const
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return { ok: false, error: 'Format tanggal tidak valid.' } as const
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime)) return { ok: false, error: 'Format jam tidak valid.' } as const
  let endDate: string | null = null
  if (endDateInput && endDateInput !== date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(endDateInput) || Number.isNaN(Date.parse(endDateInput))) return { ok: false, error: 'Format tanggal selesai tidak valid.' } as const
    const days = dayNumber(endDateInput) - dayNumber(date)
    if (days < 0) return { ok: false, error: 'Tanggal selesai tidak boleh sebelum tanggal mulai.' } as const
    if (days + 1 > MAX_SCHEDULE_DAYS) return { ok: false, error: `Satu jadwal maksimal ${MAX_SCHEDULE_DAYS} hari.` } as const
    endDate = endDateInput
  }
  if (!endDate && startTime >= endTime) return { ok: false, error: 'Jam selesai harus setelah jam mulai. Jika jadwal berlanjut ke hari berikutnya, pilih tanggal selesai.' } as const
  if (reminder === 'custom' && (!Number.isInteger(customAmount) || customAmount < 1 || customAmount > 999 || !reminderUnit)) {
    return { ok: false, error: 'Isi durasi pengingat kustom antara 1–999 dan pilih satuannya.' } as const
  }
  return {
    ok: true,
    data: { title, date, endDate, startTime, endTime, location, notes, reminder, reminderAmount: reminder === 'custom' ? customAmount : undefined, reminderUnit: reminder === 'custom' ? reminderUnit : undefined },
  } as const
}

function pastError(date: string, startTime: string) {
  const today = todayKeyWIB()
  if (date < today) return 'Tanggal yang sudah lewat tidak dapat dipilih.'
  if (date === today && startTime < timeWIB()) return 'Jam mulai sudah lewat. Pilih jam berikutnya.'
  return null
}

function clashError(workspaceId: string, data: { date: string; endDate?: string | null; startTime: string; endTime: string }, excludeId?: string) {
  const mine = spanOf(data)
  const clashes = db().schedules.filter(
    (item) => item.workspaceId === workspaceId && String(item.id) !== excludeId && item.status !== 'cancelled' && (() => {
      const other = spanOf({ ...item, date: item.date.slice(0, 10) })
      return mine.start < other.end && other.start < mine.end
    })(),
  )
  if (!clashes.length) return null
  const lines = clashes.map((item) => `- ${item.title} (${item.date.slice(0, 10)} ${item.startTime}–${endLabel(item)} WIB, ${item.location})`).join('\n')
  return `Jadwal ditolak karena jamnya bentrok di grup ini pada ${data.date}, ${data.startTime}–${endLabel(data)} WIB:\n${lines}\nPilih jam lain yang masih kosong.`
}

export async function createSchedule(formData: FormData) {
  await delay()
  const parsed = parseSchedule(formData)
  if (!parsed.ok) return fail(parsed.error)
  const past = pastError(parsed.data.date, parsed.data.startTime)
  if (past) return fail(past)
  const workspaceId = text(formData.get('workspaceId'), 100)
  const workspace = workspaceId ? db().workspaces.find((item) => String(item.id) === workspaceId) : undefined
  if (workspaceId && !workspace) return fail('Anda bukan anggota grup ini.')
  if (workspace) {
    const clash = clashError(String(workspace.id), parsed.data)
    if (clash) return fail(clash)
  }
  const item = {
    id: nextId('sch'),
    ...parsed.data,
    status: 'pending',
    leaderName: workspace ? workspace.name : 'Pribadi Saya',
    createdBy: DEMO_ME.name,
    workspaceId: workspace ? String(workspace.id) : null,
    ownerProfileKey: workspace ? undefined : DEMO_ME.profileKey,
    attendance: [],
  }
  db().schedules.push(item)
  addLog('add', 'schedule', `Menambahkan jadwal "${item.title}"`, item.leaderName, String(item.id))
  return ok(clone(item))
}

export async function updateSchedule(formData: FormData) {
  await delay()
  const id = text(formData.get('id'), 100)
  const current = db().schedules.find((item) => String(item.id) === id)
  if (!current) return fail('Jadwal tidak ditemukan.')
  const parsed = parseSchedule(formData)
  if (!parsed.ok) return fail(parsed.error)
  const moved = parsed.data.date !== current.date.slice(0, 10) || parsed.data.startTime !== current.startTime
  if (moved) {
    const past = pastError(parsed.data.date, parsed.data.startTime)
    if (past) return fail(past)
  }
  if (current.workspaceId) {
    const clash = clashError(String(current.workspaceId), parsed.data, id)
    if (clash) return fail(clash)
  }
  Object.assign(current, parsed.data)
  addLog('edit', 'schedule', `Mengubah jadwal "${current.title}"`, current.leaderName, id)
  return ok(clone(current))
}

export async function deleteSchedule(id: string | number): Promise<ActionResult> {
  await delay()
  const found = db().schedules.find((item) => String(item.id) === String(id))
  if (!found) return fail('Jadwal tidak ditemukan.')
  db().schedules = db().schedules.filter((item) => item !== found)
  addLog('delete', 'schedule', `Menghapus jadwal "${found.title}"`, found.leaderName, String(id))
  return ok(undefined)
}

export async function respondAttendance(scheduleId: string | number, response: 'attending' | 'declined') {
  await delay()
  const item = db().schedules.find((row) => String(row.id) === String(scheduleId))
  if (!item) return fail('Jadwal tidak ditemukan.')
  item.attendance = [
    ...(item.attendance ?? []).filter((row) => row.profileKey !== DEMO_ME.profileKey),
    { profileKey: DEMO_ME.profileKey, name: DEMO_ME.name, response },
  ]
  item.status = response === 'attending' ? 'confirmed' : 'cancelled'
  return ok(clone(item))
}

export async function getScheduleRange(from: string, to: string) {
  const valid = /^\d{4}-\d{2}-\d{2}$/
  if (!valid.test(from) || !valid.test(to)) return fail('Rentang tanggal tidak valid.')
  return ok(clone(db().schedules.filter((item) => item.date.slice(0, 10) <= to && (item.endDate || item.date).slice(0, 10) >= from)))
}

/* ------------------------------- Grup ------------------------------- */

const newCode = () => `${randomDigits(3)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`

export async function createWorkspace(formData: FormData) {
  await delay()
  const name = text(formData.get('name'), 100)
  if (!name) return fail('Nama grup wajib diisi.')
  if (db().workspaces.some((item) => item.name.toLowerCase() === name.toLowerCase())) return fail('Nama grup sudah dipakai.')
  const code = newCode()
  const workspace = {
    id: nextId('ws'), name, ownerName: DEMO_ME.name, ownerProfileKey: DEMO_ME.profileKey, inviteCode: code,
    inviteLink: `/?join=${code}`, joinPolicy: 'approval' as const, createdAt: new Date().toISOString(),
    members: [{ id: nextId('mem'), profileKey: DEMO_ME.profileKey, name: DEMO_ME.name, email: DEMO_ME.email, position: DEMO_ME.title, isCreator: true, avatarUrl: null }],
  }
  db().workspaces.push(workspace)
  addLog('add', 'workspace', `Membuat grup "${name}"`, name, String(workspace.id))
  return ok(clone(workspace))
}

export async function updateWorkspaceAccess(id: string | number, codeInput: string, policyInput: string) {
  await delay()
  const workspace = db().workspaces.find((item) => String(item.id) === String(id))
  if (!workspace) return fail('Grup tidak ditemukan.')
  const code = codeInput.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12)
  if (code.length < 4) return fail('Kode minimal 4 karakter.')
  workspace.inviteCode = code
  workspace.inviteLink = `/?join=${code}`
  workspace.joinPolicy = policyInput === 'open' ? 'open' : 'approval'
  return ok({ inviteCode: workspace.inviteCode, inviteLink: workspace.inviteLink, joinPolicy: workspace.joinPolicy })
}

export async function renameWorkspace(id: string | number, nameInput: string): Promise<ActionResult> {
  await delay()
  const name = nameInput.trim().slice(0, 100)
  const workspace = db().workspaces.find((item) => String(item.id) === String(id))
  if (!workspace || !name) return fail('Nama grup wajib diisi.')
  db().schedules.forEach((item) => { if (item.workspaceId === String(id)) item.leaderName = name })
  workspace.name = name
  return ok(undefined)
}

export async function setWorkspaceOwner(id: string | number, memberId: string) {
  await delay()
  const workspace = db().workspaces.find((item) => String(item.id) === String(id))
  const member = workspace?.members.find((item) => item.id === memberId)
  if (!workspace || !member) return fail('Pemilik grup tidak valid.')
  workspace.ownerName = member.name
  workspace.ownerProfileKey = member.profileKey
  return ok({ ownerName: member.name, ownerProfileKey: member.profileKey })
}

export async function removeWorkspaceMember(id: string | number, memberId: string): Promise<ActionResult> {
  await delay()
  const workspace = db().workspaces.find((item) => String(item.id) === String(id))
  if (!workspace) return fail('Grup tidak ditemukan.')
  workspace.members = workspace.members.filter((item) => item.id !== memberId)
  return ok(undefined)
}

export async function leaveWorkspace(id: string | number) {
  await delay()
  const workspace = db().workspaces.find((item) => String(item.id) === String(id))
  if (!workspace) return fail('Grup tidak ditemukan.')
  const deleted = workspace.members.length <= 1
  db().workspaces = db().workspaces.filter((item) => item !== workspace)
  if (deleted) db().schedules = db().schedules.filter((item) => item.workspaceId !== String(id))
  return ok({ deleted })
}

export async function deleteWorkspace(id: string | number): Promise<ActionResult> {
  await delay()
  db().workspaces = db().workspaces.filter((item) => String(item.id) !== String(id))
  db().schedules = db().schedules.filter((item) => item.workspaceId !== String(id))
  return ok(undefined)
}

/* ----------------------------- Undangan ----------------------------- */

export async function createInvitation(formData: FormData) {
  await delay()
  const method = text(formData.get('method'), 10) === 'google' ? 'google' : 'pin'
  const recipient = method === 'pin' ? `Pengguna PIN ${text(formData.get('userPin'), 6)}` : text(formData.get('recipient'), 160).toLowerCase()
  if (method === 'pin' && !/^\d{6}$/.test(text(formData.get('userPin'), 6))) return fail('PIN harus 6 digit.')
  if (method === 'google' && !recipient.includes('@')) return fail('Email tidak valid.')
  const personal = text(formData.get('sourceType'), 12) === 'personal'
  const workspace = db().workspaces.find((item) => String(item.id) === text(formData.get('workspaceId'), 100))
  const invitation = {
    id: nextId('inv'), workspaceName: personal ? `Agenda ${DEMO_ME.name}` : workspace?.name || 'Grup', workspaceId: workspace ? String(workspace.id) : null,
    sourceType: personal ? ('personal' as const) : ('workspace' as const), sourceProfileKey: personal ? DEMO_ME.profileKey : undefined,
    sourceProfileName: personal ? DEMO_ME.name : undefined, requestType: 'direct' as const, recipient, recipientProfileKey: undefined,
    sourceAvatarUrl: null, recipientAvatarUrl: null, method, status: 'pending',
  }
  db().invitations.unshift(invitation)
  addLog('invite', 'invitation', `Mengundang ${recipient}`, invitation.workspaceName, String(invitation.id))
  return ok({ id: invitation.id, recipient })
}

export async function joinWorkspaceByCode(
  codeInput: string,
): Promise<ActionResult<{ status: 'joined' | 'pending' | 'existing'; workspace?: WorkspaceItem }>> {
  await delay()
  const code = codeInput.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12)
  const workspace = db().workspaces.find((item) => item.inviteCode === code)
  if (!workspace) return fail('Kode grup tidak ditemukan. (Demo: coba kode dari halaman Grup → Kelola.)')
  if (workspace.members.some((item) => item.profileKey === DEMO_ME.profileKey)) return ok({ status: 'existing' as const, workspace: clone(workspace) })
  return ok({ status: 'existing' as const, workspace: clone(workspace) })
}

export async function requestPersonalAccess(
  pinInput: string,
): Promise<ActionResult<{ status: 'pending' | 'existing' | 'joined'; ownerName: string }>> {
  await delay()
  if (!/^\d{6}$/.test(pinInput.trim())) return fail('Tautan tidak valid.')
  return ok({ status: 'pending' as const, ownerName: 'Pemilik Agenda (demo)' })
}

export async function updatePersonalAccess(policyInput: string) {
  await delay()
  const personalJoinPolicy = policyInput === 'open' ? ('open' as const) : ('approval' as const)
  db().profile.personalJoinPolicy = personalJoinPolicy
  return ok({ personalJoinPolicy })
}

export async function removePersonalMember(invitationId: string | number): Promise<ActionResult> {
  await delay()
  const item = db().invitations.find((row) => String(row.id) === String(invitationId))
  if (item) item.status = 'rejected'
  return ok(undefined)
}

export async function leavePersonalAgenda(ownerProfileKey: string): Promise<ActionResult> {
  await delay()
  db().invitations.forEach((item) => {
    if (item.sourceType === 'personal' && item.sourceProfileKey === ownerProfileKey && item.status === 'approved') item.status = 'rejected'
  })
  return ok(undefined)
}

async function respondInvitation(id: string | number, decision: 'approved' | 'rejected') {
  await delay()
  const item = db().invitations.find((row) => String(row.id) === String(id))
  if (!item) return fail('Undangan tidak ditemukan.')
  item.status = decision
  let member: WorkspaceItem['members'][number] | undefined
  if (decision === 'approved' && item.workspaceId) {
    const workspace = db().workspaces.find((row) => String(row.id) === String(item.workspaceId))
    if (workspace) {
      member = { id: nextId('mem'), profileKey: item.recipientProfileKey || nextId('pk'), name: item.recipient.split('@')[0], email: item.recipient, position: 'Anggota Tim', isCreator: false, avatarUrl: null }
      workspace.members.push(member)
    }
  }
  addLog('approve', 'invitation', `${decision === 'approved' ? 'Menyetujui' : 'Menolak'} permintaan ${item.recipient}`, item.workspaceName, String(id))
  return ok({ workspaceId: item.workspaceId ? String(item.workspaceId) : undefined, member })
}
export async function approveInvitation(id: string | number) { return respondInvitation(id, 'approved') }
export async function rejectInvitation(id: string | number) { return respondInvitation(id, 'rejected') }

/* ------------------------- Notifikasi & data ------------------------- */

export async function getNotifications() { return ok(clone(db().notifications)) }
export async function markNotificationsRead(): Promise<ActionResult> {
  db().notifications.forEach((item) => { item.read = true })
  return ok(undefined)
}
export async function getActivityLogs() { return ok(clone(db().logs)) }
export async function getInvitations() { return ok(clone(db().invitations)) }
export async function getSnapshot() {
  const { schedules, workspaces, invitations, notifications } = db()
  return ok({ schedules: clone(schedules), workspaces: clone(workspaces), invitations: clone(invitations), notifications: clone(notifications), telegramConnected: true })
}
export async function checkTelegramStatus() { return ok({ connected: true }) }

export async function updateProfile(formData: FormData) {
  await delay()
  const name = text(formData.get('name'), 100)
  const title = text(formData.get('title'), 100)
  if (!name) return fail('Nama wajib diisi.')
  const avatarRaw = formData.get('avatarData')
  const profile = db().profile
  profile.name = name
  profile.title = title
  if (typeof avatarRaw === 'string' && avatarRaw.startsWith('data:image/')) profile.avatarUrl = avatarRaw
  if (formData.get('removeAvatar') === '1' && !avatarRaw) profile.avatarUrl = null
  return ok({ avatarUrl: profile.avatarUrl || undefined })
}

export async function broadcastToWorkspace(workspaceId: string | number, messageInput: string) {
  await delay()
  const message = messageInput.trim().slice(0, 400)
  if (message.length < 3) return fail('Tulis pengumuman minimal 3 karakter.')
  const workspace = db().workspaces.find((item) => String(item.id) === String(workspaceId))
  if (!workspace) return fail('Grup tidak ditemukan.')
  addNotification(`Pengumuman · ${workspace.name}`, message)
  return ok({ recipients: Math.max(workspace.members.length - 1, 0), telegram: 0 })
}

export async function regeneratePin() {
  await delay()
  const userPin = randomDigits(6)
  db().profile.userPin = userPin
  return ok({ userPin })
}

void addDaysKey
