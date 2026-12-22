'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  X, 
  User, 
  Phone, 
  Mail, 
  MapPin, 
  Calendar, 
  Clock, 
  Scale, 
  IndianRupee, 
  ShieldCheck, 
  Truck, 
  MessageSquare,
  Copy,
  ExternalLink,
  CheckCircle2,
  FileText,
  AlertCircle,
  Check,
  Eye
} from 'lucide-react'
import toast from 'react-hot-toast'
import { PickupRequestItem } from '@/lib/api/company'

interface CompanyRequestDetailsModalProps {
  isOpen: boolean
  onClose: () => void
  request: PickupRequestItem | null
  onAction?: (req: PickupRequestItem, action: string) => void
  onOpenChat: (req: PickupRequestItem) => void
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

export default function CompanyRequestDetailsModal({
  isOpen,
  onClose,
  request,
  onAction,
  onOpenChat,
}: CompanyRequestDetailsModalProps) {
  const [mounted, setMounted] = useState(false)
  const [copiedAddress, setCopiedAddress] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [isOpen])

  if (!isOpen || !request || !mounted) return null

  const statusInfo = STATUS_STYLES[request.status] || STATUS_STYLES.pending
  const userPhone = request.user_phone || '+91 98765 43210'
  const userEmail = request.user_email || 'citizen.seller@gmail.com'
  const userName = request.user_name || 'Citizen Seller'

  const handleCopyAddress = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(request.pickup_address)
      setCopiedAddress(true)
      toast.success('Full address copied to clipboard! 📋')
      setTimeout(() => setCopiedAddress(false), 3000)
    }
  }

  const handleOpenGoogleMaps = () => {
    const query = encodeURIComponent(request.pickup_address)
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank')
  }

  return createPortal(
    <AnimatePresence>
      <div 
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in font-poppins" 
        onClick={onClose}
      >
        <motion.div
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="glass-panel rounded-3xl p-6 sm:p-8 border border-cyan-500/40 w-full max-w-2xl space-y-6 bg-[#0b1220] shadow-2xl relative max-h-[calc(100vh-2rem)] overflow-y-auto custom-scrollbar my-auto text-slate-100"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-extrabold text-white">Waste Request Full Details</h3>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase font-mono flex items-center gap-1.5 ${statusInfo.badge}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
                    {statusInfo.label}
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  Request ID: <span className="text-cyan-400 font-bold">#{request.id.slice(0, 12).toUpperCase()}</span> • {request.created_at || 'Recently Created'}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Section 1: Citizen / Seller Profile */}
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Citizen / Seller Profile</span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold">
                <ShieldCheck className="w-3 h-3 text-emerald-400" /> Verified Seller
              </span>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-sm shrink-0">
                  {userName[0]}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">Name</p>
                  <p className="text-xs font-bold text-white truncate">{userName}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5">
                <Phone className="w-4 h-4 text-cyan-400 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">Phone Number</p>
                  <a href={`tel:${userPhone}`} className="text-xs font-mono font-bold text-cyan-300 hover:underline truncate block">
                    {userPhone}
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5">
                <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">Email Address</p>
                  <p className="text-xs font-bold text-slate-200 truncate">{userEmail}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Complete Pickup Address & Navigation Actions */}
          <div className="p-4 rounded-2xl bg-cyan-500/5 border border-cyan-500/20 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-cyan-400 tracking-wider flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" /> Complete Pickup Address
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyAddress}
                  className="text-[10px] text-slate-300 hover:text-white bg-white/10 hover:bg-white/20 border border-white/10 px-2.5 py-1 rounded-xl flex items-center gap-1 transition-all cursor-pointer"
                >
                  {copiedAddress ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedAddress ? 'Copied' : 'Copy Address'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenGoogleMaps}
                  className="text-[10px] text-cyan-300 hover:text-white bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 px-2.5 py-1 rounded-xl flex items-center gap-1 transition-all cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Google Maps</span>
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900 border border-white/10">
              <p className="text-xs font-semibold text-white leading-relaxed select-all">
                {request.pickup_address}
              </p>
            </div>
          </div>

          {/* Section 3: Waste & Monetary Specifications */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
              <span className="text-[10px] uppercase font-semibold text-slate-400">Waste Material</span>
              <p className="font-extrabold text-white text-xs uppercase truncate">{request.waste_category.replace(/_/g, ' ')}</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
              <span className="text-[10px] uppercase font-semibold text-slate-400">Est. Quantity</span>
              <p className="font-extrabold font-mono text-cyan-400 text-xs">{request.estimated_weight_ton} Ton</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
              <span className="text-[10px] uppercase font-semibold text-slate-400">Rate / Ton</span>
              <p className="font-extrabold font-mono text-emerald-400 text-xs">₹{request.price_per_ton.toLocaleString('en-IN')}</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
              <span className="text-[10px] uppercase font-semibold text-slate-400">Total Payout</span>
              <p className="font-extrabold font-mono text-emerald-400 text-xs">
                ₹{request.total_estimated_earnings ? Number(request.total_estimated_earnings).toLocaleString('en-IN') : (request.estimated_weight_ton * request.price_per_ton).toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {/* Section 4: Preferred Date & Driver Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
              <span className="text-[10px] uppercase font-semibold text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3 text-amber-400" /> Preferred Pickup Date & Slot
              </span>
              <p className="font-semibold text-white">{request.scheduled_pickup_date || request.pickup_date || 'As soon as possible'}</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
              <span className="text-[10px] uppercase font-semibold text-slate-400">Special Driver Instructions</span>
              <p className="text-slate-300 italic">{request.notes || 'No special instructions provided.'}</p>
            </div>
          </div>

          {/* Scanned Image Preview if available */}
          {request.image_url && (
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 space-y-2">
              <span className="text-[10px] uppercase font-semibold text-slate-400">Scanned Waste Image</span>
              <div className="aspect-video max-h-48 rounded-xl overflow-hidden bg-slate-900 border border-white/10">
                <img src={request.image_url} alt="Scanned Waste" className="w-full h-full object-cover" />
              </div>
            </div>
          )}

          {/* Action CTAs */}
          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenChat(request)
              }}
              className="flex-1 py-3 rounded-2xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 text-cyan-400" /> Open Live Chat
            </button>

            <a
              href={`tel:${userPhone}`}
              className="flex-1 py-3 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold text-xs flex items-center justify-center gap-2 transition-all text-center cursor-pointer"
            >
              <Phone className="w-4 h-4 text-emerald-400" /> Call Seller ({userPhone})
            </a>

            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-semibold text-xs border border-white/10 cursor-pointer"
            >
              Close
            </button>
          </div>

        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  )
}
