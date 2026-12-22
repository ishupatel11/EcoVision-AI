'use client'

import React, { useState } from 'react'
import { 
  MessageSquare, User, ShieldCheck, Bell, MapPin, 
  Clock, Scale, Sparkles, MessagesSquare, CheckCircle2,
  ChevronRight, Circle
} from 'lucide-react'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import { useAuthStore } from '@/store/authStore'
import { useQuery } from '@tanstack/react-query'
import { companyApi } from '@/lib/api/company'
import ChatDrawer from '@/components/chat/ChatDrawer'
import Link from 'next/link'

const STATUS_BADGES: Record<string, { badge: string; dot: string; label: string }> = {
  pending: { badge: 'bg-amber-500/10 text-amber-400 border-amber-500/30', dot: 'bg-amber-400', label: 'Pending' },
  accepted: { badge: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30', dot: 'bg-cyan-400', label: 'Accepted' },
  pickup_scheduled: { badge: 'bg-blue-500/10 text-blue-400 border-blue-500/30', dot: 'bg-blue-400', label: 'Scheduled' },
  on_the_way: { badge: 'bg-purple-500/10 text-purple-400 border-purple-500/30', dot: 'bg-purple-400 animate-pulse', label: 'En Route' },
  collected: { badge: 'bg-teal-500/10 text-teal-400 border-teal-500/30', dot: 'bg-teal-400', label: 'Collected' },
  completed: { badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30', dot: 'bg-emerald-400', label: 'Completed' },
  cancelled: { badge: 'bg-red-500/10 text-red-400 border-red-500/30', dot: 'bg-red-400', label: 'Cancelled' },
}

export default function CompanyMessagesPage() {
  return (
    <ProtectedRoute allowedRoles={['company', 'admin']}>
      <MessagesContent />
    </ProtectedRoute>
  )
}

function MessagesContent() {
  const { user } = useAuthStore()
  const [activeTab, setActiveTab] = useState<'users' | 'admin'>('users')
  const [chatOpen, setChatOpen] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<any>(null)

  const { data: requestsData } = useQuery({
    queryKey: ['company-requests', 'all'],
    queryFn: () => companyApi.getRequests('all'),
    refetchInterval: 15000,
  })

  const requests = requestsData?.requests ?? []

  return (
    <div className="max-w-7xl mx-auto space-y-5 animate-fade-in font-poppins">

      {/* Redesigned Compact Header (50% reduced height, gradient, clean typography) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-950 to-cyan-950/50 border border-cyan-500/20 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative overflow-hidden">
        <div className="space-y-0.5 relative z-10">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-[11px] font-bold">
            <MessagesSquare className="w-3.5 h-3.5" /> Direct Messaging Center
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Messages & Communication</h1>
          <p className="text-[11px] text-slate-400">Real-time chat threads with citizen waste suppliers and EcoVision AI Admin notifications.</p>
        </div>
        
        {/* Quick Stats Pill */}
        <div className="flex items-center gap-2 shrink-0 relative z-10">
          <div className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-center">
            <p className="text-xs font-mono font-extrabold text-cyan-400">{requests.length}</p>
            <p className="text-[9px] text-slate-400 uppercase font-semibold">Active Threads</p>
          </div>
        </div>

        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Premium Pill-Style Tab Switcher */}
      <div className="flex bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-2xl p-1 gap-1 w-fit shadow-md">
        <button
          onClick={() => setActiveTab('users')}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all duration-300 ${
            activeTab === 'users' 
              ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 shadow-lg shadow-cyan-500/20 scale-[1.02]' 
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <User className="w-4 h-4" /> 
          <span>Chat with Users</span>
          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
            activeTab === 'users' ? 'bg-slate-950/20 text-slate-950 font-extrabold' : 'bg-white/10 text-slate-300'
          }`}>
            {requests.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('admin')}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all duration-300 ${
            activeTab === 'admin' 
              ? 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-lg shadow-purple-500/20 scale-[1.02]' 
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> 
          <span>Admin Notifications</span>
        </button>
      </div>

      {/* Tab 1: Chat with Users (Redesigned Slack/Discord/WhatsApp Business Conversation List) */}
      {activeTab === 'users' && (
        <div className="rounded-3xl bg-slate-900/60 backdrop-blur-xl border border-white/10 shadow-xl overflow-hidden">
          
          {/* Subheader */}
          <div className="px-5 py-3 border-b border-white/10 bg-white/[0.02] flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-300 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              Click any conversation thread to open the real-time chat window.
            </p>
            <span className="text-[10px] text-slate-500 font-mono">Sorted by latest activity</span>
          </div>

          {requests.length === 0 ? (
            <div className="p-16 text-center space-y-3">
              <MessageSquare className="w-10 h-10 text-cyan-400 mx-auto opacity-40" />
              <p className="text-slate-400 font-semibold text-sm">No active chat threads</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">Chat threads appear here once users submit pickup requests to your company.</p>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {requests.slice(0, 15).map((req) => {
                const statusStyle = STATUS_BADGES[req.status] || STATUS_BADGES.pending
                // Extract city from address fallback
                const cityMatch = req.pickup_address?.split(',').slice(-2, -1)[0]?.trim() || req.pickup_address?.split(',').slice(-1)[0]?.trim() || 'Gujarat'

                return (
                  <button
                    key={req.id}
                    onClick={() => { setSelectedRequest(req); setChatOpen(true) }}
                    className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 hover:bg-white/[0.04] transition-all duration-200 text-left group hover:border-l-4 hover:border-l-cyan-400"
                  >
                    {/* Left: Avatar + Details */}
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      
                      {/* Avatar with Online Indicator */}
                      <div className="relative shrink-0">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-teal-500/20 border border-cyan-500/30 text-cyan-400 font-extrabold flex items-center justify-center text-sm shadow-inner group-hover:scale-105 transition-transform duration-300">
                          {req.user_name?.[0]?.toUpperCase() || 'U'}
                        </div>
                        <span className="w-3 h-3 rounded-full bg-emerald-400 border-2 border-slate-900 absolute -bottom-0.5 -right-0.5 shadow-sm" title="Online" />
                      </div>

                      {/* Main Metadata */}
                      <div className="space-y-1 min-w-0 flex-1">
                        
                        {/* Row 1: Name + Badges */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-white group-hover:text-cyan-400 transition-colors truncate">
                            {req.user_name}
                          </h3>
                          <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-semibold text-slate-300 uppercase tracking-wider shrink-0">
                            {req.waste_category.replace(/_/g, ' ')}
                          </span>
                          <span className="text-xs font-bold font-mono text-cyan-400 shrink-0">
                            {req.estimated_weight_ton} Ton
                          </span>
                        </div>

                        {/* Row 2: Message Preview & City */}
                        <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
                          <span className="truncate text-slate-300 font-normal">
                            Pickup request submitted · Click to open live chat thread
                          </span>
                        </div>

                        {/* Row 3: City & Request ID */}
                        <div className="flex items-center gap-3 text-[10px] text-slate-500 font-mono">
                          <span className="flex items-center gap-1 text-slate-400">
                            <MapPin className="w-3 h-3 text-cyan-400 shrink-0" />
                            <span className="truncate">{cityMatch}</span>
                          </span>
                          <span>•</span>
                          <span className="text-cyan-400 font-bold">#{req.id.slice(0, 8).toUpperCase()}</span>
                        </div>

                      </div>
                    </div>

                    {/* Right: Status Badge & Time */}
                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 border-t sm:border-t-0 border-white/5 pt-2 sm:pt-0">
                      
                      {/* Status Badge */}
                      <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase font-mono flex items-center gap-1.5 ${statusStyle.badge}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />
                        {statusStyle.label}
                      </div>

                      {/* Created Time & Arrow */}
                      <div className="flex items-center gap-1 text-[10px] font-mono text-slate-400">
                        <Clock className="w-3 h-3 text-amber-400 shrink-0" />
                        <span>{req.created_at}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all" />
                      </div>

                    </div>

                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Admin Notifications (Redesigned Glassmorphism Cards) */}
      {activeTab === 'admin' && (
        <div className="rounded-3xl bg-slate-900/60 backdrop-blur-xl border border-white/10 shadow-xl overflow-hidden space-y-0">
          
          {/* Subheader */}
          <div className="p-4 sm:p-5 border-b border-white/10 flex items-center gap-3 bg-white/[0.02]">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-500 to-indigo-500 flex items-center justify-center shadow-lg shadow-purple-500/20 shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">EcoVision AI Super Admin Center</h3>
              <p className="text-[11px] text-slate-400">Official compliance notifications, document verification alerts, and system notes.</p>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            
            {/* Verification Status Card */}
            <div className={`p-4 rounded-2xl border flex gap-3.5 items-start transition-all shadow-md ${
              user?.verification_status === 'approved'
                ? 'bg-emerald-500/10 border-emerald-500/25'
                : user?.verification_status === 'rejected'
                ? 'bg-red-500/10 border-red-500/25'
                : 'bg-amber-500/10 border-amber-500/25'
            }`}>
              <ShieldCheck className={`w-5 h-5 shrink-0 mt-0.5 ${
                user?.verification_status === 'approved' ? 'text-emerald-400' :
                user?.verification_status === 'rejected' ? 'text-red-400' : 'text-amber-400'
              }`} />
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-xs font-bold text-white">
                    Verification Status: {(user?.verification_status || 'pending_verification').replace(/_/g, ' ').toUpperCase()}
                  </h4>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold font-mono uppercase ${
                    user?.verification_status === 'approved' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                    user?.verification_status === 'rejected' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  }`}>
                    Official Status
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {user?.verification_status === 'approved'
                    ? 'Your company profile & license documents are fully verified. You can accept waste pickup requests, negotiate deals, and post marketplace listings.'
                    : user?.verification_status === 'rejected'
                    ? `Verification audit failed. Reason: "${user?.rejection_reason || 'GST or License documents failed compliance audit. Please re-upload updated documents.'}"`
                    : 'Your registration and legal documents are under active compliance audit by EcoVision AI Super Admin.'}
                </p>
              </div>
            </div>

            {/* Platform Notification Card */}
            <div className="p-4 rounded-2xl bg-cyan-500/5 border border-cyan-500/20 flex gap-3.5 items-start shadow-md">
              <Bell className="w-5 h-5 shrink-0 mt-0.5 text-cyan-400" />
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-white">Admin Communication & Audit Notes</h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Direct admin-company messages are delivered through the compliance verification system. Check your documents portal for specific feedback on your license submissions.
                </p>
                <Link
                  href="/company/documents"
                  className="inline-flex items-center gap-1.5 mt-2 px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 border border-cyan-500/30 text-xs font-bold transition-all shadow"
                >
                  <span>View Documents & Audit Notes</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Active Threads Summary Card */}
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex gap-3.5 items-start shadow-md">
              <MessageSquare className="w-5 h-5 shrink-0 mt-0.5 text-purple-400" />
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-white">Active Pickup Threads</h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  You have <span className="text-cyan-400 font-bold font-mono">{requests.filter(r => r.status !== 'completed' && r.status !== 'cancelled').length}</span> active pickup request{requests.filter(r => r.status !== 'completed').length !== 1 ? 's' : ''} with open chat threads.
                </p>
                <button
                  onClick={() => setActiveTab('users')}
                  className="inline-flex items-center gap-1.5 mt-2 px-3.5 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-400 border border-purple-500/30 text-xs font-bold transition-all shadow"
                >
                  <span>Open User Chats</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Real-Time Live Chat Drawer */}
      <ChatDrawer 
        isOpen={chatOpen} 
        onClose={() => { setChatOpen(false); setSelectedRequest(null) }} 
        request={selectedRequest} 
      />

    </div>
  )
}
