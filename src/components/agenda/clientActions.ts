'use client'

/**
 * Pembungkus server action untuk komponen klien: setiap aksi yang mengubah data otomatis memunculkan
 * toast "sedang diproses" (jika lambat) → "berhasil" atau "gagal", termasuk saat koneksi terputus.
 * Aksi baca (snapshot, log, dsb.) diteruskan apa adanya.
 */
import * as raw from '@/app/(frontend)/actions'
import type { ActionResult } from '@/lib/types'

import { tr } from './i18n'
import { nextToastId, showToast } from './toast'

const SLOW_MS = 500
const NETWORK_ERROR =
  'Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.'

type Labels<R> = {
  /** Teks pada toast saat proses berjalan lama */
  loading: string
  /** Judul toast berhasil; kembalikan undefined untuk tidak menampilkan toast berhasil */
  success: (result: R & { success: true }) => string | undefined
  /** Judul toast gagal */
  failure: string
}

function wrap<A extends unknown[], R extends ActionResult<any>>(
  action: (...args: A) => Promise<R>,
  labels: Labels<NoInfer<R>>,
) {
  return async (...args: A): Promise<R> => {
    const id = nextToastId()
    const timer = setTimeout(() => showToast({ id, kind: 'loading', title: tr(labels.loading) }), SLOW_MS)
    try {
      const result = await action(...args)
      clearTimeout(timer)
      if (result.success) {
        const title = labels.success(result as R & { success: true })
        if (title) showToast({ id, kind: 'success', title: tr(title) })
        else showToast({ id, kind: 'dismiss', title: '' }) // tutup toast "loading" bila ada
      } else {
        showToast({ id, kind: 'error', title: tr(labels.failure), body: result.error })
      }
      return result
    } catch (error) {
      clearTimeout(timer)
      console.error('action gagal', error)
      showToast({ id, kind: 'error', title: tr(labels.failure), body: tr(NETWORK_ERROR) })
      return { success: false, error: tr(NETWORK_ERROR) } as R
    }
  }
}

const done = (text: string) => () => text

export const createSchedule = wrap(raw.createSchedule, {
  loading: 'Menyimpan jadwal…',
  success: done('Jadwal berhasil disimpan'),
  failure: 'Jadwal gagal disimpan',
})
export const updateSchedule = wrap(raw.updateSchedule, {
  loading: 'Memperbarui jadwal…',
  success: done('Jadwal berhasil diperbarui'),
  failure: 'Jadwal gagal diperbarui',
})
export const deleteSchedule = wrap(raw.deleteSchedule, {
  loading: 'Menghapus jadwal…',
  success: done('Jadwal berhasil dihapus'),
  failure: 'Jadwal gagal dihapus',
})
export const respondAttendance = wrap(raw.respondAttendance, {
  loading: 'Menyimpan konfirmasi…',
  success: done('Konfirmasi kehadiran tersimpan'),
  failure: 'Konfirmasi gagal disimpan',
})
export const createWorkspace = wrap(raw.createWorkspace, {
  loading: 'Membuat grup…',
  success: done('Grup berhasil dibuat'),
  failure: 'Grup gagal dibuat',
})
export const updateWorkspaceAccess = wrap(raw.updateWorkspaceAccess, {
  loading: 'Menyimpan pengaturan…',
  success: done('Pengaturan grup tersimpan'),
  failure: 'Pengaturan gagal disimpan',
})
export const renameWorkspace = wrap(raw.renameWorkspace, {
  loading: 'Mengganti nama…',
  success: done('Nama grup diperbarui'),
  failure: 'Nama grup gagal diganti',
})
export const setWorkspaceOwner = wrap(raw.setWorkspaceOwner, {
  loading: 'Memindahkan kepemilikan…',
  success: done('Pemilik grup berhasil dipindahkan'),
  failure: 'Kepemilikan gagal dipindahkan',
})
export const removeWorkspaceMember = wrap(raw.removeWorkspaceMember, {
  loading: 'Mengeluarkan anggota…',
  success: done('Anggota berhasil dikeluarkan'),
  failure: 'Anggota gagal dikeluarkan',
})
export const leaveWorkspace = wrap(raw.leaveWorkspace, {
  loading: 'Keluar dari grup…',
  success: done('Anda telah keluar dari grup'),
  failure: 'Gagal keluar dari grup',
})
export const deleteWorkspace = wrap(raw.deleteWorkspace, {
  loading: 'Menghapus grup…',
  success: done('Grup berhasil dihapus'),
  failure: 'Grup gagal dihapus',
})
export const createInvitation = wrap(raw.createInvitation, {
  loading: 'Mengirim undangan…',
  success: done('Undangan berhasil dikirim'),
  failure: 'Undangan gagal dikirim',
})
export const joinWorkspaceByCode = wrap(raw.joinWorkspaceByCode, {
  loading: 'Memproses kode grup…',
  // Pesan "menunggu persetujuan" / "sudah anggota" sudah ditampilkan oleh layar yang memanggil.
  success: (result) => (result.data.status === 'joined' ? 'Berhasil bergabung ke grup' : undefined),
  failure: 'Gagal bergabung ke grup',
})
export const requestPersonalAccess = wrap(raw.requestPersonalAccess, {
  loading: 'Mengirim permintaan akses…',
  success: () => undefined,
  failure: 'Permintaan akses gagal',
})
export const updatePersonalAccess = wrap(raw.updatePersonalAccess, {
  loading: 'Menyimpan pengaturan…',
  success: done('Pengaturan agenda pribadi tersimpan'),
  failure: 'Pengaturan gagal disimpan',
})
export const removePersonalMember = wrap(raw.removePersonalMember, {
  loading: 'Menghapus anggota…',
  success: done('Anggota berhasil dihapus'),
  failure: 'Anggota gagal dihapus',
})
export const leavePersonalAgenda = wrap(raw.leavePersonalAgenda, {
  loading: 'Keluar dari agenda…',
  success: done('Anda telah keluar dari agenda'),
  failure: 'Gagal keluar dari agenda',
})
export const approveInvitation = wrap(raw.approveInvitation, {
  loading: 'Memproses persetujuan…',
  success: done('Permintaan disetujui'),
  failure: 'Persetujuan gagal',
})
export const rejectInvitation = wrap(raw.rejectInvitation, {
  loading: 'Memproses penolakan…',
  success: done('Permintaan ditolak'),
  failure: 'Penolakan gagal',
})
export const updateProfile = wrap(raw.updateProfile, {
  loading: 'Menyimpan profil…',
  success: done('Profil berhasil disimpan'),
  failure: 'Profil gagal disimpan',
})
export const broadcastToWorkspace = wrap(raw.broadcastToWorkspace, {
  loading: 'Mengirim pengumuman…',
  success: (result) => tr('Pengumuman terkirim ke {n} anggota', { n: result.data.recipients }),
  failure: 'Pengumuman gagal dikirim',
})

// Aksi baca / tanpa toast
export {
  checkTelegramStatus,
  getActivityLogs,
  getInvitations,
  getNotifications,
  getScheduleRange,
  getSnapshot,
  markNotificationsRead,
  regeneratePin,
} from '@/app/(frontend)/actions'
