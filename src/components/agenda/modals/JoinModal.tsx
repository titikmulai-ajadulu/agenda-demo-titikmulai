import { useState, useTransition } from 'react'
import { joinWorkspaceByCode, requestPersonalAccess } from '@/components/agenda/clientActions'
import type { WorkspaceItem } from '../types'
import { tr } from '@/components/agenda/i18n'

function parseToken(raw: string) {
  const trimmed = raw.trim()
  if (!trimmed) return { mode: 'code' as const, value: '' }
  try {
    const url = trimmed.startsWith('http')
      ? new URL(trimmed)
      : new URL(trimmed, 'https://agendain.local')
    const share = url.searchParams.get('share')
    if (share) return { mode: 'share' as const, value: share.trim() }
    const join = url.searchParams.get('join')
    if (join) return { mode: 'code' as const, value: join.trim().toUpperCase() }
  } catch {
    // Abaikan jika bukan URL valid, perlakukan sebagai kode langsung
  }
  if (/^\d{6}$/.test(trimmed)) return { mode: 'share' as const, value: trimmed }
  return { mode: 'code' as const, value: trimmed.toUpperCase() }
}

export function JoinModal({
  initial = '',
  onClose,
  onJoined,
  onRequested,
}: {
  initial?: string
  onClose: () => void
  onJoined: (workspace: WorkspaceItem) => void
  onRequested: (message: string) => void
}) {
  const [input, setInput] = useState(initial)
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    const parsed = parseToken(input)
    if (!parsed.value) return setError(tr('Masukkan kode grup atau tautan undangan.'))

    startTransition(async () => {
      if (parsed.mode === 'share') {
        const res = await requestPersonalAccess(parsed.value)
        if (!res.success) return setError(res.error)
        onClose()
        onRequested(
          res.data.status === 'existing'
            ? `Anda sudah memiliki akses atau permintaan tertunda untuk Agenda ${res.data.ownerName}.`
            : `Permintaan akses terkirim ke ${res.data.ownerName}.`,
        )
        return
      }

      const res = await joinWorkspaceByCode(parsed.value)
      if (!res.success) return setError(res.error)
      onClose()
      if (res.data.status === 'joined' && res.data.workspace) {
        onJoined(res.data.workspace)
      } else if (res.data.status === 'existing') {
        onRequested('Anda sudah menjadi anggota grup ini.')
      } else {
        onRequested('Permintaan bergabung terkirim dan menunggu persetujuan pemilik grup.')
      }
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
              {tr('Akses Bersama')}
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">{tr('Gabung Grup / Agenda')}</h2>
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
        <form onSubmit={submit} className="mt-5 grid gap-4">
          <label className="field-label">
            {tr('Kode Grup atau Tautan Undangan')}
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              required
              autoFocus
              className="input mt-2"
              placeholder={tr('Contoh: GRP-8291 atau tempel tautan undangan')}
            />
          </label>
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
              {pending ? 'Memproses...' : 'Gabung Sekarang'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
