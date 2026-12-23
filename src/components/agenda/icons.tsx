import { type ReactNode } from 'react'

export function Icon({
  children,
  className = 'h-5 w-5',
  viewBox = '0 0 24 24',
}: {
  children: ReactNode
  className?: string
  viewBox?: string
}) {
  return (
    <svg
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const CalendarIcon = () => (
  <Icon>
    <path d="M7 3v3M17 3v3M4.5 9h15M5.5 5h13a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
    <path d="M8 13h2M14 13h2M8 17h2" />
  </Icon>
)

export const PeopleIcon = () => (
  <Icon>
    <path d="M16 19v-1.3c0-2-1.9-3.7-4.2-3.7H8.2C5.9 14 4 15.7 4 17.7V19M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM16 7a3 3 0 0 1 0 5.8M18 15c1.2.6 2 1.7 2 3v1" />
  </Icon>
)

export const LogIcon = () => (
  <Icon>
    <path d="M7 4.5H5.5A1.5 1.5 0 0 0 4 6v14h14a2 2 0 0 0 2-2V6a1.5 1.5 0 0 0-1.5-1.5H17M8 2h8v5H8zM8 11h8M8 15h6" />
  </Icon>
)

export const RecapIcon = () => (
  <Icon>
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  </Icon>
)

export const ClockIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icon>
)

export const LocationIcon = () => (
  <Icon>
    <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" />
    <circle cx="12" cy="10" r="2.2" />
  </Icon>
)

export const BellIcon = () => (
  <Icon>
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" />
  </Icon>
)

export const Chevron = () => (
  <Icon className="h-4 w-4">
    <path d="m7 9 5 5 5-5" />
  </Icon>
)

export const CopyIcon = () => (
  <Icon className="h-4 w-4">
    <rect x="8" y="8" width="11" height="11" rx="2" />
    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
  </Icon>
)

export const MegaphoneIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <path d="m3 11 18-5v12L3 14v-3Z" />
    <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
  </Icon>
)

export const AlertTriangleIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <path d="m10.3 3.9-8.1 14a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3l-8.1-14a2 2 0 0 0-3.4 0Z" />
    <path d="M12 9v4M12 17h.01" />
  </Icon>
)

export const BanIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="m5.6 5.6 12.8 12.8" />
  </Icon>
)

export const CheckIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <path d="m5 12 4.5 4.5L19 7" />
  </Icon>
)

export const CheckDoubleIcon = ({ className = 'h-3.5 w-3.5' }: { className?: string }) => (
  <Icon className={className}>
    <path d="m2 12.5 4 4L14.5 8" />
    <path d="m8.5 16.5 1.5 1.5 9-9" />
  </Icon>
)

export const XIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Icon>
)

export const ArrowLeftIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <path d="M19 12H5M12 19l-7-7 7-7" />
  </Icon>
)

export const ArrowRightIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <path d="M5 12h14M12 5l7 7-7 7" />
  </Icon>
)

export const LockIcon = ({ className = 'h-3.5 w-3.5' }: { className?: string }) => (
  <Icon className={className}>
    <rect x="5" y="10" width="14" height="11" rx="2" />
    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
  </Icon>
)

export const TelegramIcon = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M21.7 3.3 18.4 20c-.2 1.2-.9 1.5-1.9.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.2-8.3c.4-.4-.1-.6-.6-.2L5.7 13.6.8 12.1c-1.1-.3-1.1-1.1.2-1.6L20.2 3c.9-.3 1.7.2 1.5.3Z" />
  </svg>
)

export const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.6 4.6 0 0 1-2 3v2.5h3.3c1.9-1.8 2.9-4.4 2.9-7.4Z"
    />
    <path
      fill="#34A853"
      d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.5c-.9.6-2.1 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3v2.6A10 10 0 0 0 12 22Z"
    />
    <path fill="#FBBC05" d="M6.4 14a6 6 0 0 1 0-4V7.4H3A10 10 0 0 0 3 16.6L6.4 14Z" />
    <path
      fill="#EA4335"
      d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.8A9.7 9.7 0 0 0 3 7.4L6.4 10c.8-2.4 3-4.1 5.6-4.1Z"
    />
  </svg>
)

export function SearchIcon() {
  return (
    <Icon className="h-4 w-4">
      <circle cx="11" cy="11" r="6" />
      <path d="m16 16 4 4" />
    </Icon>
  )
}

export const SunIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Icon>
)

export const MoonIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
  </Icon>
)

export const MonitorIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </Icon>
)

export const GlobeIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </Icon>
)

export const TextSizeIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <path d="M4 19 9 6l5 13M5.8 15h6.4M16 19l3-7 3 7M17 17h4" />
  </Icon>
)

export const SparkleIcon = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <Icon className={className}>
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />
  </Icon>
)

export const SendIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z" />
  </Icon>
)

export const MicIcon = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <Icon className={className}>
    <rect x="9" y="2" width="6" height="12" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" />
  </Icon>
)
