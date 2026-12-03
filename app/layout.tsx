import type { ReactNode } from 'react'
import type { Metadata, Viewport } from 'next'
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next, Gabarito } from 'next/font/google'
import './globals.css'

const display = Gabarito({
  subsets: ['latin'],
  variable: '--font-gabarito',
  display: 'swap',
})

const body = Atkinson_Hyperlegible_Next({
  subsets: ['latin'],
  variable: '--font-atkinson',
  display: 'swap',
})

const mono = Atkinson_Hyperlegible_Mono({
  subsets: ['latin'],
  variable: '--font-atkinson-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: { default: 'Viajaí', template: '%s · Viajaí' },
  description:
    'Planeje a viagem com a família e os amigos: lugares, roteiro, gastos e reservas num link só.',
  applicationName: 'Viajaí',
  appleWebApp: { capable: true, title: 'Viajaí', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: '#f5f9f8',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body className="min-h-dvh bg-espuma font-sans text-oceano antialiased">{children}</body>
    </html>
  )
}
