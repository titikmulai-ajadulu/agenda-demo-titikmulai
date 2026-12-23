import { dateLocale } from './i18n'
import type { InvitationItem, ProfileItem } from './types'

export { dateKey } from './dateKey'
import { dateKey } from './dateKey'

export const toLocalDate = (value: string) => new Date(`${dateKey(value)}T12:00:00`)

export // Tanggal hari ini menurut WIB — sama dengan yang dipakai server untuk validasi.
const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())

export const invitationIsForMe = (invitation: InvitationItem, profile: ProfileItem) =>
  invitation.recipientProfileKey === profile.profileKey ||
  invitation.recipient.toLowerCase() === profile.email.toLowerCase()

export const formatLongDate = (value: string) =>
  toLocalDate(value).toLocaleDateString(dateLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

export const formatStamp = (value: string) =>
  new Date(value).toLocaleString(dateLocale(), {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  })

export const statusLabel: Record<string, string> = {
  pending: 'Menunggu',
  confirmed: 'Hadir',
  cancelled: 'Dibatalkan',
}

export type SharedAgenda = { profileKey: string; name: string; avatarUrl?: string | null }

/** Agenda Pribadi milik orang lain yang sudah dibagikan kepada saya (satu per pemilik). */
export const sharedAgendasFor = (
  invitations: InvitationItem[],
  profile: ProfileItem,
): SharedAgenda[] => {
  const owners = new Map<string, SharedAgenda>()
  for (const invitation of invitations) {
    const key = invitation.sourceProfileKey
    if (
      invitation.sourceType !== 'personal' ||
      invitation.status !== 'approved' ||
      !key ||
      key === profile.profileKey ||
      !invitationIsForMe(invitation, profile) ||
      owners.has(key)
    ) {
      continue
    }
    owners.set(key, {
      profileKey: key,
      name: invitation.sourceProfileName || invitation.workspaceName,
      avatarUrl: invitation.sourceAvatarUrl ?? null,
    })
  }
  return Array.from(owners.values())
}

/** Nama anggota yang sudah bergabung ke Agenda Pribadi saya. */
export const myAgendaMembers = (invitations: InvitationItem[], profile: ProfileItem) => {
  const members = new Map<
    string,
    { id: string | number; name: string; avatarUrl?: string | null }
  >()
  for (const invitation of invitations) {
    if (
      invitation.sourceType !== 'personal' ||
      invitation.status !== 'approved' ||
      invitation.sourceProfileKey !== profile.profileKey
    ) {
      continue
    }
    const key = invitation.recipientProfileKey || invitation.recipient.toLowerCase()
    if (!members.has(key)) members.set(key, {
        id: invitation.id,
        name: invitation.recipient,
        avatarUrl: invitation.recipientAvatarUrl ?? null,
      })
  }
  return Array.from(members.values())
}
