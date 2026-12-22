'use client'

import React from 'react'
import { useQuery } from '@tanstack/react-query'
import { clusterApi, CitizenClusterProgress } from '@/lib/api/cluster'
import { Layers, Truck, Scale, MapPin, Sparkles, CheckCircle2, Clock } from 'lucide-react'

interface Props {
  pickupId: string
}

export default function CitizenClusterProgressWidget({ pickupId }: Props) {
  const { data, isLoading } = useQuery<CitizenClusterProgress>({
    queryKey: ['citizen-cluster-progress', pickupId],
    queryFn: () => clusterApi.getCitizenProgress(pickupId),
    refetchInterval: 3000,
    enabled: !!pickupId
  })

  if (isLoading) {
    return (
      <div className="bg-slate-900/60 border border-slate-800 p-3.5 rounded-2xl animate-pulse text-xs text-slate-400">
        Loading area cluster status...
      </div>
    )
  }

  if (!data || !data.has_cluster) {
    return null
  }

  const isThresholdReached = data.status === 'threshold_reached'
  const isDispatched = data.status === 'dispatched'
  const pct = data.percentage_complete || 0

  return (
    <div className={`p-4 rounded-2xl border transition-all space-y-3 ${
      isThresholdReached
        ? 'bg-gradient-to-r from-amber-500/10 to-emerald-500/10 border-amber-500/40 shadow-lg shadow-amber-500/5'
        : isDispatched
        ? 'bg-gradient-to-r from-cyan-500/10 to-teal-500/10 border-cyan-500/40'
        : 'bg-slate-900/90 border-slate-800'
    }`}>
      
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold text-white">
          <Layers className="w-4 h-4 text-emerald-400" />
          <span>Area Pickup Cluster ({data.locality_name})</span>
        </div>

        {isThresholdReached && (
          <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 rounded-full font-bold animate-pulse flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> Target Met!
          </span>
        )}

        {data.status === 'on_the_way' && (
          <span className="text-[10px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-2.5 py-0.5 rounded-full font-bold animate-pulse flex items-center gap-1">
            <Truck className="w-3 h-3 text-cyan-400" /> Driver On The Way!
          </span>
        )}

        {data.status === 'collected' && (
          <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-amber-400" /> Batch Collected!
          </span>
        )}

        {data.status === 'dispatched' && (
          <span className="text-[10px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1">
            <Truck className="w-3 h-3" /> Driver Dispatched
          </span>
        )}

        {!isThresholdReached && !isDispatched && data.status !== 'on_the_way' && data.status !== 'collected' && (
          <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full">
            Aggregating Area Requests
          </span>
        )}
      </div>

      {/* Progress Meter */}
      <div className="space-y-1.5 bg-slate-950/70 p-3 rounded-xl border border-slate-800/80">
        <div className="flex justify-between text-xs font-semibold">
          <span className="text-slate-400 text-[11px] flex items-center gap-1">
            <Scale className="w-3 h-3 text-emerald-400" />
            Area Target Progress:
          </span>
          <span className="text-emerald-400 font-bold">
            {data.accumulated_weight_kg} / {data.target_threshold_kg} kg ({pct}%)
          </span>
        </div>

        <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              pct >= 100
                ? 'bg-gradient-to-r from-amber-500 to-emerald-400 animate-pulse'
                : 'bg-gradient-to-r from-cyan-500 to-emerald-400'
            }`}
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>

        <p className="text-[10px] text-slate-400 text-right">
          {data.status === 'on_the_way' ? (
            <span className="text-cyan-300 font-bold flex items-center gap-1 justify-end animate-pulse">
              🚚 Driver <strong className="text-white font-extrabold">{data.assigned_driver_name || 'Assigned Driver'}</strong> ({data.assigned_driver_phone || 'Call Driver'}) is ON THE WAY to your locality!
            </span>
          ) : data.status === 'collected' ? (
            <span className="text-amber-300 font-medium">
              📦 Waste collected by driver <strong className="text-white font-bold">{data.assigned_driver_name}</strong>. Final payouts releasing soon!
            </span>
          ) : isDispatched ? (
            <span className="text-cyan-300 font-medium">
              🚚 Driver <strong className="text-white font-bold">{data.assigned_driver_name || 'Assigned Driver'}</strong> ({data.assigned_driver_phone || 'Contact via Company'}) is dispatched to collect from your area ({data.total_households_in_cluster} households).
            </span>
          ) : isThresholdReached ? (
            <span className="text-amber-300 font-medium">30 kg threshold reached! Company is dispatching the batch driver.</span>
          ) : (
            <span>{data.remaining_weight_kg} kg more needed from neighboring houses to trigger batch dispatch.</span>
          )}
        </p>
      </div>

    </div>
  )
}
