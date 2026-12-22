'use client'

import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { BarChart2, Wind, Recycle, Users, Download, Activity, Sparkles } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '@/lib/api'
import { GlassCard } from '@/components/ui/GlassCard'
import { WastePieChart, WasteTrendChart, WasteBarChart, CarbonSavingsChart } from '@/components/charts/WasteChart'
import { analyticsApi } from '@/lib/api/analytics'
import ProtectedRoute from '@/components/layout/ProtectedRoute'

function KpiCard({ icon: Icon, label, value, sub, color, delay }: any) {
  return (
    <GlassCard className="p-5" delay={delay}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-slate-400 text-xs font-semibold uppercase">{label}</p>
          <p className="text-2xl font-extrabold text-white mt-1 font-mono">{value}</p>
          {sub && <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>}
        </div>
        <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center shrink-0`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </GlassCard>
  )
}

export default function AnalyticsPage() {
  return (
    <ProtectedRoute>
      <AnalyticsPageContent />
    </ProtectedRoute>
  )
function AnalyticsPageContent() {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly')
  const [days, setDays] = useState(30)

  const handleDownloadPdf = async () => {
    try {
      const res = await api.get('/user/report/pdf', { responseType: 'blob' })
      const blob = new Blob([res.data], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `ecovision_analytics_sustainability_report_${days}d.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success('ESG Analytics PDF Report downloaded!')
    } catch {
      toast.error('Failed to download PDF report')
    }
  }

  const { data: overview } = useQuery({ queryKey: ['analytics-overview'], queryFn: analyticsApi.getOverview })
  const { data: categories } = useQuery({ queryKey: ['waste-by-category', days], queryFn: () => analyticsApi.getWasteByCategory(days) })
  const { data: trends } = useQuery({ queryKey: ['trends', period, days], queryFn: () => analyticsApi.getTrends(period, days) })
  const { data: topCities } = useQuery({ queryKey: ['top-cities'], queryFn: () => analyticsApi.getTopCities(10) })
  const { data: carbonData } = useQuery({ queryKey: ['carbon-savings', days], queryFn: () => analyticsApi.getCarbonSavings(days) })

  const kpis = [
    { icon: BarChart2, label: 'Total Detections', value: overview?.total_detections ?? 0, sub: `${overview?.detections_today ?? 0} today`, color: 'bg-blue-500/20 text-blue-400', delay: 0 },
    { icon: Recycle, label: 'Recycling Rate', value: `${overview?.recycling_rate?.toFixed(1) ?? 0}%`, sub: `${overview?.recyclable_count ?? 0} recyclable`, color: 'bg-emerald-500/20 text-emerald-400', delay: 0.1 },
    { icon: Wind, label: 'CO₂ Saved', value: `${overview?.total_co2_saved_ton?.toFixed(3) ?? 0} MT`, sub: 'Environmental savings', color: 'bg-cyan-500/20 text-cyan-400', delay: 0.2 },
    { icon: Users, label: 'Active Users', value: overview?.unique_users ?? 1, sub: 'Unique contributors', color: 'bg-purple-500/20 text-purple-400', delay: 0.3 },
  ]

  const pieChartData = (categories?.data || []).map((item: any) => ({
    category: item.category,
    count: item.count,
  }))

  const trendChartData = (trends?.data || []).map((item: any) => ({
    period: item.period,
    total: item.total,
    recyclable: item.total,
    co2_saved: item.co2_saved,
  }))

  const topCitiesData = (topCities?.data || []).map((c: any) => ({
    name: c.city,
    value: c.count,
    count: c.count,
  }))

  const carbonChartData = (carbonData?.data || trends?.data || []).map((item: any) => ({
    date: item.period || item.date || 'Today',
    period: item.period || item.date || 'Today',
    co2_saved: item.co2_saved || item.cumulative_co2_ton || item.cumulative_co2_kg || 0.048,
    cumulative_co2_ton: item.cumulative_co2_ton ?? item.co2_saved ?? 0.048,
    cumulative_co2_kg: item.cumulative_co2_kg ?? (item.co2_saved ? item.co2_saved * 1000 : 48),
  }))

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold mb-1">
            <Activity className="w-3.5 h-3.5" /> Environmental Intelligence Telemetry
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Analytics & Telemetry</h2>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">Real-time waste throughput, greenhouse gas offsets, and municipal statistics</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Period selector */}
          <div className="flex bg-white/5 border border-white/10 rounded-xl p-1">
            {([30, 60, 90] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${days === d ? 'bg-emerald-500 text-slate-950 shadow-md font-bold' : 'text-slate-400 hover:text-white'}`}
              >
                {d}d
              </button>
            ))}
          </div>
          <button
            onClick={handleDownloadPdf}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 hover:opacity-95 text-slate-950 font-bold text-xs flex items-center gap-2 transition-all shadow-md shadow-emerald-500/20"
          >
            <Download className="w-4 h-4" />
            Download PDF Report
          </button>
          <button
            onClick={() => analyticsApi.exportCsv(days)}
            className="px-4 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center gap-2 transition-all shadow-sm"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => <KpiCard key={k.label} {...k} />)}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <GlassCard className="p-6 lg:col-span-7" delay={0.2}>
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
            <div>
              <h3 className="font-bold text-white text-sm">Detection Trend</h3>
              <p className="text-xs text-slate-400">Total vs Recyclable over time</p>
            </div>
            <div className="flex bg-white/5 rounded-lg p-0.5 border border-white/10">
              {(['weekly', 'monthly'] as const).map((p) => (
                <button 
                  key={p} 
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1 rounded text-xs font-semibold transition-all capitalize ${period === p ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          {trendChartData.length > 0 ? (
            <WasteTrendChart data={trendChartData} />
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-xs">No trend history recorded yet.</div>
          )}
        </GlassCard>

        <GlassCard className="p-6 lg:col-span-5" delay={0.3}>
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
            <div>
              <h3 className="font-bold text-white text-sm">Waste by Category</h3>
              <p className="text-xs text-slate-400">Last {days} days breakdown</p>
            </div>
          </div>
          {pieChartData.length > 0 ? (
            <WastePieChart data={pieChartData} />
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-xs">No category data recorded yet.</div>
          )}
        </GlassCard>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <GlassCard className="p-6 lg:col-span-6" delay={0.4}>
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
            <div>
              <h3 className="font-bold text-white text-sm">Top Cities</h3>
              <p className="text-xs text-slate-400">Detections by location</p>
            </div>
          </div>
          {topCitiesData.length > 0 ? (
            <WasteBarChart
              data={topCitiesData}
              dataKey="count"
              nameKey="name"
              color="#22c55e"
            />
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-xs">No city data available.</div>
          )}
        </GlassCard>

        <GlassCard className="p-6 lg:col-span-6" delay={0.5}>
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
            <div>
              <h3 className="font-bold text-white text-sm">Cumulative CO₂ Saved</h3>
              <p className="text-xs text-slate-400">Growing environmental impact curve</p>
            </div>
          </div>
          {carbonChartData.length > 0 ? (
            <CarbonSavingsChart data={carbonChartData} />
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-xs">No carbon savings data recorded yet.</div>
          )}
        </GlassCard>
      </div>
    </div>
  )
}
}
