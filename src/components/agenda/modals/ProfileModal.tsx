import Image from 'next/image'
import { useRef, useState, useTransition } from 'react'
import { updateProfile } from '@/components/agenda/clientActions'
import type { ProfileItem } from '../types'
import { copyWithFeedback } from '../clipboard'
import { CopyIcon, LockIcon } from '../icons'
import { useT } from '../i18n'
import { PreferencesPanel } from './PreferencesPanel'
import { AvatarCropper } from './AvatarCropper'

export function ProfileModal({
  profile,
  onClose,
  onSaved,
}: {
  profile: ProfileItem
  onClose: () => void
  onSaved: (profile: ProfileItem) => void
}) {
  const [preview, setPreview] = useState(profile.avatarUrl || '')
  const [avatarData, setAvatarData] = useState('')
  const [removeAvatar, setRemoveAvatar] = useState(false)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const [tab, setTab] = useState<'profil' | 'preferensi'>('profil')
  const [confirmClose, setConfirmClose] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const t = useT()
  const isDirty = () => {
    const form = formRef.current
    if (!form) return false
    const name = (form.elements.namedItem('name') as HTMLInputElement | null)?.value ?? profile.name
    const title = (form.elements.namedItem('title') as HTMLInputElement | null)?.value ?? ''
    return name !== profile.name || title !== (profile.title || '') || Boolean(avatarData) || removeAvatar
  }
  // Tutup dengan pengaman: bila ada perubahan belum disimpan, tanyakan dulu.
  const requestClose = () => {
    if (pending) return
    if (isDirty()) setConfirmClose(true)
    else onClose()
  }
  const submit = (formData: FormData) => {
    setError('')
    formData.set('id', String(profile.id))
    startTransition(async () => {
      const result = await updateProfile(formData)
      if (!result.success) return setError(result.error)
      onSaved({
        ...profile,
        name: String(formData.get('name')),
        title: String(formData.get('title') || ''),
        avatarUrl: removeAvatar ? null : result.data.avatarUrl || profile.avatarUrl,
      })
      onClose()
    })
  }
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-[2px] sm:items-center sm:p-5"
      onMouseDown={(event) => event.target === event.currentTarget && requestClose()}
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#0088CC]">{t('Akun Saya')}</p>
            <h2 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">
              {tab === 'profil' ? t('Pengaturan Profil') : t('Preferensi Aplikasi')}
            </h2>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label={t('Tutup')}
            className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-xl text-slate-500 transition hover:bg-slate-200"
          >
            ×
          </button>
        </div>
        <div role="tablist" className="flex shrink-0 gap-1 border-b border-slate-100 px-5 pt-2 sm:px-6">
          {(
            [
              ['profil', t('Profil')],
              ['preferensi', t('Preferensi')],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`-mb-px border-b-2 px-3 pb-2.5 pt-1.5 text-sm font-bold transition ${
                tab === key
                  ? 'border-[#1E3A8A] text-[#1E3A8A]'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === 'preferensi' && (
          <div className="overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pb-6">
            <PreferencesPanel profileKey={profile.profileKey} />
            <button
              type="button"
              onClick={requestClose}
              className="mt-4 w-full rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
            >
              {t('Tutup')}
            </button>
          </div>
        )}
        <form
          ref={formRef}
          hidden={tab !== 'profil'}
          action={submit}
          className="grid gap-3 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:gap-4 sm:px-6 sm:pb-6"
        >
          <div className="flex items-center gap-4">
            <div className="relative grid h-16 w-16 shrink-0 sm:h-20 sm:w-20 place-items-center overflow-hidden rounded-full bg-blue-50 text-lg font-bold text-[#1E3A8A]">
              {preview ? (
                <Image
                  src={preview}
                  alt="Pratinjau foto profil"
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              ) : (
                profile.name
                  .split(' ')
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join('')
              )}
            </div>
            <div className="flex min-w-0 flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-[#1E3A8A] shadow-sm">
              {preview ? t('Ganti Foto') : t('Tambah Foto')}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={async (event) => {
                  const file = event.target.files?.[0]
                  if (!file) return
                  setError('')
                  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
                    return setError(t('Foto harus berupa JPG, PNG, atau WebP.'))
                  }
                  if (file.size > 15 * 1024 * 1024) {
                    return setError(t('Ukuran foto terlalu besar (maksimal 15 MB).'))
                  }
                  // Buka pemotong bulat; foto baru disimpan setelah pengguna menekan "Selesai".
                  setCropFile(file)
                  event.target.value = ''
                }}
              />
              <input type="hidden" name="avatarData" value={avatarData} />
              <input type="hidden" name="removeAvatar" value={removeAvatar ? '1' : ''} />
            </label>
            {preview && (
              <button
                type="button"
                onClick={() => {
                  setPreview('')
                  setAvatarData('')
                  setRemoveAvatar(true)
                }}
                className="rounded-xl border border-red-200 bg-white px-4 py-2.5 text-xs font-bold text-red-600 shadow-sm transition hover:bg-red-50"
              >
                {t('Hapus Foto')}
              </button>
            )}
            </div>
            <p className="text-[10px] leading-relaxed text-slate-400">
              {removeAvatar
                ? t('Foto akan dihapus setelah Anda menekan Simpan.')
                : t('JPG, PNG, atau WebP. Anda bisa memotongnya sendiri.')}
            </p>
            </div>
          </div>
          <label className="field-label">
            {t('Nama Lengkap')}
            <input name="name" required defaultValue={profile.name} className="input mt-2" />
          </label>
          <label className="field-label">
            <span className="flex items-center justify-between">
              <span>{t('Email')}</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                <LockIcon /> {t('Terkunci')}
              </span>
            </span>
            <input
              readOnly
              type="email"
              value={profile.email}
              aria-readonly="true"
              className="input mt-2 cursor-not-allowed bg-slate-50 text-slate-500"
            />
          </label>
          <label className="field-label">
            {t('Jabatan')}
            <input name="title" defaultValue={profile.title || ''} className="input mt-2" />
          </label>
          <label className="field-label">
            <span className="flex items-center justify-between">
              <span>{t('Username Telegram')}</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                <LockIcon /> {t('Terkunci')}
              </span>
            </span>
            <input
              readOnly
              value={profile.telegramUsername || t('Otomatis terisi saat bot terhubung')}
              aria-readonly="true"
              className="input mt-2 cursor-not-allowed bg-slate-50 text-slate-500"
            />
          </label>
          <label className="field-label">
            <span className="flex items-center justify-between">
              <span>{t('PIN Pengguna')}</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                <LockIcon /> {t('Terkunci')}
              </span>
            </span>
            <div className="mt-2 flex">
              <input
                readOnly
                aria-readonly="true"
                value={profile.userPin || ''}
                aria-label="PIN pengguna"
                className="input cursor-not-allowed rounded-r-none bg-slate-50 font-bold tracking-[0.2em] text-slate-600"
              />
              <button
                type="button"
                disabled={!profile.userPin}
                onClick={() => profile.userPin && copyWithFeedback(profile.userPin, 'PIN')}
                className="flex items-center gap-2 rounded-r-xl bg-[#1E3A8A] px-4 text-xs font-bold text-white disabled:bg-slate-300"
              >
                <CopyIcon />
                {t('Salin')}
              </button>
            </div>
            <span className="mt-1.5 block text-[10px] font-medium leading-relaxed text-slate-400">
              {t('Email, username Telegram, dan PIN dikunci sistem untuk keamanan akun Anda.')}
            </span>
          </label>
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
              {error}
            </p>
          )}
          <div className="grid grid-cols-[auto_1fr] gap-3">
            <button
              type="button"
              onClick={requestClose}
              className="rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
            >
              {t('Batal')}
            </button>
            <button
              disabled={pending}
              className="primary-button w-full justify-center py-3.5 disabled:opacity-60"
            >
              {pending ? t('Menyimpan...') : t('Simpan Perubahan')}
            </button>
          </div>
          <a
            href="/api/auth/logout"
            className="flex w-full items-center justify-center rounded-xl border border-red-200 py-3 text-xs font-bold text-red-600 hover:bg-red-50"
          >
            {t('Keluar dari Akun')}
          </a>
        </form>
      </div>
      {confirmClose && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-5 backdrop-blur-[2px]"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-close-title"
          onMouseDown={(event) => event.stopPropagation()}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h3 id="confirm-close-title" className="text-lg font-bold text-slate-900">
              {t('Simpan perubahan?')}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              {t('Ada perubahan profil yang belum disimpan. Jika ditutup sekarang, perubahan akan hilang.')}
            </p>
            <div className="mt-5 grid gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmClose(false)
                  formRef.current?.requestSubmit()
                }}
                className="primary-button w-full justify-center py-3"
              >
                {t('Simpan Perubahan')}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-red-200 px-5 py-3 text-sm font-bold text-red-600 transition hover:bg-red-50"
              >
                {t('Buang Perubahan')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClose(false)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
              >
                {t('Lanjut Mengedit')}
              </button>
            </div>
          </div>
        </div>
      )}
      {cropFile && (
        <AvatarCropper
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onDone={(data) => {
            setAvatarData(data)
            setPreview(data)
            setRemoveAvatar(false)
            setCropFile(null)
          }}
        />
      )}
    </div>
  )
}
