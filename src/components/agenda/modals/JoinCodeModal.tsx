import { useState, useTransition } from 'react'
import {
  joinWorkspaceByCode,
} from '@/components/agenda/clientActions'
import type { WorkspaceItem } from '../types'
import { tr } from '@/components/agenda/i18n'

export function JoinCodeModal({
  onClose,
  onNotice,
  onJoined,
  initialCode = '',
}: {
  onClose: () => void
  onNotice: (message: string) => void
  onJoined: (workspace: WorkspaceItem) => void
  initialCode?: string
}) {
  const [code, setCode] = useState(initialCode)
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const valid = /^[A-Z0-9-]{6,12}$/.test(code)
  const submit = () => {
    setError('')
    startTransition(async () => {
      const result = await joinWorkspaceByCode(code)
      if (!result.success) return setError(result.error)
      onClose()
      if (result.data.status === 'joined' && result.data.workspace) {
        onJoined(result.data.workspace)
        onNotice('Anda langsung bergabung karena grup mengizinkan akses lewat kode atau tautan.')
      } else if (result.data.status === 'pending') {
        onNotice('Permintaan bergabung dikirim dan menunggu persetujuan pembuat atau pemilik grup.')
      } else {
        onNotice('Akun Anda sudah menjadi anggota grup ini.')
      }
    })
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 backdrop-blur-[2px] sm:items-center sm:p-5">
      <div className="max-h-[92dvh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl sm:p-6">
        <h2 className="text-xl font-bold text-slate-900">{tr('Gabung dengan Kode')}</h2>
        <p className="mt-2 text-sm text-slate-500">{tr('Masukkan kode undangan grup.')}</p>
        <input
          autoFocus
          value={code}
          onChange={(event) =>
            setCode(
              event.target.value
                .toUpperCase()
                .replace(/[^A-Z0-9-]/g, '')
                .slice(0, 12),
            )
          }
          className="input mt-5 text-center font-bold tracking-[0.2em]"
          placeholder={tr('AG8K2M9')}
        />
        <div className="mt-5 flex gap-2">
          <button onClick={onClose} className="secondary-button flex-1 justify-center">
            {tr('Batal')}
          </button>
          <button
            disabled={!valid || pending}
            onClick={submit}
            className="primary-button flex-1 justify-center disabled:opacity-50"
          >
            {pending ? 'Memeriksa...' : 'Gabung'}
          </button>
        </div>
        {error && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
