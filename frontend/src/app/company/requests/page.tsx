'use client'

import React, { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Inbox, Search, Filter, LayoutGrid, List, Eye
} from 'lucide-react'
import toast from 'react-hot-toast'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import { companyApi, PickupRequestItem } from '@/lib/api/company'
import ChatDrawer from '@/components/chat/ChatDrawer'
import CompanyRequestCard from '@/components/company/CompanyRequestCard'
import CompanyRequestDetailsModal from '@/components/company/CompanyRequestDetailsModal'

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  accepted: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
  pickup_scheduled: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  on_the_way: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
  collected: 'bg-teal-500/10 text-teal-400 border-teal-500/30',
  completed: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  cancelled: 'bg-red-500/10 text-red-400 border-red-500/30',
}

import CompanySuspensionBanner from '@/components/company/CompanySuspensionBanner'

export default function CompanyRequestsPage() {
  return (
    <ProtectedRoute allowedRoles={['company', 'admin']}>
      <RequestsContent />
    </ProtectedRoute>
  )
}

function RequestsContent() {
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')
  const [chatOpen, setChatOpen] = useState(false)
  const [selectedChatRequest, setSelectedChatRequest] = useState<PickupRequestItem | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [selectedDetailsRequest, setSelectedDetailsRequest] = useState<PickupRequestItem | null>(null)

  const { data: requestsData, isLoading } = useQuery({
    queryKey: ['company-requests', statusFilter],
    queryFn: () => companyApi.getRequests(statusFilter),
    refetchInterval: 3000,
  })

  const requests = (requestsData?.requests ?? []).filter((r) =>
    search === '' ||
    r.user_name?.toLowerCase().includes(search.toLowerCase()) ||
    r.waste_category?.toLowerCase().includes(search.toLowerCase()) ||
    r.id?.toLowerCase().includes(search.toLowerCase())
  )

  const handleAction = async (reqItem: PickupRequestItem, action: string) => {
    try {
      await companyApi.processAction(reqItem.id, { action })
      toast.success(`Request ${action.replace('_', ' ')} successfully!`)
      queryClient.invalidateQueries({ queryKey: ['company-requests'] })
    } catch {
      toast.error('Action failed. Please try again.')
    }
  }

  const handleOpenChat = (reqItem: PickupRequestItem) => {
    setSelectedChatRequest(reqItem)
    setChatOpen(true)
  }

  const handleOpenDetails = (reqItem: PickupRequestItem) => {
    setSelectedDetailsRequest(reqItem)
    setDetailsOpen(true)
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 font-poppins">
      
      {/* Real-Time Company Account Suspension / Document Alert Banner */}
      <CompanySuspensionBanner />

      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-950 to-cyan-950/60 border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xl">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold">
            <Inbox className="w-3.5 h-3.5" /> Waste Request Management
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Waste Requests</h1>
          <p className="text-xs text-slate-400">Review, accept, counter-offer, and schedule all incoming citizen waste pickup requests.</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-center px-4 py-2 rounded-2xl bg-white/5 border border-white/10">
            <p className="text-xl font-extrabold text-amber-400 font-mono">{requests.filter(r => r.status === 'pending').length}</p>
            <p className="text-[10px] text-slate-400 uppercase">Pending</p>
          </div>
          <div className="text-center px-4 py-2 rounded-2xl bg-white/5 border border-white/10">
            <p className="text-xl font-extrabold text-emerald-400 font-mono">{requests.filter(r => r.status === 'completed').length}</p>
            <p className="text-[10px] text-slate-400 uppercase">Completed</p>
          </div>
        </div>
      </div>

      {/* Filters & View Switcher Row */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by request ID, user, or waste type..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white/[0.04] border border-white/10 focus:border-cyan-500 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-all"
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#0b1220] border border-white/10 rounded-2xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-500 transition-all"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="accepted">Accepted</option>
            <option value="pickup_scheduled">Pickup Scheduled</option>
            <option value="on_the_way">On The Way</option>
            <option value="collected">Collected</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          {/* Grid / Table View Toggle */}
          <div className="flex bg-white/5 border border-white/10 rounded-2xl p-1 gap-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-xl text-xs font-bold transition-all ${viewMode === 'grid' ? 'bg-cyan-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}`}
              title="Compact Card Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-2 rounded-xl text-xs font-bold transition-all ${viewMode === 'table' ? 'bg-cyan-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}`}
              title="Table View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Request Grid or Table */}
      {isLoading ? (
        <div className="p-16 text-center text-slate-500 glass-panel border border-white/10 rounded-3xl">Loading requests...</div>
      ) : requests.length === 0 ? (
        <div className="p-16 text-center glass-panel border border-white/10 rounded-3xl space-y-3">
          <Inbox className="w-10 h-10 text-cyan-400 mx-auto opacity-40" />
          <p className="text-slate-400 font-semibold">No requests found</p>
          <p className="text-[11px] text-slate-500">When users schedule pickups, they will appear here.</p>
        </div>
      ) : viewMode === 'grid' ? (
        /* Redesigned Compact Premium Grid Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {requests.map((r) => (
            <CompanyRequestCard
              key={r.id}
              request={r}
              onAction={handleAction}
              onOpenChat={handleOpenChat}
              onViewDetails={handleOpenDetails}
            />
          ))}
        </div>
      ) : (
        /* Table View Fallback */
        <div className="glass-panel border border-white/10 rounded-3xl shadow-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02]">
                  {['Request ID', 'User', 'Waste Type', 'Quantity', 'Pickup Address', 'Date', 'Status', 'Action'].map((h) => (
                    <th key={h} className="px-5 py-4 text-left text-[10px] font-semibold uppercase text-slate-500 tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="px-5 py-4 font-mono text-cyan-400 font-bold">#{r.id.slice(0, 8)}</td>
                    <td className="px-5 py-4">
                      <div>
                        <p className="font-semibold text-white">{r.user_name}</p>
                        <p className="text-[10px] text-slate-400">{r.user_email}</p>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-300 font-semibold">{r.waste_category.replace('_', ' ')}</td>
                    <td className="px-5 py-4 font-mono text-slate-300">{r.estimated_weight_ton} Ton</td>
                    <td className="px-5 py-4 text-slate-300">{r.pickup_address}</td>
                    <td className="px-5 py-4 text-slate-400">{r.pickup_date}</td>
                    <td className="px-5 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase font-mono ${STATUS_STYLES[r.status] || STATUS_STYLES.pending}`}>
                        {r.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenDetails(r)}
                          className="px-2.5 py-1.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" /> Details
                        </button>
                        <button
                          onClick={() => handleOpenChat(r)}
                          className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 text-[10px] font-bold transition-all cursor-pointer"
                        >
                          Chat
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full Request Details Modal */}
      <CompanyRequestDetailsModal
        isOpen={detailsOpen}
        onClose={() => { setDetailsOpen(false); setSelectedDetailsRequest(null) }}
        request={selectedDetailsRequest}
        onAction={handleAction}
        onOpenChat={handleOpenChat}
      />

      {/* Real-Time Live Chat Drawer */}
      <ChatDrawer
        isOpen={chatOpen}
        onClose={() => { setChatOpen(false); setSelectedChatRequest(null) }}
        request={selectedChatRequest}
      />

    </div>
  )
}
