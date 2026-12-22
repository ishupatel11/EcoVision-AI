'use client'

import React from 'react'
import { 
  ShieldCheck, 
  Check, 
  X, 
  Truck, 
  MessageSquare, 
  MapPin, 
  Clock, 
  Scale, 
  IndianRupee,
  CheckCircle2,
  Calendar,
  Navigation,
  Eye
} from 'lucide-react'
import { PickupRequestItem } from '@/lib/api/company'

interface CompanyRequestCardProps {
  request: PickupRequestItem
  onAction: (req: PickupRequestItem, action: string) => void
  onOpenChat: (req: PickupRequestItem) => void
  onViewDetails?: (req: PickupRequestItem) => void
}

const STATUS_STYLES: Record<string, { badge: string; dot: string; label: string }> = {
  pending: { badge: 'bg-amber-500/10 text-amber-400 border-amber-500/30', dot: 'bg-amber-400', label: 'Pending' },
  accepted: { badge: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30', dot: 'bg-cyan-400', label: 'Accepted' },
  pickup_scheduled: { badge: 'bg-blue-500/10 text-blue-400 border-blue-500/30', dot: 'bg-blue-400', label: 'Scheduled' },
  on_the_way: { badge: 'bg-purple-500/10 text-purple-400 border-purple-500/30', dot: 'bg-purple-400 animate-pulse', label: 'On The Way' },
  collected: { badge: 'bg-teal-500/10 text-teal-400 border-teal-500/30', dot: 'bg-teal-400', label: 'Collected' },
  completed: { badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30', dot: 'bg-emerald-400', label: 'Completed' },
  cancelled: { badge: 'bg-red-500/10 text-red-400 border-red-500/30', dot: 'bg-red-400', label: 'Cancelled' },
}

export default function CompanyRequestCard({ request, onAction, onOpenChat, onViewDetails }: CompanyRequestCardProps) {
  const statusInfo = STATUS_STYLES[request.status] || STATUS_STYLES.pending
  
  // Extract city/location for card preview & normalize spelling
  const rawLoc = request.pickup_address 
    ? (request.pickup_address.split(',').slice(-2)[0]?.trim() || request.pickup_address.split(',')[0]?.trim()) 
    : 'Gujarat'
  const locationLabel = rawLoc.replace(/Gujrat/gi, 'Gujarat')

  const displayName = request.user_name || 'Citizen Seller'
  const targetCompany = request.company_name || 'Verified Recycler'

  return (
    <div className="group relative rounded-3xl bg-slate-900/80 backdrop-blur-xl border border-white/15 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.4)] hover:shadow-[0_15px_40px_rgba(34,197,94,0.2)] hover:-translate-y-1 hover:border-emerald-500/40 transition-all duration-300 flex flex-col justify-between overflow-hidden">
      
      {/* Subtle Ambient Background Gradient */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none group-hover:bg-emerald-500/10 transition-all duration-500" />

      {/* Header: Citizen User Info + Status Badge */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          {/* Avatar / Logo */}
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500/30 to-cyan-500/30 border border-emerald-500/40 text-emerald-300 font-extrabold flex items-center justify-center text-base shadow-inner shrink-0 group-hover:scale-105 transition-transform duration-300">
            {displayName[0]}
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="text-sm font-bold text-white tracking-tight truncate group-hover:text-emerald-400 transition-colors">
                {displayName}
              </h3>
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[9px] font-semibold shrink-0">
                <ShieldCheck className="w-3 h-3 fill-emerald-400/20" /> Seller
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate flex items-center gap-1">
              <span className="font-mono text-cyan-400 font-bold">#{request.id.slice(0, 8).toUpperCase()}</span>
              <span>•</span>
              <span className="truncate">{targetCompany}</span>
            </p>
          </div>
        </div>

        {/* Status Badge */}
        <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase font-mono flex items-center gap-1.5 shrink-0 ${statusInfo.badge}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
          {statusInfo.label}
        </div>
      </div>

      {/* Body Grid: Waste Type, Quantity, Price, Distance */}
      <div className="py-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        
        {/* Waste Type */}
        <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-0.5">
          <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">Waste Type</p>
          <p className="text-xs font-extrabold text-white truncate uppercase">
            {request.waste_category.replace(/_/g, ' ')}
          </p>
        </div>

        {/* Quantity */}
        <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-0.5">
          <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider flex items-center gap-1">
            <Scale className="w-3 h-3 text-cyan-400" /> Quantity
          </p>
          <p className="text-xs font-extrabold text-cyan-400 font-mono">
            {request.estimated_weight_ton} Ton
          </p>
        </div>

        {/* Est. Price */}
        <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-0.5">
          <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider flex items-center gap-1">
            <IndianRupee className="w-3 h-3 text-emerald-400" /> Price
          </p>
          <p className="text-xs font-extrabold text-emerald-400 font-mono">
            ₹{request.total_estimated_earnings ? Number(request.total_estimated_earnings).toLocaleString('en-IN') : (request.estimated_weight_ton * request.price_per_ton)}
          </p>
        </div>

        {/* Location */}
        <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-0.5">
          <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider flex items-center gap-1">
            <Navigation className="w-3 h-3 text-blue-400" /> Location
          </p>
          <p className="text-xs font-bold text-slate-200 truncate" title={locationLabel}>
            {locationLabel}
          </p>
        </div>

      </div>

      {/* Address & Date Pill */}
      <div className="mb-4 text-[11px] text-slate-300 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/10">
        <span className="flex items-center gap-1.5 truncate">
          <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="truncate">{request.pickup_address}</span>
        </span>
        <span className="flex items-center gap-1 text-[10px] font-mono text-slate-400 shrink-0">
          <Clock className="w-3 h-3 text-amber-400 shrink-0" />
          {request.scheduled_pickup_date || request.pickup_date}
        </span>
      </div>

      {/* Button Action Matrix as Specified in Requirements */}
      <div className="space-y-2 pt-2 border-t border-white/10">
        
        {/* Row 1: Action Buttons (Accept / Reject / Schedule / Next Stage) */}
        {request.status === 'pending' && (
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onAction(request, 'accept')}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 text-slate-950 font-extrabold text-xs shadow-[0_4px_20px_rgba(34,197,94,0.4)] hover:scale-[1.02] active:scale-95 transition-all duration-300 flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4 text-slate-950 stroke-[3]" /> Accept
            </button>
            <button
              onClick={() => onAction(request, 'reject')}
              className="w-full py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 font-bold text-xs hover:scale-[1.02] active:scale-95 transition-all duration-300 flex items-center justify-center gap-1.5"
            >
              <X className="w-4 h-4 stroke-[3]" /> Reject
            </button>
          </div>
        )}

        {request.status === 'accepted' && (
          <button
            onClick={() => onAction(request, 'schedule')}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 text-slate-950 font-bold text-xs shadow-[0_4px_15px_rgba(59,130,246,0.3)] hover:scale-[1.01] active:scale-95 transition-all duration-300 flex items-center justify-center gap-1.5"
          >
            <Calendar className="w-3.5 h-3.5" /> Schedule Pickup
          </button>
        )}

        {request.status === 'pickup_scheduled' && (
          <button
            onClick={() => onAction(request, 'on_the_way')}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-bold text-xs shadow-[0_4px_15px_rgba(168,85,247,0.3)] hover:scale-[1.01] active:scale-95 transition-all duration-300 flex items-center justify-center gap-1.5"
          >
            <Truck className="w-3.5 h-3.5" /> Mark On The Way
          </button>
        )}

        {request.status === 'on_the_way' && (
          <button
            onClick={() => onAction(request, 'collect')}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 text-slate-950 font-bold text-xs shadow-[0_4px_15px_rgba(20,184,166,0.3)] hover:scale-[1.01] active:scale-95 transition-all duration-300 flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Mark Collected
          </button>
        )}

        {request.status === 'collected' && (
          <button
            onClick={() => onAction(request, 'complete')}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-bold text-xs shadow-[0_4px_15px_rgba(34,197,94,0.35)] hover:scale-[1.01] active:scale-95 transition-all duration-300 flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Complete & Pay
          </button>
        )}

        {/* Row 2: Actions - View Full Details + Open Live Chat */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onViewDetails?.(request)}
            className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 hover:text-white font-bold text-xs transition-all duration-300 flex items-center justify-center gap-1.5 shadow cursor-pointer"
          >
            <Eye className="w-4 h-4 text-cyan-400" />
            <span>View Details</span>
          </button>
          
          <button
            onClick={() => onOpenChat(request)}
            className="w-full py-2.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 hover:text-white font-bold text-xs transition-all duration-300 flex items-center justify-center gap-1.5 shadow cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-cyan-400" />
            <span>Open Chat</span>
          </button>
        </div>

      </div>

    </div>
  )
}
