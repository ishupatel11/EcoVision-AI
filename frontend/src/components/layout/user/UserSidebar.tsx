'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { 
  BarChart3, 
  Camera, 
  History, 
  MapPin, 
  Truck, 
  Award, 
  FileText, 
  User as UserIcon, 
  Settings, 
  Leaf, 
  LogOut, 
  ChevronRight,
  Sparkles
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'

export const userNavItems = [
  { name: 'Dashboard', href: '/app/dashboard', icon: BarChart3 },
  { name: 'AI Scan', href: '/app/detect', icon: Camera, liveBadge: true },
  { name: 'History', href: '/app/history', icon: History },
  { name: 'Nearby Companies', href: '/app/map', icon: MapPin },
  { name: 'My Requests', href: '/app/requests', icon: Truck },
  { name: 'Rewards', href: '/app/rewards', icon: Award },
  { name: 'Reports', href: '/app/reports', icon: FileText },
  { name: 'Profile', href: '/app/profile', icon: UserIcon },
  { name: 'Settings', href: '/app/settings', icon: Settings },
]

export default function UserSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuthStore()

  const handleLogout = () => {
    logout()
    router.push('/login')
  }

  return (
    <aside className="w-64 bg-slate-950/90 border-r border-white/10 flex flex-col justify-between h-screen sticky top-0 font-poppins shrink-0 shadow-2xl z-30">
      
      <div className="p-5 space-y-6">
        {/* Brand Logo */}
        <Link href="/app/dashboard" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center shadow-lg group-hover:scale-105 transition-all">
            <Leaf className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold text-white tracking-tight">EcoVision</span>
              <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/30">
                USER
              </span>
            </div>
            <p className="text-[10px] text-slate-400">User Intelligence Portal</p>
          </div>
        </Link>

        {/* Navigation Menu */}
        <nav className="space-y-1">
          <div className="text-[10px] font-mono font-semibold text-slate-500 uppercase px-3 mb-2">
            Main Menu
          </div>
          {userNavItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== '/app/dashboard' && pathname?.startsWith(item.href))
            const Icon = item.icon

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all group ${
                  isActive
                    ? 'bg-gradient-to-r from-emerald-500/20 to-cyan-500/10 text-white border border-emerald-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 transition-colors ${isActive ? 'text-emerald-400' : 'text-slate-400 group-hover:text-white'}`} />
                  <span>{item.name}</span>
                </div>

                {item.liveBadge && (
                  <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                )}
              </Link>
            )
          })}
        </nav>
      </div>

      {/* User Profile & Logout Bottom Ribbon */}
      <div className="p-4 border-t border-white/10 bg-slate-900/50 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-500 text-slate-950 font-bold flex items-center justify-center text-xs shadow-md">
            {user?.full_name?.[0] || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-bold text-white truncate">{user?.full_name || 'Eco User'}</h4>
            <p className="text-[10px] text-emerald-400 font-mono font-semibold">{user?.green_points || 0} Green Points</p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-red-500/10 text-slate-400 hover:text-red-400 border border-white/10 hover:border-red-500/30 text-xs font-semibold flex items-center justify-center gap-2 transition-all"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

    </aside>
  )
}
