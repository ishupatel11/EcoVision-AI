'use client'

import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Truck, MapPin, Calendar, CheckCircle2, Clock,
  ArrowUpRight, User, Phone, MessageSquare
} from 'lucide-react'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import { companyApi, PickupRequestItem } from '@/lib/api/company'
import CompanyRequestCard from '@/components/company/CompanyRequestCard'
import ChatDrawer from '@/components/chat/ChatDrawer'
import toast from 'react-hot-toast'
import { useQueryClient } from '@tanstack/react-query'

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  accepted: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
  pickup_scheduled: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  on_the_way: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
  collected: 'bg-teal-500/10 text-teal-400 border-teal-500/30',
  completed: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  cancelled: 'bg-red-500/10 text-red-400 border-red-500/30',
}

export default function CompanyPickupsPage() {
  return (
    <ProtectedRoute allowedRoles={['company', 'admin']}>
      <PickupsContent />
    </ProtectedRoute>
  )
}

function PickupsContent() {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState('all')
  const [chatOpen, setChatOpen] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<PickupRequestItem | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['company-requests', filter],
    queryFn: () => companyApi.getRequests(filter),
  })

  const pickups = data?.requests ?? []
  const scheduled = pickups.filter(p => ['pickup_scheduled', 'on_the_way'].includes(p.status))
  const completed = pickups.filter(p => p.status === 'completed')
  const pending = pickups.filter(p => p.status === 'accepted' || p.status === 'pending')

  const handleAction = async (req: PickupRequestItem, action: string) => {
    try {
      await companyApi.processAction(req.id, { action })
      toast.success(`Pickup marked as ${action.replace('_', ' ')}!`)
      queryClient.invalidateQueries({ queryKey: ['company-requests'] })
    } catch {
      toast.error('Action failed.')
    }
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-fade-in font-poppins">

      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-950 to-cyan-950/60 border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xl">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold">
            <Truck className="w-3.5 h-3.5" /> Pickup Management
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Pickup Management</h1>
          <p className="text-xs text-slate-400">Track, schedule, and manage all citizen waste pickup operations.</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-center px-4 py-2 rounded-2xl bg-blue-500/10 border border-blue-500/20">
            <p className="text-xl font-extrabold text-blue-400 font-mono">{scheduled.length}</p>
            <p className="text-[10px] text-slate-400">Scheduled</p>
          </div>
          <div className="text-center px-4 py-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
            <p className="text-xl font-extrabold text-emerald-400 font-mono">{completed.length}</p>
            <p className="text-[10px] text-slate-400">Completed</p>
          </div>
        </div>
      </div>

      {/* Status Filter */}
      <div className="flex bg-white/5 border border-white/10 rounded-2xl p-1 gap-1 w-fit flex-wrap">
        {[
          { value: 'all', label: 'All' },
          { value: 'accepted', label: 'Accepted' },
          { value: 'pickup_scheduled', label: 'Scheduled' },
          { value: 'on_the_way', label: 'On The Way' },
          { value: 'collected', label: 'Collected' },
          { value: 'completed', label: 'Completed' },
        ].map(tab => (
          <button
            key={tab.value}
            onClick={() => setFilter(tab.value)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${filter === tab.value ? 'bg-cyan-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Pickup Cards */}
      {isLoading ? (
        <div className="glass-panel border border-white/10 rounded-3xl p-16 text-center text-slate-400">Loading pickups...</div>
      ) : pickups.length === 0 ? (
        <div className="glass-panel border border-white/10 rounded-3xl p-16 text-center space-y-3">
          <Truck className="w-10 h-10 text-cyan-400 mx-auto opacity-40" />
          <p className="text-slate-400 font-semibold">No pickups found</p>
          <p className="text-[11px] text-slate-500">Accepted requests will appear here for scheduling.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {pickups.map((pickup) => (
            <CompanyRequestCard
              key={pickup.id}
              request={pickup}
              onAction={handleAction}
              onOpenChat={(req) => { setSelectedRequest(req); setChatOpen(true) }}
            />
          ))}
        </div>
      )}

      <ChatDrawer isOpen={chatOpen} onClose={() => setChatOpen(false)} request={selectedRequest} />
    </div>
  )
}
