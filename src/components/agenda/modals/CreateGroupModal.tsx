import { useState, useTransition } from 'react'
import {
  createWorkspace,
} from '@/components/agenda/clientActions'
import type { WorkspaceItem } from '../types'
import { tr } from '@/components/agenda/i18n'

export function CreateGroupModal({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (workspace: WorkspaceItem) => void
}) {
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const submit = (formData: FormData) => {
    startTransition(async () => {
      const result = await createWorkspace(formData)
      if (!result.success) return setError(result.error)
      onCreated({ ...result.data, members: result.data.members })
    })
  }
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 backdrop-blur-[2px] sm:items-center sm:p-5"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl sm:p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#0088CC]">
              {tr('Workspace Baru')}
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">{tr('Buat Grup')}</h2>
          </div>
          <button onClick={onClose} className="text-2xl text-slate-400">
            ×
          </button>
        </div>
        <form action={submit} className="mt-5 grid gap-4">
          <label className="field-label">
            {tr('Nama Grup')}
            <input
              name="name"
              required
              maxLength={100}
              className="input mt-2"
              placeholder={tr('Contoh: Tim Marketing')}
              autoFocus
            />
          </label>
          <p className="rounded-xl bg-blue-50 p-4 text-xs leading-relaxed text-slate-600">
            Grup dapat dibuat tanpa mengundang anggota. PIN, akun Google, atau tautan dapat
            digunakan setelah grup selesai dibuat.
          </p>
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="secondary-button flex-1 justify-center"
            >
              {tr('Batal')}
            </button>
            <button
              disabled={pending}
              className="primary-button flex-1 justify-center disabled:opacity-50"
            >
              {pending ? 'Membuat...' : 'Buat Grup'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
