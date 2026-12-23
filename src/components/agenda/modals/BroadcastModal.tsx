import { useState, useTransition } from 'react'
import { broadcastToWorkspace } from '@/components/agenda/clientActions'
import type { WorkspaceItem } from '../types'
import { MegaphoneIcon } from '../icons'
import { tr } from '@/components/agenda/i18n'

export function BroadcastModal({
  workspace,
  onClose,
  onNotice,
}: {
  workspace: WorkspaceItem
  onClose: () => void
  onNotice: (message: string) => void
}) {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const others = workspace.members.length - 1

  const send = () => {
    setError('')
    startTransition(async () => {
      const result = await broadcastToWorkspace(workspace.id, message)
      if (!result.success) return setError(result.error)
      onClose()
      onNotice(
        result.data.recipients === 0
          ? 'Belum ada anggota lain di grup ini.'
          : `Pengumuman terkirim ke ${result.data.recipients} anggota (${result.data.telegram} lewat Telegram, semuanya masuk ke notifikasi aplikasi).`,
      )
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 backdrop-blur-[2px] sm:items-center sm:p-5"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#0088CC]">{tr('Pengumuman')}</p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">{tr('Kirim ke seluruh anggota')}</h2>
            <p className="mt-1 text-xs font-bold text-slate-400">{workspace.name}</p>
          </div>
          <button onClick={onClose} aria-label={tr('Tutup')} className="h-8 text-2xl text-slate-400">
            ×
          </button>
        </div>
        <label className="field-label mt-5">
          {tr('Isi pengumuman')}
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value.slice(0, 400))}
            className="input mt-2 min-h-32 resize-none"
            placeholder={tr('Contoh: Rapat dimajukan menjadi pukul 08.00, mohon hadir tepat waktu.')}
            autoFocus
          />
          <span className="mt-1 block text-right text-[11px] font-medium text-slate-400">
            {message.length}/400
          </span>
        </label>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          Dikirim ke {others > 0 ? `${others} anggota lain` : 'anggota lain'} lewat{' '}
          <strong>{tr('Telegram')}</strong> (bagi yang sudah terhubung) dan <strong>notifikasi lonceng</strong> di
          aplikasi.
        </p>
        {error && <p className="mt-3 text-xs font-semibold text-red-500">{error}</p>}
        <div className="mt-5 grid grid-cols-[auto_1fr] gap-3">
          <button onClick={onClose} className="secondary-button justify-center py-3.5">
            {tr('Batal')}
          </button>
          <button
            onClick={send}
            disabled={pending || message.trim().length < 3}
            className="primary-button justify-center py-3.5 disabled:opacity-50"
          >
            {pending ? (
              'Mengirim...'
            ) : (
              <>
                <MegaphoneIcon /> Kirim Pengumuman
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
