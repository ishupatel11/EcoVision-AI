'use client'

import React, { useState } from 'react'
import { usePathname } from 'next/navigation'
import dynamic from 'next/dynamic'
import { motion, AnimatePresence } from 'framer-motion'
import Navbar from './Navbar'
import Footer from './Footer'

// Dynamic imports for heavy overlay components to optimize initial page loading speed
const CommandPalette = dynamic(() => import('./CommandPalette'), { ssr: false })
const AIAssistantChat = dynamic(() => import('./AIAssistantChat'), { ssr: false })

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || ''
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)

  const isPortalRoute = 
    pathname.startsWith('/admin') || 
    pathname.startsWith('/company') || 
    pathname.startsWith('/app')

  return (
    <>
      <Navbar onOpenCommandPalette={() => setCommandPaletteOpen(true)} />
      {commandPaletteOpen && (
        <CommandPalette isOpen={commandPaletteOpen} onClose={() => setCommandPaletteOpen(false)} />
      )}
      
      <AnimatePresence mode="wait">
        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 min-h-screen flex flex-col"
        >
          {children}
        </motion.main>
      </AnimatePresence>

      <AIAssistantChat />
      {!isPortalRoute && <Footer />}
    </>
  )
}
