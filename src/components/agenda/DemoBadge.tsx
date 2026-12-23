'use client'

import { DEMO_BADGE_TEXT, DEMO_WATERMARK } from '@/demo/config'

/** Watermark diagonal tipis di seluruh halaman + kartu "Demo" di kiri bawah. */
export function DemoBadge() {
  const rows = Array.from({ length: 9 })
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[90] overflow-hidden select-none">
        <div className="absolute -inset-[50%] flex -rotate-[24deg] flex-col justify-center gap-24 opacity-[0.06] dark:opacity-[0.1]">
          {rows.map((_, row) => (
            <div key={row} className="flex gap-16 whitespace-nowrap text-2xl font-extrabold tracking-wide text-slate-900 [html[data-resolved='dark']_&]:text-white" style={{ marginLeft: row % 2 ? '-6rem' : 0 }}>
              {Array.from({ length: 10 }).map((__, col) => (
                <span key={col}>{DEMO_WATERMARK}</span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="pointer-events-none fixed bottom-[7.5rem] left-3 z-[95] lg:bottom-4">
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-amber-300/70 bg-amber-50/95 px-3 py-2 text-[11px] font-bold text-amber-900 shadow-lg backdrop-blur">
          <span className="rounded-md bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-white">DEMO</span>
          {DEMO_BADGE_TEXT}
        </div>
      </div>
    </>
  )
}
