'use client'

import React from 'react'
import { Bell, Building2, ShieldCheck } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'

export default function CompanyNavbar() {
  const { user } = useAuthStore()

  return (
    <header className="h-16 border-b border-cyan-500/20 bg-slate-950/90 backdrop-blur-md sticky top-0 z-20 px-6 flex items-center justify-between font-poppins">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping inline-block" />
        <span className="text-xs font-semibold text-slate-300">Company Portal Live Telemetry</span>
      </div>

      <div className="flex items-center gap-4">
        <div className="px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-mono font-bold flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>VERIFIED BUYER</span>
        </div>

        <button className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors relative">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-cyan-400" />
        </button>
      </div>
    </header>
  )
}
