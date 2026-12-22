'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { 
  Sparkles, 
  Camera, 
  MapPin, 
  BarChart3, 
  User as UserIcon, 
  ShieldCheck, 
  Search, 
  Bell, 
  Leaf, 
  Menu, 
  X,
  ChevronDown,
  LogOut,
  LogIn,
  History,
  Settings,
  Zap,
  Award,
  Info,
  Layers,
  HelpCircle,
  Mail,
  UserPlus,
  Building2,
  LayoutDashboard,
  Inbox,
  Package,
  ShoppingCart,
  MessageSquare,
  Truck,
  FileText,
  Star,
  UserCheck,
  FileCheck,
  Clock,
  CheckCircle2,
  XCircle,
  ShoppingBag
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import api from '@/lib/api'
import { NotificationItem } from '@/types'
import dynamic from 'next/dynamic'

const RoleSelectModal = dynamic(
  () => import('@/components/layout/RoleSelectModal'),
  { ssr: false }
)

interface NavbarProps {
  onOpenCommandPalette?: () => void
}

export default function Navbar({ onOpenCommandPalette }: NavbarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isAuthenticated, logout } = useAuthStore()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [userDropdownOpen, setUserDropdownOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [roleModalOpen, setRoleModalOpen] = useState(false)
  const notifRef = useRef<HTMLDivElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserDropdownOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotificationsOpen(false)
        setUserDropdownOpen(false)
        setMobileMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  // Fetch notifications for authenticated users
  const { data: notifications } = useQuery<NotificationItem[]>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await api.get('/user/notifications')
      return res.data
    },
    enabled: !!isAuthenticated,
  })

  // Navigation Items according to Auth state & Route
  const guestNavItems = [
    { name: 'Home', href: '/' },
    { name: 'About', href: '/#about' },
    { name: 'Features', href: '/#features' },
    { name: 'How It Works', href: '/#how-it-works' },
    { name: 'Marketplace', href: '/#marketplace' },
    { name: 'Contact', href: '/#contact' },
  ]

  const authenticatedNavItems = [
    { name: 'Home', href: '/', icon: Leaf },
    { name: 'Live Scan', href: '/detect', icon: Camera, liveIndicator: true },
    { name: 'History', href: '/history', icon: History },
    { name: 'Eco Map', href: '/map', icon: MapPin },
    { name: 'Dashboard', href: '/dashboard', icon: BarChart3 },
    { name: 'Analytics', href: '/analytics', icon: Zap },
    { name: 'Rewards', href: '/leaderboard', icon: Award },
    ...(user?.role === 'admin' ? [{ name: 'Admin', href: '/admin/dashboard', icon: ShieldCheck }] : []),
  ]

  const companyNavItems = [
    { name: 'Dashboard', href: '/company/dashboard', icon: LayoutDashboard },
    { name: 'Waste Requests', href: '/company/requests', icon: Inbox },
    { name: 'Area Clusters', href: '/company/clusters', icon: Layers },
    { name: 'Verification', href: '/company/verification', icon: FileCheck },
    { name: 'Marketplace', href: '/company/marketplace', icon: ShoppingCart },
    { name: 'Messages', href: '/company/messages', icon: MessageSquare },
    { name: 'Pickup Management', href: '/company/pickups', icon: Truck },
  ]

  const adminNavItems = [
    { name: 'Dashboard', href: '/admin/dashboard', icon: BarChart3 },
    { name: 'Verification', href: '/admin/verification', icon: Building2 },
    { name: 'Documents', href: '/admin/documents', icon: FileCheck },
    { name: 'Marketplace', href: '/admin/marketplace', icon: ShoppingBag },
    { name: 'Companies', href: '/admin/companies', icon: Building2 },
  ]

  const isCompanyRoute = pathname?.startsWith('/company') || (isAuthenticated && user?.role === 'company' && pathname !== '/')
  const isAdminRoute = pathname?.startsWith('/admin')

  const activeNavItems = isCompanyRoute
    ? companyNavItems
    : isAdminRoute
    ? adminNavItems
    : isAuthenticated
    ? authenticatedNavItems
    : guestNavItems

  const subtitleText = isCompanyRoute
    ? 'RECYCLING COMPANY PORTAL'
    : isAdminRoute
    ? 'ADMIN CONTROL CENTER'
    : isAuthenticated
    ? 'APP WORKSPACE'
    : 'SMART WASTE SAAS'

  const logoHref = isCompanyRoute ? '/company/dashboard' : isAdminRoute ? '/admin/dashboard' : '/'

  return (
    <header className="sticky top-0 z-50 pt-4 px-3 sm:px-6 lg:px-8 w-full">
      <div className="max-w-[1550px] mx-auto h-[78px] px-4 sm:px-6 lg:px-8 bg-[#0b1329]/70 backdrop-blur-[28px] backdrop-saturate-[190%] border border-white/[0.12] border-t-white/[0.22] rounded-[28px] shadow-[0_20px_50px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.18)] flex items-center justify-between relative transition-all duration-300">
        
        {/* Apple Vision Pro / macOS Glossy Reflection Overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-white/[0.07] via-white/[0.015] to-transparent pointer-events-none rounded-[28px]" />
        
        {/* Brand Logo */}
        <div className="flex items-center gap-8 shrink-0">
          <Link href={logoHref} className="flex items-center gap-3 group">
            <div className="relative w-10 h-10 rounded-2xl bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#22C55E] flex items-center justify-center shadow-[0_0_20px_rgba(34,197,94,0.2)] group-hover:scale-105 group-hover:shadow-[0_0_30px_rgba(34,197,94,0.35)] transition-all duration-300 shrink-0">
              <Leaf className="w-5 h-5 text-[#22C55E] group-hover:rotate-12 transition-transform duration-300" />
            </div>
            
            <div className="flex flex-col justify-center">
              <span className="font-poppins font-extrabold text-lg text-[#F8FAFC] tracking-tight leading-none flex items-center gap-1 whitespace-nowrap">
                EcoVision <span className="text-[#22C55E]">AI</span>
              </span>
              <span className="text-[9px] font-mono font-semibold tracking-[0.15em] text-[#94A3B8] uppercase mt-1 whitespace-nowrap">
                {subtitleText}
              </span>
            </div>
          </Link>
        </div>

        {/* Center Nav Links */}
        {isAuthenticated || isCompanyRoute || isAdminRoute ? (
          /* AUTHENTICATED / PORTAL NAVBAR LINKS */
          <nav className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#111827]/80 border border-white/[0.08] backdrop-blur-md shadow-inner overflow-x-auto scrollbar-none max-w-[50vw] lg:max-w-[62vw] xl:max-w-[68vw]">
            {activeNavItems.map((item: any) => {
              const Icon = item.icon
              const isActive = 
                pathname === item.href || 
                (item.href !== '/' && item.href !== '/company/dashboard' && item.href !== '/admin/dashboard' && (pathname?.startsWith(item.href) || (item.href.startsWith('/') && pathname?.startsWith(`/app${item.href}`))))

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`relative group px-3 py-1.5 rounded-full text-xs font-poppins font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-300 ${
                    isActive
                      ? 'text-[#22C55E] bg-white/[0.06] shadow-sm'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04]'
                  }`}
                >
                  {Icon && (
                    <Icon className={`w-3.5 h-3.5 shrink-0 transition-transform duration-300 group-hover:scale-110 ${
                      isActive ? 'text-[#22C55E]' : 'text-[#94A3B8] group-hover:text-[#F8FAFC]'
                    }`} />
                  )}
                  <span className="whitespace-nowrap">{item.name}</span>

                  {item.liveIndicator && (
                    <span className="relative flex h-2 w-2 ml-0.5 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22C55E] opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#22C55E] shadow-[0_0_8px_#22c55e]"></span>
                    </span>
                  )}

                  {isActive && (
                    <span className="absolute bottom-0 left-2.5 right-2.5 h-[2px] bg-[#22C55E] rounded-full shadow-[0_0_8px_#22c55e]" />
                  )}
                </Link>
              )
            })}
          </nav>
        ) : (
          /* GUEST NAVBAR LINKS (Public Landing Page Menu) */
          <nav className="hidden md:flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#111827]/80 border border-white/[0.08] backdrop-blur-md shadow-inner shrink-0">
            {guestNavItems.map((item) => (
              <a
                key={item.name}
                href={item.href}
                className="px-3.5 py-1.5 rounded-full text-xs font-poppins font-semibold text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04] transition-all duration-300 whitespace-nowrap"
              >
                {item.name}
              </a>
            ))}
          </nav>
        )}

        {/* Right Section Actions */}
        <div className="hidden md:flex items-center gap-2 xl:gap-2.5 shrink-0">
          

          {isAuthenticated ? (
            /* AUTHENTICATED USER / PORTAL RIGHT ACTIONS */
            <>
              {/* Search Bar */}
              <div 
                onClick={onOpenCommandPalette}
                className="w-[130px] xl:w-[160px] h-9 px-3 rounded-full bg-white/[0.04] border border-white/[0.08] hover:border-white/20 text-[#94A3B8] hover:text-[#F8FAFC] flex items-center justify-between cursor-pointer transition-all duration-300 group shadow-inner shrink-0"
                title="Search app... (⌘K)"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <Search className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#22C55E] transition-colors shrink-0" />
                  <span className="text-[11px] text-[#94A3B8] font-normal truncate">
                    Search...
                  </span>
                </div>
                <kbd className="px-1.5 py-0.5 rounded bg-[#111827] border border-white/10 text-[9px] text-[#94A3B8] font-mono font-medium shadow-sm shrink-0">
                  ⌘K
                </kbd>
              </div>

              {/* Notification Bell */}
              <div className="relative shrink-0 z-10" ref={notifRef}>
                <button
                  onClick={() => { setNotificationsOpen(!notificationsOpen); setUserDropdownOpen(false); }}
                  className="relative w-9 h-9 rounded-full bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/10 transition-all duration-300 cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {(notifications && notifications.length > 0) && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#22C55E] shadow-[0_0_6px_#22c55e] animate-pulse" />
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 mt-3 w-80 rounded-2xl bg-[#0f172a] border border-white/[0.12] p-4 shadow-[0_20px_50px_rgba(0,0,0,0.6)] z-50 animate-fade-in">
                    <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
                      <span className="text-xs font-poppins font-bold text-white flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-[#22C55E]" /> Notifications
                      </span>
                      <span className="text-[10px] text-[#22C55E] bg-[#22C55E]/10 px-2 py-0.5 rounded-full font-bold">
                        {notifications?.length || 0} Recent
                      </span>
                    </div>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {(notifications && notifications.length > 0) ? (
                        notifications.map((n) => (
                          <div key={n.id} className="p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] transition-colors">
                            <h4 className="text-xs font-semibold text-[#F8FAFC]">{n.title}</h4>
                            <p className="text-[11px] text-[#94A3B8] mt-0.5">{n.message}</p>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-[#94A3B8] text-center py-4">No unread notifications</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* User Avatar Dropdown */}
              <div className="relative shrink-0 z-10" ref={userMenuRef}>
                <button
                  onClick={() => { setUserDropdownOpen(!userDropdownOpen); setNotificationsOpen(false); }}
                  className="h-9 px-3 rounded-full bg-white/[0.04] border border-white/[0.08] flex items-center gap-2 text-xs text-[#F8FAFC] hover:bg-white/[0.1] transition-all duration-300 cursor-pointer"
                >
                  <div className="w-5 h-5 rounded-full bg-[#22C55E]/20 text-[#22C55E] flex items-center justify-center font-bold text-[10px] shadow-inner shrink-0">
                    {user?.company_name?.[0] || user?.full_name?.[0] || 'U'}
                  </div>
                  <span className="font-semibold max-w-[90px] truncate text-[11px]">{user?.company_name || user?.full_name}</span>
                  <ChevronDown className="w-3 h-3 text-[#94A3B8] shrink-0" />
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 mt-3 w-52 rounded-2xl bg-[#0f172a] border border-white/[0.12] p-2 shadow-[0_20px_50px_rgba(0,0,0,0.5)] z-50 animate-fade-in text-xs">
                    <div className="px-3 py-2 border-b border-white/10 mb-1">
                      <p className="font-bold text-white truncate">{user?.company_name || user?.full_name}</p>
                      <p className="text-[10px] text-[#94A3B8] truncate">{user?.email}</p>
                      {isCompanyRoute && (
                        <span className="inline-block mt-1 text-[9px] font-mono font-bold text-cyan-400 bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/30">
                          RECYCLING COMPANY
                        </span>
                      )}
                    </div>
                    <Link
                      href={isCompanyRoute ? '/company/profile' : (isAdminRoute || user?.role === 'admin') ? '/admin/profile' : '/profile'}
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-[#F8FAFC] hover:bg-white/[0.08] transition-colors"
                    >
                      <UserIcon className="w-3.5 h-3.5 text-[#22C55E]" /> Profile
                    </Link>
                    <Link
                      href={isCompanyRoute ? '/company/settings' : (isAdminRoute || user?.role === 'admin') ? '/admin/settings' : '/app/settings'}
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-[#F8FAFC] hover:bg-white/[0.08] transition-colors"
                    >
                      <Settings className="w-3.5 h-3.5 text-cyan-400" /> Settings
                    </Link>
                    <button
                      onClick={() => { setUserDropdownOpen(false); logout(); router.push('/login'); }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-red-400 hover:bg-red-500/10 transition-colors mt-1 border-t border-white/5"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Logout
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* GUEST USER RIGHT ACTIONS: Login & Get Started open Role Selection */
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                onClick={() => setRoleModalOpen(true)}
                className="h-10 px-5 rounded-full text-xs font-poppins font-semibold flex items-center justify-center gap-2 bg-white/[0.06] hover:bg-white/[0.12] text-[#F8FAFC] border border-white/10 transition-all duration-300 hover:-translate-y-0.5 active:scale-95 shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>Login</span>
              </button>

              <button
                onClick={() => setRoleModalOpen(true)}
                className="h-10 px-5 rounded-full text-xs font-poppins font-semibold flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-green-500 text-slate-950 shadow-[0_4px_15px_rgba(34,197,94,0.3)] hover:opacity-95 hover:-translate-y-0.5 hover:shadow-[0_8px_25px_rgba(34,197,94,0.45)] transition-all duration-300 active:scale-95"
              >
                <Sparkles className="w-3.5 h-3.5 text-slate-950" />
                <span>Get Started</span>
              </button>
            </div>
          )}

        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex md:hidden items-center gap-2 shrink-0">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-white"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden max-w-[1550px] mx-auto mt-3 p-4 rounded-[28px] bg-[#0f172a] border border-white/[0.12] shadow-[0_20px_50px_rgba(0,0,0,0.5)] animate-slide-up space-y-3">
          <div className="space-y-1">
            {activeNavItems.map((item: any) => {
              const Icon = item.icon
              const isActive = 
                pathname === item.href || 
                (item.href !== '/' && item.href !== '/company/dashboard' && item.href !== '/admin/dashboard' && (pathname?.startsWith(item.href) || (item.href.startsWith('/') && pathname?.startsWith(`/app${item.href}`))))
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between p-3 rounded-2xl text-xs font-semibold transition-all ${
                    isActive ? 'bg-[#22C55E]/20 text-[#22C55E] border border-[#22C55E]/30' : 'text-[#94A3B8] hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {Icon && <Icon className={`w-4 h-4 ${isActive ? 'text-[#22C55E]' : 'text-[#94A3B8]'}`} />}
                    <span>{item.name}</span>
                  </div>
                </Link>
              )
            })}
          </div>

          {!isAuthenticated && (
            <div className="pt-3 border-t border-white/10 flex gap-2">
              <button
                onClick={() => { setMobileMenuOpen(false); setRoleModalOpen(true); }}
                className="flex-1 h-10 rounded-full text-xs font-semibold flex items-center justify-center bg-white/10 text-white"
              >
                Login
              </button>
              <button
                onClick={() => { setMobileMenuOpen(false); setRoleModalOpen(true); }}
                className="flex-1 h-10 rounded-full text-xs font-semibold flex items-center justify-center bg-emerald-500 text-slate-950 font-bold"
              >
                Get Started
              </button>
            </div>
          )}
        </div>
      )}

      {/* Role Selection Screen Modal */}
      <RoleSelectModal isOpen={roleModalOpen} onClose={() => setRoleModalOpen(false)} />
    </header>
  )
}
