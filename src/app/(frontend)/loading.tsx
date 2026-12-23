export default function Loading() {
  return (
    <div
      style={{
        background: 'linear-gradient(135deg, #0B1942 0%, #132B6B 55%, #0077B6 100%)',
      }}
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center text-white"
    >
      <div className="grid h-24 w-24 place-items-center rounded-3xl border border-white/35 bg-white/15 shadow-2xl backdrop-blur-xl">
        <svg width="52" height="52" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="4.5" width="18" height="16.5" rx="3.5" stroke="white" strokeWidth="1.9" />
          <path d="M3 9.5H21" stroke="white" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M8 2.5V5.5M16 2.5V5.5" stroke="#7DD3FC" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M8.5 14.5L11 17L16 12" stroke="#38BDF8" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <p className="mt-5 text-2xl font-extrabold tracking-tight">
        Agenda<span className="text-[#38BDF8]">In</span>
      </p>
    </div>
  )
}
