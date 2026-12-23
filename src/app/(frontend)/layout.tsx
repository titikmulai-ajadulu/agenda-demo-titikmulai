import type { Metadata, Viewport } from 'next'
import { SplashScreen } from '@/components/agenda/SplashScreen'
import { ConnectionStatus } from '@/components/agenda/ConnectionStatus'
import { ToastViewport } from '@/components/agenda/ToastViewport'
import { Inter } from 'next/font/google'
import React from 'react'

import { PreferencesProvider } from '@/components/agenda/i18n'
import { DEFAULT_PREFS, THEME_BOOT_SCRIPT } from '@/lib/prefs'
import { DemoBadge } from '@/components/agenda/DemoBadge'

import './styles.css'

// Font di-host sendiri saat build (tanpa permintaan ke Google saat pengguna membuka aplikasi).
const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-inter',
  display: 'swap',
})

const title = 'AgendaIn Demo'
const description = 'Demo aplikasi penjadwalan tim. Data contoh, tidak disimpan.'

export const metadata: Metadata = {
    title: { default: title, template: `%s · ${title}` },
  description,
  applicationName: title,
  robots: { index: false, follow: false },
  icons: { icon: '/favicon.svg' },
 appleWebApp: {
    capable: true,
    title,
    statusBarStyle: 'default',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0B1942',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Preferensi tampilan (bahasa, ukuran teks, tema) tersimpan di cookie per perangkat.
  const prefs = DEFAULT_PREFS
  return (
    <html
      lang={prefs.lang}
      data-theme={prefs.theme}
      data-font={prefs.font}
      data-resolved={prefs.theme === 'dark' ? 'dark' : 'light'}
      suppressHydrationWarning
      className={`${inter.variable} bg-[#0B1942]`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[#0B1942] text-slate-900 antialiased">
        <PreferencesProvider initial={prefs}>
          <SplashScreen />
          <ConnectionStatus />
          <DemoBadge />
          <ToastViewport />
          {children}
        </PreferencesProvider>
      </body>
    </html>
  )
}
