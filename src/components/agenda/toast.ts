/**
 * Notifikasi singkat (toast) "berhasil / gagal / sedang diproses".
 * Dipancarkan lewat event window agar bisa dipanggil dari mana saja; ditampilkan oleh <ToastViewport />.
 */
export type ToastKind = 'loading' | 'success' | 'error' | 'info'
/** Jenis khusus untuk menutup toast tertentu */
export type ToastSignal = ToastKind | 'dismiss'

export type ToastDetail = {
  id: string
  kind: ToastSignal
  title: string
  body?: string
}

export const TOAST_EVENT = 'agendain:toast'

let counter = 0
export const nextToastId = () => `t${Date.now().toString(36)}${(counter += 1)}`

export function showToast(detail: Omit<ToastDetail, 'id'> & { id?: string }) {
  const id = detail.id ?? nextToastId()
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<ToastDetail>(TOAST_EVENT, { detail: { ...detail, id } }))
  }
  return id
}
