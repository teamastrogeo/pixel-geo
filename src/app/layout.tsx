import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Vixel for Geo',
  description: 'Pixel art animated Gantt & Planner for geological exploration',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
