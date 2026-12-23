/** Logo titikmulai (public/logo.svg) di atas kotak putih agar terbaca di latar gelap. */
export function Logo({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl bg-white p-1 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="titikmulai" className="h-full w-full object-contain" />
    </span>
  )
}
