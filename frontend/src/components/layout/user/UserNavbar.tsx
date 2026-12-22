'use client'

import React from 'react'
import { Bell, Sparkles, User as UserIcon, ShieldCheck } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'

export default function UserNavbar() {
  const { user } = useAuthStore()

  return (
    <header className="h-16 border-b border-white/10 bg-slate-950/80 backdrop-blur-md sticky top-0 z-20 px-6 flex items-center justify-between font-poppins">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping inline-block" />
        <span className="text-xs font-semibold text-slate-300">User Portal Live Engine</span>
      </div>

      <div className="flex items-center gap-4">
        {/* Green Points Pill */}
        <div className="px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-bold flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{user?.green_points || 0} PTS</span>
        </div>

        {/* Notifications */}
        <button className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors relative">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400" />
        </button>
      </div>
    </header>
  )
}
