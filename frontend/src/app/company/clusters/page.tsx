'use client'

import React, { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Layers,
  Truck,
  Scale,
  MapPin,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Sparkles,
  Sliders,
  Users,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Search,
  Zap,
  Phone,
  Calendar,
  Send,
  X,
  Fuel,
  Leaf
} from 'lucide-react'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import { clusterApi, PickupClusterItem } from '@/lib/api/cluster'
import toast from 'react-hot-toast'
import { extractErrorMessage } from '@/lib/api'

export default function CompanyClustersPage() {
  return (
    <ProtectedRoute allowedRoles={['company', 'admin', 'user']}>
      <CompanyClustersContent />
    </ProtectedRoute>
  )
}

function CompanyClustersContent() {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<'all' | 'threshold_reached' | 'accumulating' | 'dispatched'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedClusterId, setExpandedClusterId] = useState<string | null>(null)

  // Dispatch Modal state
  const [selectedClusterForDispatch, setSelectedClusterForDispatch] = useState<PickupClusterItem | null>(null)
  const [driverName, setDriverName] = useState('')
  const [driverPhone, setDriverPhone] = useState('')
  const [dispatchError, setDispatchError] = useState('')

  // Global Threshold setting state
  const [targetThreshold, setTargetThreshold] = useState(30)
  const [updatingThreshold, setUpdatingThreshold] = useState(false)
  const [thresholdMsg, setThresholdMsg] = useState('')

  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (selectedClusterForDispatch) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [selectedClusterForDispatch])

  // ── Fetch Clusters Data ──────────────────────────────────────────────────
  const { data: clustersData, isLoading, refetch } = useQuery({
    queryKey: ['company-clusters', activeTab, searchQuery],
    queryFn: () => clusterApi.getClusters(activeTab, searchQuery),
    refetchInterval: 3000,
  })

  const clusters = useMemo(() => clustersData?.clusters || [], [clustersData])

  // ── Cluster Action Mutation ─────────────────────────────────────────────
  const actionMutation = useMutation({
    mutationFn: async ({ clusterId, action }: { clusterId: string; action: 'on_the_way' | 'collect' | 'complete' | 'cancel' }) => {
      return clusterApi.executeClusterAction(clusterId, action)
    },
    onSuccess: (data: any, variables) => {
      queryClient.invalidateQueries({ queryKey: ['company-clusters'] })
      queryClient.invalidateQueries({ queryKey: ['user-pickups'] })
      queryClient.invalidateQueries({ queryKey: ['citizen-cluster-progress'] })
      queryClient.invalidateQueries({ queryKey: ['user-dashboard'] })
      toast.success(data?.message || `Successfully updated cluster stage to ${variables.action.replace('_', ' ')}!`)
    },
    onError: (err: any) => {
      toast.error(extractErrorMessage(err, 'Failed to update cluster stage.'))
    }
  })

  // ── Dispatch Mutation ────────────────────────────────────────────────────
  const dispatchMutation = useMutation({
    mutationFn: async () => {
      if (!selectedClusterForDispatch) return
      if (!driverName.trim() || !driverPhone.trim()) {
        throw new Error('Please fill in both driver name and contact phone number.')
      }
      return clusterApi.dispatchDriver(selectedClusterForDispatch.id, {
        driver_name: driverName,
        driver_phone: driverPhone,
        scheduled_date: new Date().toISOString().split('T')[0] + ' 10:00 AM'
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['company-clusters'] })
      setSelectedClusterForDispatch(null)
      setDriverName('')
      setDriverPhone('')
      setDispatchError('')
    },
    onError: (err: any) => {
      setDispatchError(err?.response?.data?.detail || err.message || 'Dispatch failed')
    }
  })

  // ── Update Threshold Handler ─────────────────────────────────────────────
  const handleUpdateThreshold = async (newVal: number) => {
    setTargetThreshold(newVal)
    setUpdatingThreshold(true)
    try {
      await clusterApi.updateThreshold({ target_threshold_kg: newVal })
      setThresholdMsg(`Target threshold set to ${newVal} kg!`)
      queryClient.invalidateQueries({ queryKey: ['company-clusters'] })
      setTimeout(() => setThresholdMsg(''), 4000)
    } catch {
      setThresholdMsg('Failed to update threshold.')
    } finally {
      setUpdatingThreshold(false)
    }
  }

  // Analytics metrics
  const totalWeightCollected = useMemo(() => {
    return clusters.reduce((acc, c) => acc + c.accumulated_weight_kg, 0)
  }, [clusters])

  const totalTripsSaved = useMemo(() => {
    const totalReqs = clusters.reduce((acc, c) => acc + c.request_count, 0)
    const clusterCount = clusters.length
    return Math.max(0, totalReqs - clusterCount)
  }, [clusters])

  const readyToDispatchCount = useMemo(() => {
    return clusters.filter(c => c.status === 'threshold_reached').length
  }, [clusters])

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8 space-y-8">
      
      {/* ── Header ────────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm mb-1 uppercase tracking-wider">
            <Layers className="w-4 h-4 animate-pulse" />
            <span>Smart Aggregation & Cluster Pickup System</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            Area Pickup Clusters
            <span className="text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-3 py-1 rounded-full font-medium">
              Live Threshold Engine
            </span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Group household requests by locality. Dispatch drivers only when area waste weight reaches the threshold.
          </p>
        </div>

        {/* Global Threshold Range Adjuster */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-col gap-2 min-w-[280px]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              Target Weight Threshold:
            </span>
            <span className="text-sm font-bold text-cyan-400 bg-cyan-950/60 border border-cyan-800 px-2 py-0.5 rounded-lg">
              {targetThreshold} kg
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500">20kg</span>
            <input
              type="range"
              min="20"
              max="50"
              step="5"
              value={targetThreshold}
              onChange={(e) => handleUpdateThreshold(Number(e.target.value))}
              disabled={updatingThreshold}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
            />
            <span className="text-xs text-slate-500">50kg</span>
          </div>

          {thresholdMsg && (
            <p className="text-xs text-emerald-400 animate-fade-in font-medium">{thresholdMsg}</p>
          )}
        </div>
      </div>

      {/* ── Metric Cards ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        <div className="bg-gradient-to-br from-slate-900 to-slate-900/60 border border-slate-800 rounded-2xl p-5 relative overflow-hidden group">
          <div className="absolute -right-4 -bottom-4 bg-emerald-500/10 w-24 h-24 rounded-full blur-xl group-hover:bg-emerald-500/20 transition-all" />
          <div className="flex items-center justify-between text-slate-400 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">Ready For Dispatch</span>
            <Zap className="w-5 h-5 text-amber-400" />
          </div>
          <div className="text-3xl font-extrabold text-white">{readyToDispatchCount} Areas</div>
          <p className="text-xs text-amber-400 mt-2 font-medium flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            Reached target threshold!
          </p>
        </div>

        <div className="bg-gradient-to-br from-slate-900 to-slate-900/60 border border-slate-800 rounded-2xl p-5 relative overflow-hidden group">
          <div className="flex items-center justify-between text-slate-400 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">Trips Saved</span>
            <Fuel className="w-5 h-5 text-cyan-400" />
          </div>
          <div className="text-3xl font-extrabold text-cyan-300">{totalTripsSaved} Trips</div>
          <p className="text-xs text-slate-400 mt-2">
            Logistics costs reduced by ~{Math.min(85, Math.round(totalTripsSaved * 15))}%
          </p>
        </div>

        <div className="bg-gradient-to-br from-slate-900 to-slate-900/60 border border-slate-800 rounded-2xl p-5 relative overflow-hidden group">
          <div className="flex items-center justify-between text-slate-400 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">Aggregated Weight</span>
            <Scale className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="text-3xl font-extrabold text-emerald-400">{totalWeightCollected.toFixed(1)} kg</div>
          <p className="text-xs text-slate-400 mt-2">Active payload across localities</p>
        </div>

        <div className="bg-gradient-to-br from-slate-900 to-slate-900/60 border border-slate-800 rounded-2xl p-5 relative overflow-hidden group">
          <div className="flex items-center justify-between text-slate-400 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">CO2 Emissions Saved</span>
            <Leaf className="w-5 h-5 text-teal-400" />
          </div>
          <div className="text-3xl font-extrabold text-teal-300">{(totalTripsSaved * 2.4).toFixed(1)} kg</div>
          <p className="text-xs text-teal-400 mt-2 font-medium">Eco-friendly batch routing</p>
        </div>

      </div>

      {/* ── Filters & Search ──────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 p-4 rounded-2xl">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {(['all', 'threshold_reached', 'accumulating', 'dispatched'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold capitalize whitespace-nowrap transition-all ${
                activeTab === tab
                  ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                  : 'bg-slate-800/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              {tab === 'all' && 'All Locality Clusters'}
              {tab === 'threshold_reached' && '🚀 Threshold Reached (Ready)'}
              {tab === 'accumulating' && '⏳ Accumulating'}
              {tab === 'dispatched' && '🚚 Dispatched Drivers'}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
          <input
            type="text"
            placeholder="Search locality / area..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* ── Clusters List ─────────────────────────────────────────────────── */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-400">
          <div className="w-8 h-8 border-4 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
          <p className="text-sm font-medium">Scanning area clusters & weight meters...</p>
        </div>
      ) : clusters.length === 0 ? (
        <div className="bg-slate-900/40 border border-dashed border-slate-800 rounded-2xl p-12 text-center space-y-4">
          <Layers className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-lg font-bold text-slate-300">No active clusters found</h3>
          <p className="text-slate-500 text-xs max-w-md mx-auto">
            When citizens place pickup requests in the same locality, they will automatically be aggregated here until reaching the {targetThreshold} kg target threshold.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {clusters.map((cluster) => {
            const isExpanded = expandedClusterId === cluster.id
            const isThresholdReached = cluster.status === 'threshold_reached'
            const isDispatched = ['dispatched', 'on_the_way', 'collected'].includes(cluster.status)
            const isCompleted = cluster.status === 'completed'

            return (
              <div
                key={cluster.id}
                className={`bg-slate-900/90 rounded-2xl border transition-all ${
                  isCompleted
                    ? 'border-emerald-500/40 bg-emerald-950/10'
                    : isThresholdReached
                    ? 'border-amber-500/60 shadow-lg shadow-amber-500/10'
                    : isDispatched
                    ? 'border-cyan-500/40'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                {/* Cluster Header Summary Card */}
                <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  
                  {/* Left: Locality Info */}
                  <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-2xl ${
                      isCompleted ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' :
                      isThresholdReached ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' :
                      isDispatched ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40' :
                      'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}>
                      <MapPin className="w-6 h-6" />
                    </div>

                    <div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <h3 className="text-lg font-bold text-white tracking-tight">{cluster.locality_name}</h3>
                        <span className="text-xs bg-slate-800 text-emerald-400 px-2.5 py-0.5 rounded-md font-semibold border border-slate-700">
                          {cluster.waste_category}
                        </span>
                        
                        {/* Status Badges */}
                        {isThresholdReached && (
                          <span className="text-xs bg-amber-500/20 text-amber-300 border border-amber-500/40 px-3 py-0.5 rounded-full font-bold animate-pulse flex items-center gap-1">
                            <Sparkles className="w-3 h-3" /> Threshold Reached!
                          </span>
                        )}
                        {cluster.status === 'on_the_way' && (
                          <span className="text-xs bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-3 py-0.5 rounded-full font-extrabold animate-pulse flex items-center gap-1">
                            <Truck className="w-3.5 h-3.5 text-cyan-400" /> Driver On The Way!
                          </span>
                        )}
                        {cluster.status === 'collected' && (
                          <span className="text-xs bg-amber-500/20 text-amber-300 border border-amber-500/40 px-3 py-0.5 rounded-full font-extrabold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> Batch Collected!
                          </span>
                        )}
                        {cluster.status === 'dispatched' && (
                          <span className="text-xs bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-3 py-0.5 rounded-full font-semibold flex items-center gap-1">
                            <Truck className="w-3 h-3" /> Driver Dispatched
                          </span>
                        )}
                        {isCompleted && (
                          <span className="text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-3 py-0.5 rounded-full font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Completed & Paid
                          </span>
                        )}
                        {cluster.status === 'accumulating' && (
                          <span className="text-xs bg-slate-800 text-slate-400 px-2.5 py-0.5 rounded-full font-medium">
                            Accumulating
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-4 text-xs text-slate-400 mt-2">
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-slate-500" />
                          {cluster.request_count} Household Requests
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-500" />
                          Created: {new Date(cluster.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Middle: Live Meter Gauge */}
                  <div className="flex-1 max-w-md space-y-2 bg-slate-950/60 p-4 rounded-xl border border-slate-800">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Scale className="w-3.5 h-3.5 text-emerald-400" />
                        Aggregated Payload:
                      </span>
                      <span className="text-emerald-400 font-bold">
                        {cluster.accumulated_weight_kg.toFixed(1)} / {cluster.target_threshold_kg} kg
                        <span className="text-slate-400 font-normal ml-1">({cluster.percentage_complete}%)</span>
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden p-0.5">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          cluster.percentage_complete >= 100
                            ? 'bg-gradient-to-r from-amber-500 to-emerald-400 shadow-lg shadow-emerald-500/50 animate-pulse'
                            : 'bg-gradient-to-r from-cyan-500 to-emerald-400'
                        }`}
                        style={{ width: `${Math.min(100, cluster.percentage_complete)}%` }}
                      />
                    </div>

                    <div className="text-[11px] text-slate-400 text-right">
                      {cluster.percentage_complete >= 100 ? (
                        <span className="text-amber-400 font-semibold">Target Met! Batch ready for pickup.</span>
                      ) : (
                        <span>{(cluster.target_threshold_kg - cluster.accumulated_weight_kg).toFixed(1)} kg more needed to trigger auto-dispatch</span>
                      )}
                    </div>
                  </div>

                  {/* Right: Stage Advancement Action Controls */}
                  <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2">
                    
                    {/* Stage 1 & 2: Dispatch Driver */}
                    {(isThresholdReached || cluster.status === 'accumulating') && (
                      <button
                        onClick={() => setSelectedClusterForDispatch(cluster)}
                        className="bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-extrabold px-4 py-2 rounded-xl text-xs hover:from-emerald-400 hover:to-teal-400 shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Truck className="w-4 h-4" />
                        {isThresholdReached ? 'Dispatch Driver (1-Click)' : 'Early Dispatch Driver'}
                      </button>
                    )}

                    {/* Stage 3, 4, 5: Dispatched -> On The Way / Collect / Complete */}
                    {isDispatched && (
                      <div className="flex flex-col items-end gap-1.5">
                        <div className="text-right flex items-center gap-2">
                          <span className="text-[11px] font-bold text-cyan-300 flex items-center gap-1">
                            <Truck className="w-3.5 h-3.5 text-cyan-400" />
                            {cluster.assigned_driver_name || 'Assigned Driver'} ({cluster.assigned_driver_phone || 'Driver Contact'})
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            onClick={() => actionMutation.mutate({ clusterId: cluster.id, action: 'on_the_way' })}
                            disabled={actionMutation.isPending}
                            className="bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-700/60 text-cyan-200 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1"
                          >
                            <span>🚚 Mark On The Way</span>
                          </button>
                          <button
                            onClick={() => actionMutation.mutate({ clusterId: cluster.id, action: 'collect' })}
                            disabled={actionMutation.isPending}
                            className="bg-amber-950/80 hover:bg-amber-900 border border-amber-700/60 text-amber-200 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1"
                          >
                            <span>📦 Mark Collected</span>
                          </button>
                          <button
                            onClick={() => actionMutation.mutate({ clusterId: cluster.id, action: 'complete' })}
                            disabled={actionMutation.isPending}
                            className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-3 py-1.5 rounded-lg text-[11px] shadow-md shadow-emerald-500/20 transition-all flex items-center gap-1"
                          >
                            <span>🎉 Complete Batch</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Stage 6: Completed */}
                    {cluster.status === 'completed' && (
                      <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Batch Completed & Paid
                      </span>
                    )}

                    <button
                      onClick={() => setExpandedClusterId(isExpanded ? null : cluster.id)}
                      className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-all"
                      title="View Household Requests"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>

                </div>

                {/* Expanded Household Requests Drawer */}
                {isExpanded && (
                  <div className="border-t border-slate-800/80 bg-slate-950/70 p-5 space-y-3">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-emerald-400" />
                      Bundled Household Requests ({cluster.requests.length})
                    </h4>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {cluster.requests.map((req, idx) => (
                        <div key={req.id} className="bg-slate-900 border border-slate-800/80 p-3.5 rounded-xl space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-white">Household #{idx + 1}</span>
                            <span className="text-emerald-400 font-bold bg-emerald-950/50 border border-emerald-800 px-2 py-0.5 rounded-md">
                              {req.weight_kg} kg
                            </span>
                          </div>
                          <p className="text-slate-400 text-xs line-clamp-2 truncate">{req.pickup_address}</p>
                          <div className="flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-800 pt-2">
                            <span>{req.pickup_date}</span>
                            <span className="text-amber-300 font-medium">Est. ₹{req.total_estimated_earnings}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            )
          })}
        </div>
      )}

      {/* ── 1-Click Driver Dispatch Modal ─────────────────────────────────── */}
      {mounted && selectedClusterForDispatch && createPortal(
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-5 relative shadow-2xl animate-in fade-in zoom-in-95 max-h-[calc(100vh-2rem)] overflow-y-auto my-auto">
            
            <button
              onClick={() => setSelectedClusterForDispatch(null)}
              className="absolute right-4 top-4 text-slate-500 hover:text-slate-300"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="p-3 bg-emerald-500/20 text-emerald-400 rounded-2xl border border-emerald-500/30">
                <Truck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Dispatch Batch Driver</h3>
                <p className="text-xs text-slate-400">{selectedClusterForDispatch.locality_name}</p>
              </div>
            </div>

            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Total Waste Payload:</span>
                <span className="font-bold text-emerald-400">{selectedClusterForDispatch.accumulated_weight_kg} kg</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Households Included:</span>
                <span className="font-bold text-white">{selectedClusterForDispatch.request_count} Houses</span>
              </div>
            </div>

            {dispatchError && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs p-3 rounded-xl">
                {dispatchError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-300 font-semibold mb-1 block">Driver Name</label>
                <input
                  type="text"
                  placeholder="e.g. Ramesh Kumar"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs text-slate-300 font-semibold mb-1 block">Driver Contact Number</label>
                <input
                  type="text"
                  placeholder="e.g. +91 98765 43210"
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setSelectedClusterForDispatch(null)}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs py-3 rounded-xl transition-all"
              >
                Cancel
              </button>

              <button
                onClick={() => dispatchMutation.mutate()}
                disabled={dispatchMutation.isPending}
                className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-extrabold text-xs py-3 rounded-xl hover:from-emerald-400 hover:to-teal-400 transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
              >
                {dispatchMutation.isPending ? 'Dispatching...' : 'Confirm Dispatch'}
              </button>
            </div>

          </div>
        </div>,
        document.body
      )}

    </div>
  )
}
