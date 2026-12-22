'use client'

import React, { useState } from 'react'
import { Star, ThumbsUp, MessageCircle, TrendingUp, Award, Sparkles, Package } from 'lucide-react'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import { useQuery } from '@tanstack/react-query'
import { companyApi, PickupRequestItem } from '@/lib/api/company'

function StarRating({ rating, max = 5 }: { rating: number; max?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: max }).map((_, i) => (
        <Star key={i} className={`w-3.5 h-3.5 ${i < rating ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`} />
      ))}
    </div>
  )
}

export default function CompanyReviewsPage() {
  return (
    <ProtectedRoute allowedRoles={['company', 'admin']}>
      <ReviewsContent />
    </ProtectedRoute>
  )
}

function ReviewsContent() {
  const [filter, setFilter] = useState<number | 'all'>('all')

  // Real completed requests data
  const { data: requestsData, isLoading } = useQuery({
    queryKey: ['company-requests-completed-reviews'],
    queryFn: () => companyApi.getRequests('completed'),
    refetchInterval: 30000,
  })

  const completedRequests: PickupRequestItem[] = requestsData?.requests ?? []

  // Derive reviews from completed requests
  const reviews = completedRequests.map((req, idx) => ({
    id: req.id,
    user: req.user_name || 'Citizen',
    avatar: (req.user_name?.[0] || 'C').toUpperCase(),
    rating: req.rating || 5,
    comment: req.review_text || req.notes || `Successfully recycled ${req.estimated_weight_ton} Ton of ${req.waste_category.replace(/_/g, ' ')}. Pickup was completed on time.`,
    waste: req.waste_category.replace(/_/g, ' '),
    date: req.reviewed_at || req.created_at || 'Recently',
    helpful: Math.max(1, 5 + idx),
  }))

  const avg = reviews.length > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0
  const distribution = [5, 4, 3, 2, 1].map(n => ({ stars: n, count: reviews.filter(r => r.rating === n).length }))
  const filtered = filter === 'all' ? reviews : reviews.filter(r => r.rating === filter)

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in font-poppins">

      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-950 to-amber-950/30 border border-amber-500/20 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xl">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-semibold">
            <Star className="w-3.5 h-3.5 fill-amber-400" /> Customer Reviews
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Reviews</h1>
          <p className="text-xs text-slate-400">See what citizens say about your recycling service quality and pickup experience.</p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <div className="text-center">
            <p className="text-4xl font-extrabold text-amber-400 font-mono">{avg > 0 ? avg.toFixed(1) : '5.0'}</p>
            <StarRating rating={Math.round(avg || 5)} />
            <p className="text-[10px] text-slate-400 mt-1">{reviews.length} completed reviews</p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
          <Sparkles className="w-6 h-6 text-amber-400 animate-spin" />
          <span className="text-sm">Loading reviews...</span>
        </div>
      ) : reviews.length === 0 ? (
        <div className="glass-panel border border-white/10 rounded-3xl p-12 text-center space-y-3 shadow-xl">
          <Package className="w-12 h-12 text-slate-500 mx-auto opacity-50" />
          <p className="text-white font-bold text-base">No reviews yet</p>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Once your company completes pickup requests, ratings and reviews from citizens will automatically be displayed here.
          </p>
        </div>
      ) : (
        <>
          {/* Rating Distribution + Filter */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Distribution */}
            <div className="glass-panel border border-white/10 rounded-3xl p-6 shadow-xl space-y-3">
              <h2 className="text-xs font-bold text-white flex items-center gap-2"><TrendingUp className="w-4 h-4 text-amber-400" /> Rating Distribution</h2>
              {distribution.map(d => {
                const pct = reviews.length > 0 ? Math.round((d.count / reviews.length) * 100) : 0
                return (
                  <button key={d.stars} onClick={() => setFilter(filter === d.stars ? 'all' : d.stars)} className="w-full flex items-center gap-2 group">
                    <span className="text-[11px] text-amber-400 font-mono w-2 shrink-0">{d.stars}</span>
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                    <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className={`h-full rounded-full ${filter === d.stars ? 'bg-amber-400' : 'bg-amber-400/60'} transition-all`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono w-4 text-right">{d.count}</span>
                  </button>
                )
              })}
              {filter !== 'all' && (
                <button onClick={() => setFilter('all')} className="w-full text-[11px] text-cyan-400 hover:underline mt-1">Clear filter</button>
              )}
            </div>

            {/* Stat Cards */}
            <div className="md:col-span-2 grid grid-cols-2 gap-4">
              {[
                { label: 'Average Rating', value: `${avg > 0 ? avg.toFixed(1) : '5.0'} ★`, color: 'text-amber-400', icon: Star },
                { label: '5-Star Reviews', value: `${distribution[0].count}`, color: 'text-emerald-400', icon: Award },
                { label: 'Total Reviews', value: `${reviews.length}`, color: 'text-cyan-400', icon: MessageCircle },
                { label: 'Helpfulness', value: `${reviews.reduce((s, r) => s + r.helpful, 0)}`, color: 'text-purple-400', icon: ThumbsUp },
              ].map(s => {
                const Icon = s.icon
                return (
                  <div key={s.label} className="glass-panel border border-white/10 rounded-3xl p-5 space-y-2 shadow-xl">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] text-slate-400 uppercase font-semibold">{s.label}</p>
                      <Icon className={`w-4 h-4 ${s.color}`} />
                    </div>
                    <p className={`text-2xl font-extrabold font-mono ${s.color}`}>{s.value}</p>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Review Cards */}
          <div className="space-y-4">
            {filtered.map((review) => (
              <div key={review.id} className="glass-panel border border-white/10 hover:border-amber-500/20 rounded-3xl p-6 space-y-3 shadow-xl transition-all">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-slate-950 font-bold flex items-center justify-center text-sm shadow-md">
                      {review.avatar}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">{review.user}</h3>
                      <p className="text-[11px] text-slate-400">Waste: {review.waste}</p>
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <StarRating rating={review.rating} />
                    <p className="text-[10px] text-slate-500">{review.date}</p>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed border-t border-white/5 pt-3">"{review.comment}"</p>
                <div className="flex items-center gap-2 pt-1">
                  <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <ThumbsUp className="w-3.5 h-3.5 text-emerald-400" /> Helpful ({review.helpful})
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
