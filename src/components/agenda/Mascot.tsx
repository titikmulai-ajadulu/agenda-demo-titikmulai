'use client'

import { useState } from 'react'

/**
 * Maskot animasi untuk kartu kosong / hasil pencarian tidak ditemukan.
 * File: public/maskot.webp. Bila file belum ada, komponen tidak menampilkan apa pun.
 */
export function Mascot({ className = '' }: { className?: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element -- webp animasi: jangan lewat optimasi gambar
    <img
      src="/maskot.webp"
      alt=""
      aria-hidden="true"
      draggable={false}
      onError={() => setFailed(true)}
      className={`mx-auto mb-3 h-32 w-32 select-none object-contain sm:h-40 sm:w-40 ${className}`}
    />
  )
}
