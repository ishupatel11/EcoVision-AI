'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Building2,
  FileCheck,
  Clock,
  CheckCircle2,
  XCircle,
  ShoppingBag,
  Search,
  Bell,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Leaf,
  BarChart3,
  ShieldCheck,
  MessageSquare,
  Truck,
  AlertCircle,
  CheckCheck,
  Package,
  Inbox,
  RefreshCw,
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { NotificationItem } from '@/types'
import toast from 'react-hot-toast'

// ─── Nav Items ───────────────────────────────────────────────────────────────
export const adminTopNavItems = [
  { name: 'Dashboard',         href: '/admin/dashboard',                                    icon: BarChart3    },
  { name: 'Verification',      href: '/admin/verification',                                 icon: Building2   },
  { name: 'Documents',         href: '/admin/documents',                                    icon: FileCheck   },
  { name: 'Pending',           href: '/admin/verification?status=pending_verification',     icon: Clock       },
  { name: 'Approved',          href: '/admin/approved',                                     icon: CheckCircle2},
  { name: 'Rejected',          href: '/admin/rejected',                                     icon: XCircle     },
  { name: 'Marketplace',       href: '/admin/marketplace',                                  icon: ShoppingBag },
  { name: 'Companies',         href: '/admin/companies',                                    icon: Building2   },
]

// ─── Notification helpers ─────────────────────────────────────────────────────
function getNotifIcon(type: string) {
  switch (type) {
    case 'verification': return <Building2    className="w-4 h-4 text-emerald-400" />
    case 'marketplace':  return <ShoppingBag  className="w-4 h-4 text-cyan-400"    />
    case 'pickup':       return <Truck        className="w-4 h-4 text-amber-400"   />
    case 'chat':         return <MessageSquare className="w-4 h-4 text-violet-400"  />
    case 'system':       return <ShieldCheck  className="w-4 h-4 text-rose-400"    />
    case 'order':        return <Package      className="w-4 h-4 text-sky-400"     />
    default:             return <AlertCircle  className="w-4 h-4 text-slate-400"   />
  }
}

function getNotifBg(type: string) {
  switch (type) {
    case 'verification': return 'bg-emerald-500/10 border-emerald-500/20'
    case 'marketplace':  return 'bg-cyan-500/10 border-cyan-500/20'
    case 'pickup':       return 'bg-amber-500/10 border-amber-500/20'
    case 'chat':         return 'bg-violet-500/10 border-violet-500/20'
    case 'system':       return 'bg-rose-500/10 border-rose-500/20'
    case 'order':        return 'bg-sky-500/10 border-sky-500/20'
    default:             return 'bg-slate-500/10 border-slate-500/20'
  }
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr)
  if (isNaN(date.getTime())) return ''
  const now  = new Date()
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000)
  if (diff < 60)          return 'just now'
  if (diff < 3600)        return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400)       return `${Math.floor(diff / 3600)}h ago`
  if (diff < 172800)      return 'Yesterday'
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

