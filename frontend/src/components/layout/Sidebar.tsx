'use client'
import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Camera, BarChart2, History, MapPin,
  Trophy, Settings, LogOut, ChevronLeft, ChevronRight,
  Leaf, Users, Shield,
} from 'lucide-react'
import { clsx } from 'clsx'
import { useAuthStore } from '@/store/authStore'
import toast from 'react-hot-toast'

const NAV_ITEMS = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/detect', icon: Camera, label: 'Detect Waste' },
  { href: '/analytics', icon: BarChart2, label: 'Analytics' },
  { href: '/history', icon: History, label: 'History' },
  { href: '/map', icon: MapPin, label: 'Map' },
  { href: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
]

const ADMIN_ITEMS = [
  { href: '/admin', icon: Shield, label: 'Admin Panel' },
]

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuthStore()

  const handleLogout = () => {
    logout()
    toast.success('Logged out successfully')
    router.push('/')
  }

  return (
    <motion.aside
      animate={{ width: collapsed ? 72 : 240 }}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
      className="relative flex flex-col h-screen bg-slate-900/80 backdrop-blur-lg border-r border-white/10 flex-shrink-0"
    >
      {/* Logo */}
      <div className="flex items-center gap-3 p-4 border-b border-white/10 min-h-[64px]">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-eco-green-500 to-teal-600 flex items-center justify-center flex-shrink-0 shadow-lg shadow-eco-green-500/30">
          <Leaf className="w-5 h-5 text-white" />
        </div>
        <AnimatePresence>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="overflow-hidden"
            >
              <span className="font-display font-bold text-white text-sm leading-tight block">EcoVision</span>
              <span className="text-eco-green-400 text-xs font-medium">AI Platform</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
          const active = pathname.startsWith(href)
          return (
            <Link key={href} href={href}>
              <div className={clsx(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group',
                active
                  ? 'bg-eco-green-500/15 text-eco-green-400 border border-eco-green-500/20'
                  : 'text-slate-400 hover:text-white hover:bg-white/8'
              )}>
                <Icon className={clsx('w-5 h-5 flex-shrink-0', active && 'drop-shadow-[0_0_6px_rgba(34,197,94,0.6)]')} />
                <AnimatePresence>
                  {!collapsed && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-sm font-medium whitespace-nowrap"
                    >
                      {label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </Link>
          )
        })}

        {user?.role === 'admin' && (
          <>
            <div className={clsx('border-t border-white/10 my-2', collapsed && 'mx-1')} />
            {ADMIN_ITEMS.map(({ href, icon: Icon, label }) => (
              <Link key={href} href={href}>
                <div className={clsx(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200',
                  pathname.startsWith(href)
                    ? 'bg-purple-500/15 text-purple-400 border border-purple-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-white/8'
                )}>
                  <Icon className="w-5 h-5 flex-shrink-0" />
                  <AnimatePresence>
                    {!collapsed && (
                      <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-sm font-medium whitespace-nowrap">
                        {label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
              </Link>
            ))}
          </>
        )}
      </nav>

      {/* User Section */}
      <div className="p-3 border-t border-white/10 space-y-1">
        {user && (
          <div className={clsx('flex items-center gap-3 px-3 py-2', collapsed && 'justify-center')}>
            <div className="w-8 h-8 rounded-full bg-eco-green-500/20 border border-eco-green-500/30 flex items-center justify-center flex-shrink-0 text-eco-green-400 font-semibold text-sm">
              {user.full_name[0]?.toUpperCase()}
            </div>
            <AnimatePresence>
              {!collapsed && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="overflow-hidden">
                  <p className="text-sm font-medium text-white truncate leading-tight">{user.full_name}</p>
                  <p className="text-xs text-eco-green-400">{user.green_points} pts</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all duration-200"
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          <AnimatePresence>
            {!collapsed && (
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-sm font-medium">
                Logout
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>

      {/* Collapse Toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-20 w-6 h-6 rounded-full bg-slate-800 border border-white/20 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
      >
        {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
      </button>
    </motion.aside>
  )
}
