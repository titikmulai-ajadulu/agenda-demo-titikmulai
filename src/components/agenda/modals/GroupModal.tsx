import { useState, useTransition } from 'react'
import { createWorkspace } from '@/components/agenda/clientActions'
import type { WorkspaceItem } from '../types'
import { tr } from '@/components/agenda/i18n'

export function GroupModal({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (workspace: WorkspaceItem) => void
}) {
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()

  const submit = (formData: FormData) => {
    setError('')
    startTransition(async () => {
      const result = await createWorkspace(formData)
      if (!result.success) return setError(result.error)
      onCreated(result.data)
      onClose()
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-[2px] sm:items-center sm:p-5"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#0088CC]">
              {tr('Workspace Baru')}
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">{tr('Buat Grup Agenda')}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Tutup')}
            className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-xl text-slate-500"
          >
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
              autoFocus
              className="input mt-2"
              placeholder={tr('Contoh: Divisi Operasional')}
            />
          </label>
          <p className="text-xs leading-relaxed text-slate-500">
            {tr('Anda akan otomatis menjadi pembuat dan pemilik grup ini (maksimal 5 anggota per grup).')}
          </p>
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
              {error}
            </p>
          )}
          <div className="mt-1 grid grid-cols-[auto_1fr] gap-3">
            <button
              type="button"
              onClick={onClose}
              className="secondary-button justify-center py-3.5"
            >
              {tr('Batal')}
            </button>
            <button
              disabled={pending}
              className="primary-button justify-center py-3.5 disabled:opacity-60"
            >
              {pending ? 'Membuat...' : 'Buat Grup'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
