'use client'

import { useEffect, useState } from 'react'

export function SplashScreen() {
  const [phase, setPhase] = useState<'show' | 'fade' | 'gone'>('show')

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('fade'), 1500)
    const t2 = setTimeout(() => setPhase('gone'), 2000)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [])

  if (phase === 'gone') return null

  return (
    <div
      aria-hidden="true"
      style={{
        background: 'linear-gradient(135deg, #0B1942 0%, #132B6B 55%, #0077B6 100%)',
      }}
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden text-white transition-all duration-500 ease-out ${
        phase === 'fade' ? 'pointer-events-none scale-105 opacity-0' : 'scale-100 opacity-100'
      }`}
    >
      {/* Cahaya gradasi dekoratif */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#38BDF8]/25 blur-3xl animate-pulse" />
      <div className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-indigo-400/25 blur-3xl animate-pulse" />

      <div className="relative flex flex-col items-center">
        <div className="absolute inset-0 -m-3 animate-ping rounded-3xl bg-white/15 [animation-duration:2s]" />

        <div className="relative grid h-24 w-24 place-items-center rounded-3xl border border-white/35 bg-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.35),inset_0_1.5px_1px_rgba(255,255,255,0.75)] backdrop-blur-xl">
          <svg width="52" height="52" viewBox="0 0 24 24" fill="none">
            <rect
              x="3"
              y="4.5"
              width="18"
              height="16.5"
              rx="3.5"
              fill="white"
              fillOpacity="0.14"
              stroke="white"
              strokeWidth="1.9"
            />
            <path d="M3 9.5H21" stroke="white" strokeWidth="1.9" strokeLinecap="round" />
            <path d="M8 2.5V5.5M16 2.5V5.5" stroke="#7DD3FC" strokeWidth="2.2" strokeLinecap="round" />
            <path
              d="M8.5 14.5L11 17L16 12"
              stroke="#38BDF8"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <h1 className="mt-6 text-2xl font-extrabold tracking-tight text-white">
          Agenda<span className="text-[#38BDF8]">In</span>
        </h1>
        <p className="mt-1.5 text-xs font-medium tracking-wide text-blue-100/85">
          Jadwal Teratur · Pengingat Otomatis
        </p>

        <div className="mt-7 flex items-center gap-1.5">
          <span className="h-2 w-2 animate-bounce rounded-full bg-white [animation-delay:-0.3s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-[#38BDF8] [animation-delay:-0.15s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-white" />
        </div>
      </div>
    </div>
  )
}
