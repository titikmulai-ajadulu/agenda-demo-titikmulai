import { useState } from 'react'
import type { InvitationItem, NotificationItem } from './types'
import { BellIcon, CheckDoubleIcon } from './icons'
import { formatStamp } from './utils'
import { tr } from '@/components/agenda/i18n'

export function NotificationBell({
  items,
  invitations,
  onOpen,
  onDecide,
  onGoGroups,
}: {
  items: NotificationItem[]
  invitations: InvitationItem[]
  onOpen: () => void
  onDecide: (id: string | number, decision: 'approved' | 'rejected') => void
  onGoGroups: () => void
}) {
  const [open, setOpen] = useState(false)
  const [unreadSnapshot, setUnreadSnapshot] = useState<Set<string>>(new Set())
  const unread = items.filter((item) => !item.read).length

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next && unread) {
      setUnreadSnapshot(new Set(items.filter((item) => !item.read).map((item) => String(item.id))))
      onOpen()
    } else if (!next) {
      setUnreadSnapshot(new Set())
    }
  }

  return (
    <div className="relative">
      <button
        onClick={toggle}
        aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'}
        className="relative grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-500"
      >
        <BellIcon />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#0088CC] px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={toggle} />
          <div className="fixed inset-x-3 top-[4.5rem] z-50 max-h-[70dvh] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
            <div className="flex items-center justify-between px-3 py-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {tr('Notifikasi (7 Hari Terakhir)')}
              </p>
              <div className="flex items-center gap-3 text-[10px] font-semibold">
                <span className="inline-flex items-center gap-1 text-[#0088CC]">
                  <span className="h-2 w-2 rounded-full bg-[#0088CC]" />
                  {tr('Baru')}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-slate-300" />
                  {tr('Dibaca')}
                </span>
              </div>
            </div>
            {items.length === 0 && (
              <p className="px-3 py-8 text-center text-sm text-slate-400">
                {tr('Belum ada notifikasi dalam minggu ini.')}
              </p>
            )}
            <div className="space-y-1.5">
              {items.map((item) => {
                const isUnread = !item.read || unreadSnapshot.has(String(item.id))
                const pendingInvite =
                  item.type === 'invite' || item.type === 'join_request'
                    ? invitations.find(
                        (inv) => inv.status === 'pending' && String(inv.id) === item.entityId,
                      )
                    : undefined
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border px-3 py-3 transition ${
                      isUnread
                        ? 'border-sky-200 border-l-4 border-l-[#0088CC] bg-sky-50/90'
                        : 'border-slate-200/80 bg-slate-100/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`text-sm font-bold ${
                          isUnread ? 'text-[#1E3A8A]' : 'text-slate-600'
                        }`}
                      >
                        {item.title}
                      </p>
                      {isUnread ? (
                        <span className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0088CC] px-2 py-0.5 text-[9px] font-bold text-white">
                          {tr('Baru')}
                        </span>
                      ) : (
                        <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-slate-400">
                          <CheckDoubleIcon />
                          {tr('Dibaca')}
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-0.5 text-xs leading-relaxed ${
                        isUnread ? 'text-slate-700' : 'text-slate-500'
                      }`}
                    >
                      {item.body}
                    </p>
                    <p className="mt-1 text-[10px] font-semibold text-slate-400">
                      {formatStamp(item.createdAt)}
                    </p>
                    {pendingInvite && (
                      <div className="mt-2 flex gap-2">
                        <button
                          onClick={() => onDecide(pendingInvite.id, 'approved')}
                          className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-bold text-white"
                        >
                          {tr('Setujui')}
                        </button>
                        <button
                          onClick={() => onDecide(pendingInvite.id, 'rejected')}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600"
                        >
                          {tr('Tolak')}
                        </button>
                        <button
                          onClick={() => {
                            setOpen(false)
                            onGoGroups()
                          }}
                          className="ml-auto text-xs font-bold text-[#0088CC]"
                        >
                          {tr('Buka')}
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
