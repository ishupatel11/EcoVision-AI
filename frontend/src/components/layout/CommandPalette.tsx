'use client'

import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import { 
  Search, 
  Camera, 
  MapPin, 
  BarChart3, 
  User, 
  ShieldCheck, 
  Leaf, 
  Sun, 
  Moon, 
  ArrowRight, 
  X,
  Sparkles,
  Calculator,
  Download
} from 'lucide-react'

interface CommandPaletteProps {
  isOpen: boolean
  onClose: () => void
}

export default function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const [query, setQuery] = useState('')

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        if (isOpen) onClose()
        else {
          // Trigger open via custom event or callback
          const btn = document.querySelector('[title*="Command Palette"]') as HTMLButtonElement
          if (btn) btn.click()
        }
      }
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [isOpen])

  if (!isOpen || !mounted) return null

  const commands = [
    { title: 'Launch AI Waste Scanner', category: 'Live Detection', icon: Camera, action: () => { router.push('/detect'); onClose() } },
    { title: 'View Circular Economy Map & Bins', category: 'Map', icon: MapPin, action: () => { router.push('/map'); onClose() } },
    { title: 'Analytics & Waste Trends Dashboard', category: 'Analytics', icon: BarChart3, action: () => { router.push('/dashboard'); onClose() } },
    { title: 'User Profile & Eco Badges', category: 'Account', icon: User, action: () => { router.push('/profile'); onClose() } },
    { title: 'Admin Panel & Model Training', category: 'Admin', icon: ShieldCheck, action: () => { router.push('/admin'); onClose() } },
    { title: 'Calculate CO₂ Impact Savings', category: 'Tools', icon: Calculator, action: () => { router.push('/dashboard'); onClose() } },
    { title: 'Toggle Light / Dark Mode', category: 'System', icon: theme === 'dark' ? Sun : Moon, action: () => { setTheme(theme === 'dark' ? 'light' : 'dark'); onClose() } },
  ]

  const filteredCommands = commands.filter((cmd) =>
    cmd.title.toLowerCase().includes(query.toLowerCase()) ||
    cmd.category.toLowerCase().includes(query.toLowerCase())
  )

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-start justify-center pt-20 px-4 bg-slate-950/80 backdrop-blur-md animate-fade-in" onClick={onClose}>
      <div className="relative w-full max-w-xl rounded-3xl glass-panel p-4 shadow-2xl border border-white/20 overflow-hidden max-h-[calc(100vh-6rem)] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        
        {/* Input Bar */}
        <div className="flex items-center gap-3 px-3 py-2 border-b border-white/10">
          <Search className="w-5 h-5 text-emerald-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or search page (e.g. Scan, Map, Admin, Dark Mode)..."
            className="w-full bg-transparent text-white placeholder-slate-400 focus:outline-none text-sm font-poppins"
            autoFocus
          />
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Command List */}
        <div className="max-h-80 overflow-y-auto mt-2 space-y-1 pr-1">
          {filteredCommands.length > 0 ? (
            filteredCommands.map((cmd, idx) => {
              const Icon = cmd.icon
              return (
                <button
                  key={idx}
                  onClick={cmd.action}
                  className="w-full flex items-center justify-between p-3 rounded-2xl hover:bg-emerald-500/15 hover:border-emerald-500/30 border border-transparent transition-all group text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-white/5 group-hover:bg-emerald-500/20 text-slate-300 group-hover:text-emerald-400 transition-colors">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-white group-hover:text-emerald-300">
                        {cmd.title}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {cmd.category}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 group-hover:translate-x-1 transition-all" />
                </button>
              )
            })
          ) : (
            <div className="p-6 text-center text-slate-400 text-xs">
              No matching commands found for &quot;{query}&quot;
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400 px-2">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            EcoVision AI Quick Launcher
          </span>
          <span className="font-mono text-[10px] bg-white/5 px-2 py-0.5 rounded-full">
            ESC to close
          </span>
        </div>

      </div>
    </div>,
    document.body
  )
}
