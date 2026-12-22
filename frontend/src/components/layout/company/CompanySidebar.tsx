'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { 
  Building2, 
  Inbox,
  ShoppingCart,
  MessageSquare, 
  Truck, 
  LogOut,
  LayoutDashboard,
  Layers
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'

export const companyNavItems = [
  { name: 'Dashboard',        href: '/company/dashboard',    icon: LayoutDashboard },
  { name: 'Waste Requests',   href: '/company/requests',     icon: Inbox },
  { name: 'Area Clusters',    href: '/company/clusters',     icon: Layers },
  { name: 'Marketplace',      href: '/company/marketplace',  icon: ShoppingCart },
  { name: 'Messages',         href: '/company/messages',     icon: MessageSquare },
  { name: 'Pickup Management',href: '/company/pickups',      icon: Truck },
]

export default function CompanySidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuthStore()

  const handleLogout = () => {
    logout()
    router.push('/login')
  }

  return (
    <aside className="w-64 bg-slate-950/95 border-r border-cyan-500/20 flex flex-col justify-between h-screen sticky top-0 font-poppins shrink-0 shadow-2xl z-30">
      
      <div className="p-5 space-y-6">
        {/* Brand Logo */}
        <Link href="/company/dashboard" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-teal-500 flex items-center justify-center shadow-lg group-hover:scale-105 transition-all">
            <Building2 className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold text-white tracking-tight">EcoVision</span>
              <span className="text-[10px] font-mono font-bold text-cyan-400 bg-cyan-500/10 px-1.5 py-0.2 rounded border border-cyan-500/30">
                COMPANY
              </span>
            </div>
            <p className="text-[10px] text-slate-400">Enterprise Buyer Portal</p>
          </div>
        </Link>

        {/* Navigation Menu */}
        <nav className="space-y-1">
          <div className="text-[10px] font-mono font-semibold text-slate-500 uppercase px-3 mb-2">
            Company Portal
          </div>
          {companyNavItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== '/company/dashboard' && pathname?.startsWith(item.href))
            const Icon = item.icon

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all group ${
                  isActive
                    ? 'bg-gradient-to-r from-cyan-500/20 to-teal-500/10 text-white border border-cyan-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 transition-colors ${isActive ? 'text-cyan-400' : 'text-slate-400 group-hover:text-white'}`} />
                  <span>{item.name}</span>
                </div>
              </Link>
            )
          })}
        </nav>
      </div>

      {/* Profile & Logout Ribbon */}
      <div className="p-4 border-t border-cyan-500/20 bg-slate-900/60 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-emerald-500 text-slate-950 font-bold flex items-center justify-center text-xs shadow-md">
            {user?.company_name?.[0] || 'C'}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-bold text-white truncate">{user?.company_name || 'Recycling Partner'}</h4>
            <p className="text-[10px] text-cyan-400 font-mono font-semibold">VERIFIED PARTNER</p>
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
