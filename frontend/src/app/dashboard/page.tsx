'use client'

import React, { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import dynamic from 'next/dynamic'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { 
  BarChart3, 
  Leaf, 
  Recycle, 
  Award, 
  Download, 
  Sparkles, 
  CheckCircle2, 
  Zap, 
  ArrowUpRight,
  Activity,
  Truck,
  MessageSquare,
  Clock,
  Check,
  Building2,
  MapPin,
  Calendar,
  Star,
  X
} from 'lucide-react'
import toast from 'react-hot-toast'
import api, { downloadCsvReport } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { UserDashboardMetrics } from '@/types'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import { requirementApi } from '@/lib/api/requirement'
import { PickupRequestItem } from '@/lib/api/company'
import AnimatedCounter from '@/components/ui/AnimatedCounter'
import SubmitClusterPickupModal from '@/components/cluster/SubmitClusterPickupModal'
import CitizenClusterProgressWidget from '@/components/cluster/CitizenClusterProgressWidget'
import { Layers } from 'lucide-react'

// Dynamic imports for heavy chart components and drawer
const WastePieChart = dynamic(
  () => import('@/components/charts/WasteChart').then((mod) => mod.WastePieChart),
  { ssr: false, loading: () => <div className="h-64 flex items-center justify-center text-slate-400 text-xs">Loading chart...</div> }
)
const WasteTrendChart = dynamic(
  () => import('@/components/charts/WasteChart').then((mod) => mod.WasteTrendChart),
  { ssr: false, loading: () => <div className="h-64 flex items-center justify-center text-slate-400 text-xs">Loading trend...</div> }
)
const ChatDrawer = dynamic(
  () => import('@/components/chat/ChatDrawer'),
  { ssr: false }
)

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <DashboardPageContent />
    </ProtectedRoute>
  )
}

