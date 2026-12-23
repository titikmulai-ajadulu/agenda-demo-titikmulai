'use client'

import { useEffect, useRef } from 'react'

const ACTIVE_MS = 5_000 // pengguna aktif: segarkan tiap 5 detik
const IDLE_MS = 30_000 // tidak ada aktivitas > 2 menit: tiap 30 detik
const IDLE_AFTER_MS = 2 * 60_000
const SLEEP_AFTER_MS = 10 * 60_000 // tidak ada aktivitas > 10 menit: berhenti sampai ada gerakan

/**
 * Sinkronisasi "hampir real-time" lewat polling yang hemat:
 *  - hanya berjalan saat tab terlihat,
 *  - melambat saat pengguna diam, berhenti saat lama tidak aktif (agar database Neon bisa tidur),
 *  - langsung menyegarkan begitu tab dibuka lagi / ada aktivitas / koneksi kembali.
 */
export function useLiveSync({
  enabled,
  onTick,
}: {
  enabled: boolean
  onTick: () => Promise<void>
}) {
  const tickRef = useRef(onTick)
  useEffect(() => {
    tickRef.current = onTick
  })

  useEffect(() => {
    if (!enabled) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let running = false
    let stopped = false
    let lastActivity = Date.now()

    const schedule = (ms: number) => {
      if (stopped) return
      clearTimeout(timer)
      timer = setTimeout(run, ms)
    }
    const run = async () => {
      timer = undefined
      if (stopped || running || document.visibilityState !== 'visible') return
      running = true
      try {
        await tickRef.current()
      } catch {
        // gangguan jaringan sesaat: coba lagi di putaran berikutnya
      } finally {
        running = false
      }
      const idle = Date.now() - lastActivity
      if (idle <= SLEEP_AFTER_MS) schedule(idle > IDLE_AFTER_MS ? IDLE_MS : ACTIVE_MS)
    }
    const wake = () => {
      lastActivity = Date.now()
      if (timer === undefined && !running && document.visibilityState === 'visible') schedule(0)
    }

    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll', 'focus', 'online'] as const
    events.forEach((name) => window.addEventListener(name, wake, { passive: true }))
    document.addEventListener('visibilitychange', wake)
    schedule(ACTIVE_MS)
    return () => {
      stopped = true
      clearTimeout(timer)
      events.forEach((name) => window.removeEventListener(name, wake))
      document.removeEventListener('visibilitychange', wake)
    }
  }, [enabled])
}
