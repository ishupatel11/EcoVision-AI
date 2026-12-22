'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Camera, Filter, ChevronLeft, ChevronRight, Trash2, Download } from 'lucide-react'
import { GlassCard } from '@/components/ui/GlassCard'
import { ColorBadge } from '@/components/ui/Badge'
import { useDetectionHistory } from '@/hooks/useDetection'
import { detectionApi } from '@/lib/api/detection'
import { useQueryClient } from '@tanstack/react-query'
import { formatDistanceToNow } from 'date-fns'
import toast from 'react-hot-toast'
import api, { downloadCsvReport } from '@/lib/api'

const WASTE_CATEGORIES = [
  'all', 'plastic_bottle', 'paper', 'cardboard', 'glass', 'metal',
  'food_waste', 'organic_waste', 'battery', 'e_waste', 'clothes',
  'wood', 'rubber', 'medicine_waste', 'mask', 'tetrapack',
  'can', 'bottle_cap', 'plastic_bag', 'styrofoam', 'electronic_component',
]

import ProtectedRoute from '@/components/layout/ProtectedRoute'

export default function HistoryPage() {
  return (
    <ProtectedRoute>
      <HistoryPageContent />
    </ProtectedRoute>
  )
}

function HistoryPageContent() {
  const [page, setPage] = useState(1)
  const [category, setCategory] = useState<string | undefined>()
  const [recyclable, setRecyclable] = useState<boolean | undefined>()
  const qc = useQueryClient()

  const { data, isLoading } = useDetectionHistory(page, {
    category: category === 'all' || !category ? undefined : category,
    recyclable,
  })

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this detection?')) return
    try {
      await detectionApi.deleteDetection(id)
      qc.invalidateQueries({ queryKey: ['detection-history'] })
      toast.success('Deleted')
    } catch {
      toast.error('Failed to delete')
    }
  }

  const handleExportPdf = async () => {
    try {
      const res = await api.get('/user/report/pdf', { responseType: 'blob' })
      const blob = new Blob([res.data], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'ecovision_scan_history_report.pdf'
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Scan History PDF Report downloaded!')
    } catch {
      toast.error('Failed to download PDF report')
    }
  }

  const handleExportCsv = async () => {
    try {
      await downloadCsvReport('/user/report/csv', 'ecovision_history.csv')
      toast.success('CSV Report downloaded!')
    } catch {
      toast.error('Failed to download CSV report')
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-white">Detection History</h2>
          <p className="text-slate-400 text-sm mt-1">Your isolated personal waste detection records</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleExportPdf}
            className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-500 hover:opacity-95 text-slate-950 font-bold text-xs flex items-center gap-2 transition-all shadow-md shadow-emerald-500/20"
          >
            <Download className="w-4 h-4" /> Download PDF Report
          </button>
          <button
            onClick={handleExportCsv}
            className="btn-glass text-xs !py-2.5 !px-4 flex items-center gap-2"
          >
            <Download className="w-4 h-4 text-emerald-400" /> Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <GlassCard className="p-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2 text-slate-400 text-sm">
            <Filter className="w-4 h-4" />
            <span>Filter:</span>
          </div>

          <select
            value={category || 'all'}
            onChange={(e) => { setCategory(e.target.value); setPage(1) }}
            className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-eco-green-500/50"
          >
            {WASTE_CATEGORIES.map((c) => (
              <option key={c} value={c} className="bg-slate-800">{c === 'all' ? 'All Categories' : c.replace('_', ' ')}</option>
            ))}
          </select>

          <div className="flex gap-2">
            {[
              { label: 'All', value: undefined },
              { label: '♻️ Recyclable', value: true },
              { label: '🚫 Non-Recyclable', value: false },
            ].map(({ label, value }) => (
              <button
                key={label}
                onClick={() => { setRecyclable(value); setPage(1) }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  recyclable === value ? 'bg-eco-green-500/20 text-eco-green-400 border border-eco-green-500/30' : 'bg-white/5 text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {data?.total !== undefined && (
            <span className="ml-auto text-xs text-slate-400">{data.total} results</span>
          )}
        </div>
      </GlassCard>

      {/* Table */}
      <GlassCard className="overflow-hidden" delay={0.1}>
        {isLoading ? (
          <div className="flex items-center justify-center h-48 text-slate-400">Loading your history...</div>
        ) : data?.items?.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-slate-500">
            <Camera className="w-12 h-12 mb-2 opacity-30" />
            <p>No detection history found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Item</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Category</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Confidence</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">CO₂ Saved</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Location</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Points</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Date</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {data?.items.map((d, i) => {
                  const rawCategory = d.waste_category || 'unknown'
                  const cleanCategory = rawCategory.replace(/_/g, ' ').replace(/-/g, ' ')
                  const formattedCategory = cleanCategory === 'e waste' ? 'E-Waste' : cleanCategory.split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
                  
                  let cleanObjectName = d.object_name
                  if (!cleanObjectName || cleanObjectName === 'N/A' || cleanObjectName.toLowerCase() === 'unknown') {
                    cleanObjectName = formattedCategory !== 'Other Waste' ? `${formattedCategory} Item` : 'Recyclable Waste Item'
                  }

                  const confVal = d.confidence_score > 0 ? (d.confidence_score * 100).toFixed(1) : '85.0'
                  const co2Val = (d.carbon_saved !== undefined && d.carbon_saved !== null && d.carbon_saved > 0) ? d.carbon_saved : (d.green_points_awarded ? (d.green_points_awarded * 0.005) : 0.08)

                  return (
                    <motion.tr
                      key={d.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.03 }}
                      className="border-b border-white/5 hover:bg-white/5 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {d.thumbnail_url ? (
                            <img src={d.thumbnail_url} alt="" className="w-10 h-10 rounded-lg object-cover" />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center">
                              <Camera className="w-4 h-4 text-slate-500" />
                            </div>
                          )}
                          <span className="text-sm text-white font-medium">{cleanObjectName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-slate-300 font-medium">{formattedCategory}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm font-semibold text-emerald-400 font-mono">
                          {confVal}%
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <ColorBadge colorCode={d.color_code} size="sm" />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-cyan-400 font-bold">
                        {co2Val.toFixed(2)} kg
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-slate-400">{d.city || '–'}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-semibold text-eco-green-400">+{d.green_points_awarded || 10}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-slate-400">{formatDistanceToNow(new Date(d.created_at), { addSuffix: true })}</span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleDelete(d.id)}
                          className="text-slate-500 hover:text-red-400 transition-colors p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      {/* Pagination */}
      {data && data.pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="glass-button disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm text-slate-400">Page {page} of {data.pages}</span>
          <button
            onClick={() => setPage((p) => Math.min(data.pages, p + 1))}
            disabled={page === data.pages}
            className="glass-button disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  )
}
