import React from 'react'
import type { Metadata } from 'next'
import { Providers } from './providers'
import ClientLayout from '../components/layout/ClientLayout'
import './globals.css'

export const metadata: Metadata = {
  title: 'EcoVision AI – Smart Waste Segregation & Circular Economy',
  description: 'Award-winning AI platform combining YOLOv8 computer vision waste detection with circular economy analytics.',
  keywords: ['waste detection', 'AI segregation', 'circular economy', 'recycling map', 'YOLOv8'],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Manrope:wght@400;500;600;700;800&family=Poppins:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body className="antialiased font-sans bg-[#0B1220] text-slate-100 min-h-screen flex flex-col selection:bg-emerald-500 selection:text-white">
        <Providers>
          <ClientLayout>{children}</ClientLayout>
        </Providers>
      </body>
    </html>
  )
}