function DashboardPageContent() {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [chatOpen, setChatOpen] = useState(false)
  const [selectedChatRequest, setSelectedChatRequest] = useState<PickupRequestItem | null>(null)
  const [clusterModalOpen, setClusterModalOpen] = useState(false)

  // Review Modal state
  const [reviewModalOpen, setReviewModalOpen] = useState(false)
  const [reviewingPickup, setReviewingPickup] = useState<any>(null)
  const [selectedRating, setSelectedRating] = useState(5)
  const [hoverRating, setHoverRating] = useState(0)
  const [reviewText, setReviewText] = useState('')
  const [isSubmittingReview, setIsSubmittingReview] = useState(false)

  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (reviewModalOpen) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [reviewModalOpen])

  const handleOpenReviewModal = (pickup: any) => {
    setReviewingPickup(pickup)
    setSelectedRating(pickup.rating || 5)
    setReviewText(pickup.review_text || '')
    setReviewModalOpen(true)
  }

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reviewingPickup) return
    setIsSubmittingReview(true)
    try {
      await requirementApi.submitReview(reviewingPickup.id, selectedRating, reviewText)
      toast.success('Review submitted successfully! Recycler rating updated.')
      setReviewModalOpen(false)
      queryClient.invalidateQueries({ queryKey: ['my-pickups'] })
    } catch {
      toast.error('Failed to submit review')
    } finally {
      setIsSubmittingReview(false)
    }
  }

  // Fetch real-time user-isolated dashboard metrics
  const { data: dashboard } = useQuery<UserDashboardMetrics>({
    queryKey: ['user-dashboard'],
    queryFn: async () => {
      const res = await api.get('/analytics/user-dashboard')
      return res.data
    },
  })

  // Fetch waste category breakdown
  const { data: categoriesData } = useQuery({
    queryKey: ['waste-categories'],
    queryFn: async () => {
      const res = await api.get('/analytics/waste-by-category?days=30')
      return res.data
    },
  })

  // Fetch trends
  const { data: trendsData } = useQuery({
    queryKey: ['waste-trends'],
    queryFn: async () => {
      const res = await api.get('/analytics/trends?period=daily&days=30')
      return res.data
    },
  })

  // Fetch user's waste sell pickup requests
  const { data: pickupRequestsData } = useQuery({
    queryKey: ['my-pickups'],
    queryFn: () => requirementApi.getUserPickups(),
  })

  const handleExportPdf = async () => {
    try {
      const res = await api.get('/user/report/pdf', { responseType: 'blob' })
      const blob = new Blob([res.data], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'ecovision_sustainability_impact_report.pdf'
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Sustainability Impact PDF Report downloaded!')
    } catch {
      toast.error('Failed to download PDF report')
    }
  }

  const handleExportCsv = async () => {
    try {
      await downloadCsvReport('/user/report/csv', 'ecovision_report.csv')
      toast.success('CSV Report downloaded!')
    } catch {
      toast.error('Failed to download CSV report')
    }
  }

  const pieChartData = useMemo(() => (categoriesData?.data || []).map((item: any) => ({
    category: item.category,
    count: item.count,
  })), [categoriesData])

  const trendChartData = useMemo(() => (trendsData?.data || []).map((item: any) => ({
    period: item.period,
    total: item.total,
    recyclable: item.total,
    co2_saved: item.co2_saved,
  })), [trendsData])

  const statusSteps = ['pending', 'accepted', 'pickup_scheduled', 'on_the_way', 'collected', 'completed']

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in font-poppins">
      
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-poppins font-semibold mb-2">
            <BarChart3 className="w-3.5 h-3.5" /> Isolated SaaS Real-Time Dashboard
          </span>
          <h1 className="text-3xl sm:text-4xl font-poppins font-extrabold text-white tracking-tight">
            Waste Trends & Circular Impact
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Real-time telemetry on your personal AI waste detection throughput, greenhouse gas offsets, and live pickup request status.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button onClick={handleExportPdf} className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-500 hover:opacity-95 text-slate-950 font-bold text-xs flex items-center gap-2 transition-all shadow-lg shadow-emerald-500/20">
            <Download className="w-4 h-4" /> Download PDF Report
          </button>
          <button onClick={handleExportCsv} className="btn-glass text-xs !py-2.5 flex items-center gap-2">
            <Download className="w-4 h-4 text-emerald-400" /> Export CSV
          </button>
        </div>
      </div>

      {/* KPI Stats Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        
        <div className="p-6 rounded-3xl glass-card relative overflow-hidden group hover:border-emerald-500/40 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">Total Items Classified</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Recycle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-poppins font-extrabold text-white font-mono">
            <AnimatedCounter value={dashboard?.total_scans ?? user?.total_detections ?? 0} />
          </div>
          <div className="flex items-center gap-1 text-emerald-400 text-xs mt-2 font-medium">
            <ArrowUpRight className="w-3.5 h-3.5" /> <AnimatedCounter value={dashboard?.today_scans ?? 0} /> scans today
          </div>
        </div>

        <div className="p-6 rounded-3xl glass-card relative overflow-hidden group hover:border-cyan-500/40 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">CO₂ Avoided</span>
            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
              <Leaf className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-poppins font-extrabold text-white font-mono">
            <AnimatedCounter value={dashboard?.total_co2_saved_ton ?? user?.total_co2_saved ?? 0} decimals={3} suffix=" MT" />
          </div>
          <div className="flex items-center gap-1 text-cyan-400 text-xs mt-2 font-medium">
            <ArrowUpRight className="w-3.5 h-3.5" /> Eco Score: <AnimatedCounter value={dashboard?.eco_score ?? user?.eco_score ?? 0} />
          </div>
        </div>

        <div className="p-6 rounded-3xl glass-card relative overflow-hidden group hover:border-amber-500/40 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">AI Accuracy</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-poppins font-extrabold text-white font-mono">
            <AnimatedCounter value={dashboard?.ai_accuracy ?? 98.4} decimals={1} suffix="%" />
          </div>
          <div className="flex items-center gap-1 text-amber-400 text-xs mt-2 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" /> YOLOv8 Neural Model
          </div>
        </div>

        <div className="p-6 rounded-3xl glass-card relative overflow-hidden group hover:border-emerald-500/40 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">Green Points</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-poppins font-extrabold text-white font-mono">
            <AnimatedCounter value={dashboard?.total_green_points ?? user?.green_points ?? 0} suffix=" pts" />
          </div>
          <div className="flex items-center gap-1 text-emerald-400 text-xs mt-2 font-medium">
            <Sparkles className="w-3.5 h-3.5" /> {dashboard?.badges?.length || user?.badges?.length || 0} Badges Unlocked
          </div>
        </div>

      </div>

      {/* AREA CLUSTER AGGREGATION BANNER */}
      <div className="bg-gradient-to-r from-emerald-950/80 via-slate-900 to-cyan-950/80 border border-emerald-500/40 p-5 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-start gap-4">
          <div className="p-3.5 bg-emerald-500/20 text-emerald-400 rounded-2xl border border-emerald-500/40 shrink-0">
            <Layers className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-wider bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                Community Aggregation Scheme
              </span>
              <span className="text-xs bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-bold">
                Small Household Waste (2kg - 20kg)
              </span>
            </div>
            <h3 className="text-lg font-extrabold text-white mt-1">Submit Small Waste to Area Pickup Cluster</h3>
            <p className="text-xs text-slate-400 mt-0.5 max-w-xl">
              Don't wait for large quantities. Submit 2 kg - 15 kg household waste. Your request automatically joins your locality's cluster and dispatches when area reaches 30 kg target!
            </p>
          </div>
        </div>

        <button
          onClick={() => setClusterModalOpen(true)}
          className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 transition-all hover:from-emerald-400 hover:to-teal-400 shadow-lg shadow-emerald-500/20 shrink-0 whitespace-nowrap"
        >
          <Layers className="w-4 h-4" />
          Join Area Cluster (2kg - 20kg)
        </button>
      </div>

      {/* LIVE WASTE PICKUP REQUEST TRACKER & CHAT SYSTEM */}
      <div className="p-6 rounded-3xl glass-panel border border-emerald-500/30 space-y-5 shadow-2xl bg-gradient-to-b from-slate-900 to-slate-950">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider block">REAL-TIME STATUS TRACKER</span>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Truck className="w-5 h-5 text-emerald-400" /> Waste Pickup Sell Requests
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setClusterModalOpen(true)}
              className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/30 hover:bg-emerald-500/20 flex items-center gap-1"
            >
              <Layers className="w-3 h-3" /> + Submit Area Request
            </button>
            <span className="text-xs font-bold text-cyan-400 bg-cyan-500/10 px-3 py-1 rounded-full border border-cyan-500/30">
              {pickupRequestsData?.pickups?.length || 0} Requests Logged
            </span>
          </div>
        </div>

        {pickupRequestsData?.pickups && pickupRequestsData.pickups.length > 0 ? (
          <div className="space-y-4">
            {pickupRequestsData.pickups.map((p: any) => {
              const currentStepIdx = statusSteps.indexOf(p.status)

              return (
                <div key={p.id} className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">{p.company_name}</h4>
                        <p className="text-[11px] text-slate-400">{p.waste_category.replace('_', ' ').toUpperCase()} • {p.estimated_weight_ton} Ton • <span className="text-emerald-400 font-bold">₹{p.total_estimated_earnings} INR</span></p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => {
                          setSelectedChatRequest(p)
                          setChatOpen(true)
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 transition-all"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Chat with Buyer</span>
                      </button>
                    </div>
                  </div>

                  {/* Citizen Area Cluster Progress Tracker Widget */}
                  <CitizenClusterProgressWidget pickupId={p.id} />

                  {/* Completed Summary Banner OR Status Progress Stepper */}
                  {p.status === 'completed' ? (
                    <div className="pt-2 border-t border-emerald-500/20 flex flex-col sm:flex-row items-center justify-between gap-3 bg-emerald-950/20 p-3.5 rounded-2xl border border-emerald-500/30">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/40">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-emerald-300">Transaction Completed & Funds Dispatched</span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold">
                              +250 Eco Points
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            Collected & Verified on {p.completed_at || p.created_at || 'Recently'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                        {p.rating ? (
                          <span className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold flex items-center gap-1">
                            <Star className="w-3.5 h-3.5 fill-amber-400" /> {Number(p.rating).toFixed(1)} ★ Rated
                          </span>
                        ) : (
                          <button
                            onClick={() => handleOpenReviewModal(p)}
                            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold text-xs flex items-center gap-1.5 hover:opacity-90 shadow-md shadow-amber-500/20 transition-all"
                          >
                            <Star className="w-3.5 h-3.5 fill-slate-950" />
                            <span>Rate & Review</span>
                          </button>
                        )}

                        <button
                          onClick={async () => {
                            try {
                              const res = await api.get(`/user/report/pickup-pdf/${p.id}`, { responseType: 'blob' })
                              const blob = new Blob([res.data], { type: 'application/pdf' })
                              const url = window.URL.createObjectURL(blob)
                              const a = document.createElement('a')
                              a.href = url
                              a.download = `Pickup_Certificate_${p.id.slice(0, 8)}.pdf`
                              document.body.appendChild(a)
                              a.click()
                              a.remove()
                              window.URL.revokeObjectURL(url)
                              toast.success('Pickup Transaction Certificate PDF downloaded!')
                            } catch {
                              toast.error('Failed to download pickup certificate')
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 transition-all"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Certificate PDF</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2">
                      <div className="grid grid-cols-6 gap-1 text-center">
                        {statusSteps.map((step, idx) => {
                          const isDone = currentStepIdx >= idx
                          const isCurrent = currentStepIdx === idx

                          const stageTimestampMap: Record<string, string | undefined> = {
                            pending: p.created_at,
                            accepted: p.accepted_at,
                            pickup_scheduled: p.scheduled_at,
                            on_the_way: p.on_the_way_at,
                            collected: p.collected_at,
                            completed: p.completed_at,
                          }
                          const stageTime = stageTimestampMap[step]

                          return (
                            <div key={step} className="space-y-1">
                              <div className={`h-1.5 rounded-full transition-all ${
                                isCurrent ? 'bg-emerald-400 shadow-[0_0_10px_#22c55e] animate-pulse' : isDone ? 'bg-emerald-500' : 'bg-white/10'
                              }`} />
                              <span className={`text-[9px] uppercase font-mono font-bold block truncate ${
                                isCurrent ? 'text-emerald-400' : isDone ? 'text-white' : 'text-slate-500'
                              }`}>
                                {step.replace(/_/g, ' ')}
                              </span>
                              {stageTime && (
                                <span className="text-[8px] font-mono text-slate-400 block truncate">
                                  {stageTime.split(' ')[1] || stageTime}
                                </span>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <div className="py-6 text-center text-slate-400 text-xs">
            No pickup requests submitted yet. Go to <a href="/detect" className="text-emerald-400 hover:underline font-bold">Live Scan</a> to match verified buyers!
          </div>
        )}
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Waste Segregation Donut Chart */}
        <div className="lg:col-span-5 p-6 rounded-3xl glass-panel border border-white/15 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div>
              <h3 className="text-sm font-poppins font-bold text-white">Waste Category Distribution</h3>
              <p className="text-[11px] text-slate-400">Personal classification breakdown</p>
            </div>
          </div>
          {pieChartData.length > 0 ? (
            <WastePieChart data={pieChartData} />
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-xs">No scan data yet. Scan items to populate charts!</div>
          )}
        </div>

        {/* Daily Segregation Trend Chart */}
        <div className="lg:col-span-7 p-6 rounded-3xl glass-panel border border-white/15 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div>
              <h3 className="text-sm font-poppins font-bold text-white">Daily Segregation Trend</h3>
              <p className="text-[11px] text-slate-400">Scan throughput over time</p>
            </div>
          </div>
          {trendChartData.length > 0 ? (
            <WasteTrendChart data={trendChartData} />
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-xs">No trend history recorded yet.</div>
          )}
        </div>

      </div>

      {/* CHAT DRAWER */}
      {chatOpen && (
        <ChatDrawer
          isOpen={chatOpen}
          onClose={() => setChatOpen(false)}
          request={selectedChatRequest}
        />
      )}

      {/* RATE & REVIEW MODAL */}
      {mounted && reviewModalOpen && reviewingPickup && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in" onClick={() => setReviewModalOpen(false)}>
          <div className="w-full max-w-md p-6 rounded-3xl glass-panel border border-amber-500/30 bg-gradient-to-b from-slate-900 via-slate-950 to-amber-950/30 shadow-2xl space-y-5 max-h-[calc(100vh-2rem)] overflow-y-auto my-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                <h3 className="text-base font-bold text-white">Rate Recycler Experience</h3>
              </div>
              <button
                onClick={() => setReviewModalOpen(false)}
                className="p-1 rounded-xl text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div className="text-center space-y-1">
                <p className="text-sm font-bold text-white">{reviewingPickup.company_name}</p>
                <p className="text-xs text-slate-400">Recycled {reviewingPickup.estimated_weight_ton} Ton of {reviewingPickup.waste_category.replace(/_/g, ' ')}</p>
              </div>

              {/* Star Rating Select */}
              <div className="flex items-center justify-center gap-2 py-3 border-y border-white/10">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = (hoverRating || selectedRating) >= star
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setSelectedRating(star)}
                      className="p-1 transition-transform hover:scale-125 focus:outline-none"
                    >
                      <Star className={`w-8 h-8 ${active ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`} />
                    </button>
                  )
                })}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Your Review & Feedback (Optional)</label>
                <textarea
                  rows={3}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share details about pickup speed, driver behavior, and payout experience..."
                  className="w-full bg-white/5 border border-white/10 rounded-2xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20 hover:opacity-95 transition-all"
                >
                  {isSubmittingReview ? 'Submitting...' : 'Submit Rating & Review'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Submit Cluster Pickup Modal */}
      <SubmitClusterPickupModal
        isOpen={clusterModalOpen}
        onClose={() => setClusterModalOpen(false)}
        defaultAddress={user?.city ? `${user.city}, India` : ''}
      />
    </div>
  )
}