function groupByDay(items: (NotificationItem & { _localRead?: boolean })[]): Record<string, typeof items> {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today.getTime() - 86400000)

  const groups: Record<string, typeof items> = { Today: [], Yesterday: [], Older: [] }

  items.forEach(n => {
    const d = new Date(n.created_at)
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate())
    if (day >= today)         groups['Today'].push(n)
    else if (day >= yesterday) groups['Yesterday'].push(n)
    else                       groups['Older'].push(n)
  })

  return groups
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function AdminTopNavbar() {
  const pathname  = usePathname()
  const router    = useRouter()
  const { user, logout } = useAuthStore()
  const queryClient = useQueryClient()

  const [mobileMenuOpen,    setMobileMenuOpen]    = useState(false)
  const [adminDropdownOpen, setAdminDropdownOpen] = useState(false)
  const [notifOpen,         setNotifOpen]         = useState(false)
  const [searchQuery,       setSearchQuery]       = useState('')
  const [localReadIds,      setLocalReadIds]      = useState<Set<string>>(new Set())

  const dropdownRef = useRef<HTMLDivElement>(null)
  const notifRef    = useRef<HTMLDivElement>(null)

  // ── Fetch notifications (same endpoint as user Navbar) ──
  const { data: rawNotifications = [], refetch } = useQuery<NotificationItem[]>({
    queryKey: ['admin-notifications'],
    queryFn:  async () => {
      const res = await api.get('/user/notifications')
      return res.data ?? []
    },
    refetchInterval: 30000,
    staleTime: 15000,
  })

  // Merge local-read state
  const notifications = rawNotifications.map(n => ({
    ...n,
    is_read: n.is_read || localReadIds.has(n.id),
  }))

  const unreadCount = notifications.filter(n => !n.is_read).length
  const grouped     = groupByDay(notifications)

  // ── Outside-click close ──
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node))
        setAdminDropdownOpen(false)
      if (notifRef.current && !notifRef.current.contains(e.target as Node))
        setNotifOpen(false)
    }
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAdminDropdownOpen(false)
        setMobileMenuOpen(false)
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    document.addEventListener('keydown',   keyHandler)
    return () => {
      document.removeEventListener('mousedown', handler)
      document.removeEventListener('keydown',   keyHandler)
    }
  }, [])

  const handleLogout = () => {
    logout()
    router.push('/login')
    toast.success('Admin signed out safely.')
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!searchQuery.trim()) return
    router.push(`/admin/verification?search=${encodeURIComponent(searchQuery.trim())}`)
  }

  const markRead = useCallback((id: string) => {
    setLocalReadIds(prev => new Set(prev).add(id))
  }, [])

  const markAllRead = useCallback(() => {
    setLocalReadIds(new Set(notifications.map(n => n.id)))
    toast.success('All notifications marked as read.')
  }, [notifications])

  const handleRefresh = useCallback(() => {
    refetch()
    toast.success('Notifications refreshed.')
  }, [refetch])

  return (
    <header className="sticky top-0 z-50 pt-3 px-3 sm:px-5 lg:px-7 w-full">
      {/* ── MAIN NAVBAR PILL ── */}
      <div className="max-w-[1600px] mx-auto h-[68px] px-4 sm:px-6 lg:px-8
        bg-[#07101f]/80 backdrop-blur-[32px] backdrop-saturate-[200%]
        border border-white/[0.10] border-t-white/[0.20]
        rounded-[26px]
        shadow-[0_16px_48px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.15)]
        flex items-center justify-between gap-4 relative transition-all duration-300">

        {/* Glass shine overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-white/[0.06] via-white/[0.01] to-transparent pointer-events-none rounded-[26px]" />

        {/* ── LOGO ── */}
        <div className="flex items-center shrink-0">
          <Link href="/admin/dashboard" className="flex items-center gap-2.5 group">
            <div className="relative w-9 h-9 rounded-xl
              bg-[#22C55E]/10 border border-[#22C55E]/30
              flex items-center justify-center
              shadow-[0_0_18px_rgba(34,197,94,0.18)]
              group-hover:scale-105 group-hover:shadow-[0_0_28px_rgba(34,197,94,0.38)]
              transition-all duration-300 shrink-0">
              <Leaf className="w-4.5 h-4.5 text-[#22C55E] group-hover:rotate-12 transition-transform duration-300" />
            </div>
            <div className="flex flex-col justify-center">
              <span className="font-poppins font-extrabold text-[15px] text-[#F8FAFC] tracking-tight leading-none
                flex items-center gap-1.5 whitespace-nowrap">
                EcoVision <span className="text-[#22C55E]">AI</span>
                <span className="text-[8px] font-mono font-extrabold text-amber-400
                  bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30 uppercase ml-0.5">
                  ADMIN
                </span>
              </span>
              <span className="text-[8px] font-mono font-semibold tracking-[0.14em]
                text-[#64748B] uppercase mt-0.5 whitespace-nowrap">
                SUPER ADMIN PANEL
              </span>
            </div>
          </Link>
        </div>

        {/* ── DESKTOP NAV ── */}
        <nav className="hidden xl:flex items-center gap-1 bg-white/[0.025] border border-white/[0.07]
          p-1 rounded-[18px] overflow-x-auto scrollbar-none flex-1 mx-4 max-w-4xl">
          {adminTopNavItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== '/admin/dashboard' && !item.href.includes('?') && pathname?.startsWith(item.href)) ||
              (item.href.includes('?') && pathname === item.href.split('?')[0])
            const Icon = item.icon
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`relative px-3 py-[7px] rounded-[13px] text-[11px] font-semibold
                  transition-all duration-200 whitespace-nowrap flex items-center gap-1.5 shrink-0
                  group
                  ${isActive
                    ? 'bg-[#22C55E] text-[#030712] font-bold shadow-[0_0_18px_rgba(34,197,94,0.45),0_2px_8px_rgba(34,197,94,0.25)]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] active:scale-95'
                  }`}
              >
                <Icon className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110
                  ${isActive ? 'text-[#030712]' : 'text-[#94A3B8] group-hover:text-[#F8FAFC]'}`} />
                <span>{item.name}</span>
                {/* Active glow underline */}
                {isActive && (
                  <span className="absolute -bottom-0.5 left-2 right-2 h-[2px]
                    bg-[#16a34a] rounded-full opacity-60 blur-[1px]" />
                )}
              </Link>
            )
          })}
        </nav>

        {/* ── RIGHT ACTIONS ── */}
        <div className="flex items-center gap-2 shrink-0">

          {/* Search */}
          <form onSubmit={handleSearchSubmit}
            className="hidden lg:flex items-center relative w-64">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search companies, docs..."
              className="w-full bg-white/[0.04] border border-white/[0.08]
                focus:border-[#22C55E]/60 focus:bg-white/[0.07]
                rounded-[13px] pl-9 pr-3 py-[7px]
                text-[11px] text-white placeholder-[#475569]
                focus:outline-none focus:ring-1 focus:ring-[#22C55E]/20
                transition-all duration-300"
            />
          </form>

          {/* ── NOTIFICATION BELL ── */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => { setNotifOpen(p => !p); setAdminDropdownOpen(false) }}
              className={`relative w-9 h-9 rounded-[13px] flex items-center justify-center
                border transition-all duration-200
                ${notifOpen
                  ? 'bg-[#22C55E]/10 border-[#22C55E]/30 text-[#22C55E]'
                  : 'bg-white/[0.04] border-white/[0.08] text-[#94A3B8] hover:text-white hover:bg-white/[0.08]'
                }`}
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1
                  rounded-full bg-[#22C55E] text-[#030712] text-[9px] font-extrabold
                  flex items-center justify-center shadow-[0_0_8px_rgba(34,197,94,0.6)]
                  animate-pulse">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* ── NOTIFICATION DROPDOWN ── */}
            {notifOpen && (
              <div className="absolute right-0 top-full mt-3 w-[380px]
                rounded-[22px] overflow-hidden z-50
                bg-[#080f1e]/95 backdrop-blur-[28px]
                border border-white/[0.10] border-t-white/[0.18]
                shadow-[0_24px_64px_rgba(0,0,0,0.7),0_0_0_1px_rgba(255,255,255,0.04)]
                animate-in fade-in slide-in-from-top-2 duration-200">

                {/* Header */}
                <div className="px-5 pt-4 pb-3 border-b border-white/[0.08] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/20
                      flex items-center justify-center">
                      <Bell className="w-3.5 h-3.5 text-[#22C55E]" />
                    </div>
                    <div>
                      <span className="text-sm font-bold text-white block leading-tight">Notifications</span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg
                          text-[10px] font-semibold text-[#22C55E]
                          hover:bg-[#22C55E]/10 transition-colors duration-150"
                        title="Mark all as read"
                      >
                        <CheckCheck className="w-3 h-3" />
                        Mark all read
                      </button>
                    )}
                    <button
                      onClick={handleRefresh}
                      className="w-7 h-7 rounded-lg flex items-center justify-center
                        text-slate-500 hover:text-white hover:bg-white/[0.06]
                        transition-all duration-150"
                      title="Refresh notifications"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Body */}
                <div className="max-h-[420px] overflow-y-auto overscroll-contain
                  scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/10">

                  {notifications.length === 0 ? (
                    /* Empty state */
                    <div className="py-14 flex flex-col items-center gap-3 text-center px-6">
                      <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/[0.08]
                        flex items-center justify-center">
                        <Inbox className="w-6 h-6 text-slate-600" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-400">No notifications yet</p>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          New alerts will appear here automatically.
                        </p>
                      </div>
                    </div>
                  ) : (
                    Object.entries(grouped).map(([group, items]) =>
                      items.length === 0 ? null : (
                        <div key={group}>
                          {/* Day group label */}
                          <div className="px-5 py-2 sticky top-0 bg-[#080f1e]/95 backdrop-blur-sm z-10">
                            <span className="text-[9px] font-bold text-slate-600
                              uppercase tracking-[0.15em]">{group}</span>
                          </div>
                          <div className="px-3 pb-1 space-y-1">
                            {items.map(notif => (
                              <button
                                key={notif.id}
                                onClick={() => {
                                  markRead(notif.id)
                                  if ((notif as any).link) router.push((notif as any).link)
                                }}
                                className={`w-full text-left flex items-start gap-3 px-3 py-3
                                  rounded-[14px] border transition-all duration-200
                                  hover:scale-[1.01] hover:shadow-lg active:scale-[0.99]
                                  ${notif.is_read
                                    ? 'bg-transparent border-transparent hover:bg-white/[0.03] hover:border-white/[0.05]'
                                    : `${getNotifBg(notif.type)} hover:brightness-110`
                                  }`}
                              >
                                {/* Icon */}
                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center
                                  shrink-0 mt-0.5 border
                                  ${notif.is_read
                                    ? 'bg-white/[0.04] border-white/[0.08]'
                                    : getNotifBg(notif.type)
                                  }`}>
                                  {getNotifIcon(notif.type)}
                                </div>

                                {/* Content */}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-start justify-between gap-2">
                                    <p className={`text-[12px] font-semibold leading-snug
                                      ${notif.is_read ? 'text-slate-400' : 'text-white'}`}>
                                      {notif.title}
                                    </p>
                                    <span className="text-[9px] text-slate-600 font-mono whitespace-nowrap mt-0.5 shrink-0">
                                      {formatTime(notif.created_at)}
                                    </span>
                                  </div>
                                  <p className={`text-[11px] mt-0.5 leading-relaxed line-clamp-2
                                    ${notif.is_read ? 'text-slate-600' : 'text-slate-400'}`}>
                                    {notif.message}
                                  </p>
                                </div>

                                {/* Unread dot */}
                                {!notif.is_read && (
                                  <div className="w-2 h-2 rounded-full bg-[#22C55E] shrink-0 mt-1.5
                                    shadow-[0_0_6px_rgba(34,197,94,0.8)]" />
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    )
                  )}
                </div>

                {/* Footer */}
                {notifications.length > 0 && (
                  <div className="px-5 py-3 border-t border-white/[0.06]
                    flex items-center justify-between">
                    <span className="text-[10px] text-slate-600 font-mono">
                      {notifications.length} total
                    </span>
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="text-[10px] font-semibold text-[#22C55E] hover:text-[#4ade80]
                        transition-colors duration-150"
                    >
                      Close panel
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── PROFILE DROPDOWN ── */}
          <div className="relative z-10" ref={dropdownRef}>
            <button
              onClick={() => { setAdminDropdownOpen(p => !p); setNotifOpen(false) }}
              className={`flex items-center gap-2 p-1.5 rounded-[15px]
                border transition-all duration-200 group cursor-pointer
                ${adminDropdownOpen
                  ? 'bg-white/[0.07] border-[#22C55E]/30'
                  : 'bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.07] hover:border-white/[0.14]'
                }`}
            >
              {/* Avatar */}
              <div className="w-7 h-7 rounded-[10px] bg-gradient-to-br from-[#22C55E] to-[#16a34a]
                text-[#030712] font-extrabold flex items-center justify-center text-[11px]
                shadow-[0_2px_8px_rgba(34,197,94,0.4)] shrink-0">
                {user?.full_name?.[0]?.toUpperCase() || 'A'}
              </div>
              <div className="hidden md:block text-left pr-0.5">
                <span className="text-[11px] font-bold text-[#F8FAFC] block leading-tight truncate max-w-[100px]">
                  {user?.full_name || 'Admin'}
                </span>
                <span className="text-[8px] font-mono text-[#64748B] block">SUPER ADMIN</span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 text-[#64748B] group-hover:text-white
                transition-all duration-200 ${adminDropdownOpen ? 'rotate-180 text-[#22C55E]' : ''}`} />
            </button>

            {/* Profile Dropdown */}
            {adminDropdownOpen && (
              <div className="absolute right-0 top-full mt-3 w-[240px]
                rounded-[20px] overflow-hidden z-50
                bg-[#080f1e]/97 backdrop-blur-[28px]
                border border-white/[0.10] border-t-white/[0.18]
                shadow-[0_24px_64px_rgba(0,0,0,0.7)]
                animate-in fade-in slide-in-from-top-2 duration-200">

                {/* User header */}
                <div className="px-4 py-4 border-b border-white/[0.07]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-[12px] bg-gradient-to-br from-[#22C55E] to-[#16a34a]
                      text-[#030712] font-extrabold flex items-center justify-center text-sm
                      shadow-[0_0_20px_rgba(34,197,94,0.3)]">
                      {user?.full_name?.[0]?.toUpperCase() || 'A'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {user?.full_name || 'Super Admin'}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {user?.email || 'admin@ecovision.ai'}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 mt-3
                    text-[9px] font-mono font-bold text-[#22C55E]
                    bg-[#22C55E]/10 px-2 py-1 rounded-lg border border-[#22C55E]/20">
                    <ShieldCheck className="w-3 h-3" />
                    SUPER ADMIN
                  </span>
                </div>

                {/* Links */}
                <div className="p-2 space-y-0.5">
                  <Link
                    href="/admin/verification"
                    onClick={() => setAdminDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-[12px]
                      text-[12px] text-slate-300 hover:text-white hover:bg-white/[0.06]
                      transition-all duration-150 group"
                  >
                    <div className="w-7 h-7 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/20
                      flex items-center justify-center group-hover:bg-[#22C55E]/15 transition-colors">
                      <Building2 className="w-3.5 h-3.5 text-[#22C55E]" />
                    </div>
                    <span>Verification Engine</span>
                  </Link>
                </div>

                {/* Logout */}
                <div className="p-2 pt-1 border-t border-white/[0.06]">
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[12px]
                      text-[12px] text-red-400 hover:text-red-300 hover:bg-red-500/10
                      transition-all duration-150 font-semibold group"
                  >
                    <div className="w-7 h-7 rounded-lg bg-red-500/10 border border-red-500/20
                      flex items-center justify-center group-hover:bg-red-500/15 transition-colors">
                      <LogOut className="w-3.5 h-3.5" />
                    </div>
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile toggle */}
          <button
            onClick={() => setMobileMenuOpen(p => !p)}
            className="xl:hidden w-9 h-9 rounded-[13px] flex items-center justify-center
              bg-white/[0.04] border border-white/[0.08]
              text-[#94A3B8] hover:text-white hover:bg-white/[0.08]
              transition-all duration-200"
          >
            {mobileMenuOpen ? <X className="w-4.5 h-4.5" /> : <Menu className="w-4.5 h-4.5" />}
          </button>
        </div>
      </div>

      {/* ── MOBILE MENU ── */}
      {mobileMenuOpen && (
        <div className="xl:hidden mt-2 max-w-[1600px] mx-auto
          bg-[#080f1e]/95 backdrop-blur-[28px]
          border border-white/[0.10] rounded-[22px]
          p-3 space-y-1 shadow-[0_20px_60px_rgba(0,0,0,0.6)]
          animate-in fade-in slide-in-from-top-1 duration-200">

          {/* Mobile search */}
          <form onSubmit={handleSearchSubmit} className="relative mb-2">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search admin..."
              className="w-full bg-white/[0.05] border border-white/[0.08]
                rounded-[13px] pl-9 pr-3 py-2.5
                text-[12px] text-white placeholder-[#475569]
                focus:outline-none focus:border-[#22C55E]/50 transition-colors"
            />
          </form>

          {adminTopNavItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== '/admin/dashboard' && !item.href.includes('?') && pathname?.startsWith(item.href))
            const Icon = item.icon
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-[14px]
                  text-[12px] font-semibold transition-all duration-200
                  ${isActive
                    ? 'bg-[#22C55E] text-[#030712] shadow-[0_0_16px_rgba(34,197,94,0.35)]'
                    : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.06]'
                  }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.name}</span>
              </Link>
            )
          })}
        </div>
      )}
    </header>
  )
}
