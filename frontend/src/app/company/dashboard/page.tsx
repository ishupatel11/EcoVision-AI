'use client'

import React, { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Building2,
  Inbox,
  Truck,
  CheckCircle2,
  ShoppingCart,
  Package,
  DollarSign,
  Leaf,
  TrendingUp,
  Clock,
  ArrowUpRight,
  MapPin,
  Calendar,
  Bell,
  ShieldCheck,
  BarChart3,
  AlertCircle,
  Sparkles,
} from 'lucide-react'
import Link from 'next/link'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import { companyApi, PickupRequestItem, CompanyRequirementItem } from '@/lib/api/company'
import { useAuthStore } from '@/store/authStore'

import CompanySuspensionBanner from '@/components/company/CompanySuspensionBanner'

export default function CompanyDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={['company', 'admin']}>
      <CompanyDashboardContent />
    </ProtectedRoute>
  )
}

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  accepted: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
  pickup_scheduled: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  on_the_way: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
  collected: 'bg-teal-500/10 text-teal-400 border-teal-500/30',
  completed: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  cancelled: 'bg-red-500/10 text-red-400 border-red-500/30',
  active: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  closed: 'bg-slate-500/10 text-slate-400 border-slate-500/30',
}

function CompanyDashboardContent() {
  const { user } = useAuthStore()

  // ── Real API Queries ─────────────────────────────────────────────────────────
  const { data: stats, isLoading: loadingStats } = useQuery({
    queryKey: ['company-stats'],
    queryFn: companyApi.getStats,
    refetchInterval: 3000,
  })

  const { data: requestsData, isLoading: loadingRequests } = useQuery({
    queryKey: ['company-requests-dashboard'],
    queryFn: () => companyApi.getRequests('all'),
    refetchInterval: 3000,
  })

  const { data: requirementsData, isLoading: loadingRequirements } = useQuery({
    queryKey: ['company-requirements-dashboard'],
    queryFn: companyApi.getRequirements,
    refetchInterval: 3000,
  })

  // ── Derived Real Data (Memoized for High Performance) ────────────────────────
  const allRequests = useMemo<PickupRequestItem[]>(() => requestsData?.requests || [], [requestsData])
  const allRequirements = useMemo<CompanyRequirementItem[]>(() => requirementsData?.requirements || [], [requirementsData])

  // Recent 5 requests for the table
  const recentRequests = allRequests.slice(0, 5)

  // Upcoming scheduled pickups
  const upcomingPickups = allRequests
    .filter((r) => r.status === 'pickup_scheduled' || r.status === 'accepted' || r.status === 'on_the_way')
    .slice(0, 4)

  // Active requirements shown as "inventory" (category + quantity)
  const inventoryItems = allRequirements
    .filter((r) => r.status === 'active')
    .slice(0, 5)

  // Active requirements shown as marketplace listings
  const marketplaceItems = allRequirements.slice(0, 3)

  // Notifications derived from real recent events
  const notifications = useMemo(() => {
    const events: { icon: any; color: string; bg: string; msg: string; time: string }[] = []

    // Pending requests
    const pendingCount = allRequests.filter((r) => r.status === 'pending').length
    if (pendingCount > 0) {
      events.push({
        icon: Inbox,
        color: 'text-amber-400',
        bg: 'bg-amber-500/10 border-amber-500/20',
        msg: `${pendingCount} new waste request${pendingCount > 1 ? 's' : ''} awaiting your action.`,
        time: 'Live',
      })
    }

    // Completed pickups recently
    const completedCount = allRequests.filter((r) => r.status === 'completed').length
    if (completedCount > 0) {
      events.push({
        icon: CheckCircle2,
        color: 'text-emerald-400',
        bg: 'bg-emerald-500/10 border-emerald-500/20',
        msg: `${completedCount} pickup${completedCount > 1 ? 's' : ''} completed successfully.`,
        time: 'Recent',
      })
    }

    // Verification status
    if (user?.verification_status === 'approved') {
      events.push({
        icon: ShieldCheck,
        color: 'text-cyan-400',
        bg: 'bg-cyan-500/10 border-cyan-500/20',
        msg: 'Your company is verified by EcoVision Admin.',
        time: 'Active',
      })
    }

    // Near-capacity requirements
    const nearCapacity = allRequirements.filter(
      (r) => r.quantity_fulfilled_ton / r.quantity_required_ton >= 0.8
    )
    if (nearCapacity.length > 0) {
      events.push({
        icon: AlertCircle,
        color: 'text-purple-400',
        bg: 'bg-purple-500/10 border-purple-500/20',
        msg: `${nearCapacity[0].waste_type_title} is at ${Math.round((nearCapacity[0].quantity_fulfilled_ton / nearCapacity[0].quantity_required_ton) * 100)}% capacity.`,
        time: 'Alert',
      })
    }

    return events.slice(0, 4)
  }, [allRequests, allRequirements, user])

  // Real stat card values
  const verificationStatus = user?.verification_status || 'approved'
  const isVerifiedCompany = verificationStatus === 'approved' || user?.role === 'admin'

  const totalWasteTon = allRequests
    .filter((r) => r.status === 'completed')
    .reduce((sum, r) => sum + r.estimated_weight_ton, 0)

  const pendingPickupsCount = allRequests.filter(
    (r) => r.status === 'pickup_scheduled' || r.status === 'accepted'
  ).length

  const marketplaceOrdersCount = allRequests.filter((r) =>
    ['accepted', 'pickup_scheduled', 'on_the_way', 'collected', 'completed'].includes(r.status)
  ).length

  const totalCategories = new Set(allRequirements.map((r) => r.waste_category)).size

  const statCards = [
    {
      label: 'Total Waste Collected',
      value: totalWasteTon > 0 ? `${totalWasteTon.toLocaleString()} Ton` : '0 Ton',
      sub: `${stats?.completed_collections ?? 0} completed pickups`,
      icon: Leaf, color: 'text-emerald-400', border: 'border-emerald-500/20', glow: 'bg-emerald-500/5',
    },
    {
      label: 'Active Waste Requests',
      value: String(stats?.pending_requests ?? 0),
      sub: 'Awaiting action',
      icon: Inbox, color: 'text-amber-400', border: 'border-amber-500/20', glow: 'bg-amber-500/5',
    },
    {
      label: 'Pending Pickups',
      value: String(pendingPickupsCount),
      sub: upcomingPickups[0]?.pickup_date ? `Next: ${upcomingPickups[0].pickup_date}` : 'None scheduled',
      icon: Clock, color: 'text-blue-400', border: 'border-blue-500/20', glow: 'bg-blue-500/5',
    },
    {
      label: 'Completed Pickups',
      value: String(stats?.completed_collections ?? 0),
      sub: 'All-time total',
      icon: CheckCircle2, color: 'text-emerald-400', border: 'border-emerald-500/20', glow: 'bg-emerald-500/5',
    },
    {
      label: 'Marketplace Orders',
      value: String(marketplaceOrdersCount),
      sub: `${stats?.active_requirements ?? 0} active listings`,
      icon: ShoppingCart, color: 'text-cyan-400', border: 'border-cyan-500/20', glow: 'bg-cyan-500/5',
    },
    {
      label: 'Waste Categories',
      value: String(totalCategories),
      sub: `${allRequirements.filter((r) => r.status === 'active').length} active requirements`,
      icon: Package, color: 'text-purple-400', border: 'border-purple-500/20', glow: 'bg-purple-500/5',
    },
    {
      label: 'Total Revenue',
      value: stats?.total_revenue_inr
        ? `₹${Number(stats.total_revenue_inr).toLocaleString('en-IN')}`
        : '₹0',
      sub: 'From completed collections',
      icon: DollarSign, color: 'text-cyan-400', border: 'border-cyan-500/20', glow: 'bg-cyan-500/5',
    },
    {
      label: 'Carbon Impact',
      value: `${(totalWasteTon * 0.5).toFixed(2)} tCO₂`,
      sub: 'Estimated savings',
      icon: TrendingUp, color: 'text-teal-400', border: 'border-teal-500/20', glow: 'bg-teal-500/5',
    },
  ]

  const isLoading = loadingStats || loadingRequests || loadingRequirements

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-poppins">

      {/* Real-Time Company Account Suspension / Document Alert Banner */}
      <CompanySuspensionBanner />

      {/* Verification Banner */}
      {!isVerifiedCompany && (
        <div className={`p-5 rounded-3xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl ${
          verificationStatus === 'pending_verification' ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' :
          verificationStatus === 'rejected' ? 'bg-red-500/10 border-red-500/30 text-red-300' :
          'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
        }`}>
          <div className="space-y-1">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              Company Verification Status: {verificationStatus.replace('_', ' ').toUpperCase()}
            </h3>
            <p className="text-xs opacity-90">
              {verificationStatus === 'pending_verification' && 'Your registration & legal documents are under active compliance verification by EcoVision AI Super Admin.'}
              {verificationStatus === 'rejected' && `Verification Rejected: "${user?.rejection_reason || 'GST or License documents failed compliance audit.'}". Please re-upload updated documents.`}
            </p>
          </div>
        </div>
      )}

      {/* Hero Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-950 to-cyan-950/60 border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-2xl relative overflow-hidden">
        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold">
            <Building2 className="w-3.5 h-3.5" /> Company Management Portal
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            Company Management Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
            Manage waste requests, inventory, pickups, marketplace activities, analytics, and company documents from one place.
          </p>
        </div>
        <div className="flex items-center gap-3 relative z-10 shrink-0">
          <Link href="/company/requests" className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-bold text-xs shadow-lg hover:scale-105 transition-all flex items-center gap-2">
            <Inbox className="w-4 h-4" /> View Waste Requests
          </Link>
          <Link href="/company/marketplace?tab=inventory" className="px-5 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-xs shadow transition-all flex items-center gap-2">
            <Package className="w-4 h-4" /> Manage Inventory
          </Link>
        </div>
        <div className="absolute -right-10 -top-10 w-64 h-64 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* 8 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((card) => {
          const Icon = card.icon
          return (
            <div key={card.label} className={`p-6 rounded-3xl glass-panel border ${card.border} ${card.glow} space-y-3 hover:scale-[1.02] transition-all shadow-xl`}>
              <div className="flex items-start justify-between">
                <span className="text-[11px] text-slate-400 font-semibold uppercase leading-tight max-w-[75%]">{card.label}</span>
                <div className={`w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center border border-white/10 ${card.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              {isLoading ? (
                <div className="h-8 w-24 rounded-lg bg-white/5 animate-pulse" />
              ) : (
                <div className={`text-2xl font-extrabold font-mono ${card.color}`}>{card.value}</div>
              )}
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <ArrowUpRight className="w-3 h-3" /> {card.sub}
              </p>
            </div>
          )
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* Recent Waste Requests — REAL DATA */}
        <div className="xl:col-span-2 glass-panel border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><Inbox className="w-4 h-4 text-cyan-400" /> Recent Waste Requests</h2>
            <Link href="/company/requests" className="text-[11px] text-cyan-400 hover:underline font-semibold flex items-center gap-1">View All <ArrowUpRight className="w-3 h-3" /></Link>
          </div>
          {loadingRequests ? (
            <div className="py-8 text-center space-y-2">
              <Sparkles className="w-6 h-6 text-cyan-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-500">Loading requests...</p>
            </div>
          ) : recentRequests.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-xs text-slate-500">No waste requests yet. Requests appear here when users submit pickups.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-500 uppercase text-[10px] font-semibold">
                    <th className="pb-3 text-left">Request ID</th>
                    <th className="pb-3 text-left">User</th>
                    <th className="pb-3 text-left">Waste Type</th>
                    <th className="pb-3 text-left">Qty</th>
                    <th className="pb-3 text-left">Date</th>
                    <th className="pb-3 text-left">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {recentRequests.map((r) => (
                    <tr key={r.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 font-mono text-cyan-400">{r.id.slice(0, 8).toUpperCase()}</td>
                      <td className="py-3 text-white font-semibold">{r.user_name}</td>
                      <td className="py-3 text-slate-300">{r.waste_category.replace('_', ' ')}</td>
                      <td className="py-3 text-slate-300 font-mono">{r.estimated_weight_ton} Ton</td>
                      <td className="py-3 text-slate-400">{r.created_at}</td>
                      <td className="py-3">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase font-mono ${STATUS_STYLES[r.status] || STATUS_STYLES.pending}`}>
                          {r.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Notifications — derived from REAL DATA */}
        <div className="glass-panel border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2"><Bell className="w-4 h-4 text-cyan-400" /> Notifications</h2>
          {loadingRequests ? (
            <div className="py-8 text-center space-y-2">
              <Sparkles className="w-6 h-6 text-cyan-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-500">Loading...</p>
            </div>
          ) : notifications.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No notifications. Activity will appear here.</p>
          ) : (
            <div className="space-y-3">
              {notifications.map((n, i) => {
                const Icon = n.icon
                return (
                  <div key={i} className={`p-3.5 rounded-2xl border ${n.bg} flex gap-3 items-start`}>
                    <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${n.color}`} />
                    <div className="space-y-0.5">
                      <p className="text-[11px] text-slate-200 leading-snug">{n.msg}</p>
                      <p className="text-[10px] text-slate-500">{n.time}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Pickups + Requirements Overview */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* Upcoming Pickups — REAL DATA */}
        <div className="glass-panel border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><Truck className="w-4 h-4 text-cyan-400" /> Upcoming Pickups</h2>
            <Link href="/company/requests" className="text-[11px] text-cyan-400 hover:underline font-semibold flex items-center gap-1">View All <ArrowUpRight className="w-3 h-3" /></Link>
          </div>
          {loadingRequests ? (
            <div className="py-8 text-center space-y-2">
              <Sparkles className="w-6 h-6 text-cyan-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-500">Loading pickups...</p>
            </div>
          ) : upcomingPickups.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-xs text-slate-500">No scheduled pickups. Accept requests to schedule pickups.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {upcomingPickups.map((p) => (
                <div key={p.id} className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-cyan-400 font-bold">{p.id.slice(0, 8).toUpperCase()}</span>
                    <span className="text-[10px] font-semibold text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />{p.scheduled_pickup_date || p.pickup_date || 'TBD'}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-white">{p.user_name} <span className="font-normal text-slate-400">— {p.waste_category.replace('_', ' ')}</span></p>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1"><MapPin className="w-3 h-3 text-cyan-400" />{p.pickup_address}</p>
                  {p.assigned_driver_name && (
                    <p className="text-[11px] text-slate-400">Driver: <span className="text-white font-semibold">{p.assigned_driver_name}</span>{p.assigned_driver_phone && ` · ${p.assigned_driver_phone}`}</p>
                  )}
                  <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase font-mono ${STATUS_STYLES[p.status] || STATUS_STYLES.pending}`}>
                    {p.status.replace(/_/g, ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Requirements Overview (as Inventory) — REAL DATA */}
        <div className="glass-panel border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><Package className="w-4 h-4 text-purple-400" /> Active Requirements</h2>
            <Link href="/company/inventory" className="text-[11px] text-cyan-400 hover:underline font-semibold flex items-center gap-1">Manage <ArrowUpRight className="w-3 h-3" /></Link>
          </div>
          {loadingRequirements ? (
            <div className="py-8 text-center space-y-2">
              <Sparkles className="w-6 h-6 text-purple-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-500">Loading requirements...</p>
            </div>
          ) : inventoryItems.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-xs text-slate-500">No active requirements. Add waste categories your company accepts.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {inventoryItems.map((item) => {
                const pct = item.quantity_required_ton > 0
                  ? Math.round((item.quantity_fulfilled_ton / item.quantity_required_ton) * 100)
                  : 0
                const barColor = pct >= 90 ? 'bg-red-500' : pct >= 70 ? 'bg-amber-500' : 'bg-cyan-500'
                return (
                  <div key={item.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300 font-semibold">{item.waste_type_title}</span>
                      <span className="font-mono text-slate-400">{item.quantity_fulfilled_ton.toFixed(1)} / {item.quantity_required_ton.toFixed(1)} Ton</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className={`h-full rounded-full ${barColor} transition-all`} style={{ width: `${Math.min(pct, 100)}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-[10px]">
                      <span className={`font-mono ${pct >= 90 ? 'text-red-400' : pct >= 70 ? 'text-amber-400' : 'text-cyan-400'}`}>{pct}%</span>
                      <span className={`px-2 py-0.5 rounded-full border text-[9px] font-bold uppercase font-mono ${pct >= 90 ? 'bg-red-500/10 text-red-400 border-red-500/20' : pct >= 70 ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20'}`}>
                        {pct >= 90 ? 'Critical' : pct >= 70 ? 'Near Full' : 'Active'}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Marketplace Activity + Revenue — REAL DATA */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* Marketplace Activity — real requirements */}
        <div className="glass-panel border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><ShoppingCart className="w-4 h-4 text-cyan-400" /> Marketplace Listings</h2>
            <Link href="/company/marketplace" className="text-[11px] text-cyan-400 hover:underline font-semibold flex items-center gap-1">View All <ArrowUpRight className="w-3 h-3" /></Link>
          </div>
          {loadingRequirements ? (
            <div className="py-8 text-center space-y-2">
              <Sparkles className="w-6 h-6 text-cyan-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-500">Loading listings...</p>
            </div>
          ) : marketplaceItems.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-xs text-slate-500">No marketplace listings. Create requirements to appear here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {marketplaceItems.map((m) => (
                <div key={m.id} className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-between gap-4">
                  <div className="space-y-1 flex-1 min-w-0">
                    <p className="text-xs font-bold text-white truncate">{m.waste_type_title}</p>
                    <p className="text-[11px] text-slate-400">{m.quantity_required_ton} Ton · ₹{m.price_per_ton}/Ton · <span className="text-cyan-400">{m.currency}</span></p>
                  </div>
                  <span className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase font-mono ${STATUS_STYLES[m.status] || STATUS_STYLES.active}`}>
                    {m.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Revenue Summary — REAL DATA from stats */}
        <div className="glass-panel border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><BarChart3 className="w-4 h-4 text-cyan-400" /> Revenue Summary</h2>
            <Link href="/company/marketplace?tab=inventory" className="text-[11px] text-cyan-400 hover:underline font-semibold flex items-center gap-1">View Inventory <ArrowUpRight className="w-3 h-3" /></Link>
          </div>
          {loadingStats ? (
            <div className="py-8 text-center space-y-2">
              <Sparkles className="w-6 h-6 text-cyan-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-500">Loading revenue data...</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="pt-2 grid grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">Total Revenue</p>
                  <p className="text-xl font-extrabold text-cyan-400 font-mono">
                    ₹{stats?.total_revenue_inr ? Number(stats.total_revenue_inr).toLocaleString('en-IN') : '0'}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">Completed</p>
                  <p className="text-xl font-extrabold text-emerald-400 font-mono">
                    {stats?.completed_collections ?? 0}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">Pending</p>
                  <p className="text-xl font-extrabold text-amber-400 font-mono">
                    {stats?.pending_requests ?? 0}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">Active Listings</p>
                  <p className="text-xl font-extrabold text-purple-400 font-mono">
                    {stats?.active_requirements ?? 0}
                  </p>
                </div>
              </div>
              <p className="text-[10px] text-slate-500 italic text-center">All values reflect live PostgreSQL data.</p>
            </div>
          )}
        </div>
      </div>

    </div>
  )
}
