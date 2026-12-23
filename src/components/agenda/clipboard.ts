import { tr } from './i18n'
import { showToast } from './toast'

/**
 * Salin teks ke clipboard dengan cadangan untuk browser/PWA yang memblokir `navigator.clipboard`
 * (koneksi non-HTTPS, WebView, iOS lama). Mengembalikan true bila berhasil.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* lanjut ke cadangan */
  }
  try {
    const field = document.createElement('textarea')
    field.value = text
    field.setAttribute('readonly', '')
    field.setAttribute('aria-hidden', 'true')
    field.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px'
    document.body.appendChild(field)
    field.focus({ preventScroll: true })
    field.select()
    field.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    field.remove()
    return ok
  } catch {
    return false
  }
}

/** Salin lalu beri tahu pengguna lewat toast (berhasil / gagal). */
export async function copyWithFeedback(text: string, label: string) {
  const ok = await copyText(text)
  showToast(
    ok
      ? { kind: 'success', title: tr('{label} disalin', { label: tr(label) }) }
      : {
          kind: 'error',
          title: tr('Gagal menyalin'),
          body: tr('Browser menolak akses clipboard. Tekan lama teksnya lalu salin secara manual.'),
        },
  )
  return ok
}
