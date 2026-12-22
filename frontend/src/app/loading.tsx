'use client'

import React from 'react'
import { Sparkles, Leaf } from 'lucide-react'

export default function RootLoading() {
  return (
    <div className="min-h-screen bg-[#0B1220] flex flex-col items-center justify-center p-6 space-y-6 animate-fade-in font-poppins">
      <div className="relative">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-500 to-cyan-400 p-0.5 shadow-[0_0_40px_rgba(34,197,94,0.4)] animate-pulse">
          <div className="w-full h-full rounded-[14px] bg-[#0B1220] flex items-center justify-center">
            <Leaf className="w-8 h-8 text-emerald-400 animate-spin" style={{ animationDuration: '3s' }} />
          </div>
        </div>
        <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
        </div>
      </div>

      <div className="space-y-2 text-center max-w-xs">
        <div className="h-4 w-36 bg-white/10 rounded-lg mx-auto skeleton-shimmer" />
        <div className="h-3 w-48 bg-white/5 rounded-lg mx-auto skeleton-shimmer" />
      </div>
    </div>
  )
}
