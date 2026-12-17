import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Techfest Swag Wall',
  description: 'A place to show what you built at Techfest.',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>
}
