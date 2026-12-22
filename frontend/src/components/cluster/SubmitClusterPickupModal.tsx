'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  Layers,
  Scale,
  MapPin,
  Calendar,
  Sparkles,
  Truck,
  Leaf,
  CheckCircle2,
  AlertCircle
} from 'lucide-react'
import toast from 'react-hot-toast'
import { requirementApi } from '@/lib/api/requirement'
import { useQuery, useQueryClient } from '@tanstack/react-query'

interface Props {
  isOpen: boolean
  onClose: () => void
  defaultAddress?: string
}

const CATEGORIES = [
  { id: 'plastic_bottle', name: 'Plastic (Bottles / Packaging)', icon: '🧴' },
  { id: 'paper', name: 'Paper & Cardboard Boxes', icon: '📦' },
  { id: 'glass', name: 'Glass Bottles & Containers', icon: '🍾' },
  { id: 'metal', name: 'Metal & Aluminum Cans', icon: '🥫' },
  { id: 'e_waste', name: 'E-Waste & Electronics', icon: '💻' },
  { id: 'organic_waste', name: 'Organic / Household Waste', icon: '🥬' },
]

export default function SubmitClusterPickupModal({ isOpen, onClose, defaultAddress = '' }: Props) {
  const queryClient = useQueryClient()

  // Fetch registered companies dynamically
  const { data: companiesData } = useQuery({
    queryKey: ['registered-companies'],
    queryFn: () => requirementApi.getRegisteredCompanies(),
    staleTime: 60000,
  })

  const registeredCompanies = companiesData?.companies || [
    { company_name: 'EcoVision Logistics Network', is_verified: true, city: 'Ahmedabad' },
    { company_name: 'GreenEarth Recyclers', is_verified: true, city: 'Rajkot' },
    { company_name: 'CleanCity Enterprises', is_verified: true, city: 'Surat' },
  ]

  const [wasteCategory, setWasteCategory] = useState('plastic_bottle')
  const [weightKg, setWeightKg] = useState<number>(5)
  const [pickupAddress, setPickupAddress] = useState(defaultAddress || 'Navrangpura, Sector 4, Ahmedabad')
  const [pickupDate, setPickupDate] = useState(new Date().toISOString().split('T')[0])
  const [companyName, setCompanyName] = useState('EcoVision Logistics Network')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [mounted, setMounted] = useState(false)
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

  if (!isOpen || !mounted) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pickupAddress.trim()) {
      toast.error('Please enter your pickup address / locality.')
      return
    }
    if (weightKg <= 0) {
      toast.error('Please enter a valid weight in KG.')
      return
    }

    setSubmitting(true)
    try {
      // Convert weight in KG to Tons for API (5 kg = 0.005 ton)
      const weightTon = weightKg / 1000.0

      const res = await requirementApi.submitPickupRequest({
        company_name: companyName,
        waste_category: wasteCategory,
        estimated_weight_ton: weightTon,
        pickup_address: pickupAddress,
        pickup_date: pickupDate,
        notes: notes.trim() || 'Submitted via Area Cluster Aggregation'
      })

      toast.success(
        `🎉 Successfully submitted! Your ${weightKg} kg request has joined the Area Pickup Cluster for ${pickupAddress}. Driver will be dispatched once area reaches threshold!`
      )

      queryClient.invalidateQueries({ queryKey: ['user-dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['user-pickups'] })
      queryClient.invalidateQueries({ queryKey: ['company-clusters'] })

      setSubmitting(false)
      onClose()
    } catch (err: any) {
      setSubmitting(false)
      toast.error(err?.response?.data?.detail || 'Failed to submit request to cluster. Please try again.')
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-lg w-full space-y-5 relative shadow-2xl animate-in zoom-in-95 max-h-[calc(100vh-2rem)] overflow-y-auto my-auto text-slate-100">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-slate-500 hover:text-slate-300 transition-all p-1.5 rounded-full hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
          <div className="p-3 bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 text-emerald-400 rounded-2xl border border-emerald-500/30">
            <Layers className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-wider bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
              AGGREGATION / CLUSTER MODEL
            </span>
            <h3 className="text-lg font-extrabold text-white tracking-tight">Join Area Pickup Cluster</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Submit 2 kg – 20 kg waste. Auto-clustered with neighboring houses!
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          
          {/* Weight Selector */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-emerald-400" />
                Select Waste Weight (in KG):
              </span>
              <span className="text-sm font-extrabold text-emerald-400 bg-emerald-950/60 border border-emerald-800 px-2.5 py-0.5 rounded-lg">
                {weightKg} KG
              </span>
            </label>

            {/* Quick Weight Chips */}
            <div className="grid grid-cols-5 gap-2">
              {[2, 5, 8, 10, 15].map((w) => (
                <button
                  type="button"
                  key={w}
                  onClick={() => setWeightKg(w)}
                  className={`py-2 rounded-xl text-xs font-bold transition-all border ${
                    weightKg === w
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-md shadow-emerald-500/20'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  {w} kg
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="range"
                min="1"
                max="30"
                step="1"
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
            </div>
          </div>

          {/* Waste Category Selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 block">Waste Category</label>
            <div className="grid grid-cols-2 gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => setWasteCategory(cat.id)}
                  className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all ${
                    wasteCategory === cat.id
                      ? 'bg-cyan-950/60 border-cyan-500 text-cyan-200 font-bold shadow-md shadow-cyan-500/10'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span className="text-base">{cat.icon}</span>
                  <span className="text-[11px] truncate">{cat.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Locality & Address */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-cyan-400" />
              Pickup Address & Area / Locality
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Flat B-402, Shivam Apartments, Navrangpura, Ahmedabad"
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <p className="text-[10px] text-slate-500">
              Address is automatically matched with your neighborhood's active pickup cluster.
            </p>
          </div>

          {/* Preferred Date */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                Pickup Date
              </label>
              <input
                type="date"
                required
                value={pickupDate}
                onChange={(e) => setPickupDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-amber-400" />
                  Target Registered Recycling Buyer:
                </span>
                <span className="text-[10px] text-emerald-400 font-mono">
                  {registeredCompanies.length} Active Partners
                </span>
              </label>
              <select
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white font-medium focus:outline-none focus:border-emerald-500 transition-all cursor-pointer"
              >
                {registeredCompanies.map((c, idx) => (
                  <option key={idx} value={c.company_name} className="bg-slate-900 text-white py-1">
                    {c.is_verified ? '✓ ' : ''}{c.company_name} {c.city ? `(${c.city})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Explanatory Info Card */}
          <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-[11px] text-slate-400 leading-relaxed">
              <span className="text-amber-300 font-bold">How it works:</span> Your request will instantly appear in the Company Area Cluster dashboard. When your locality reaches <span className="text-emerald-400 font-bold">30 kg total</span>, a driver will be dispatched for all houses in one optimized trip!
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs py-3 rounded-xl transition-all"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-extrabold text-xs py-3 rounded-xl hover:from-emerald-400 hover:to-teal-400 transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
            >
              {submitting ? (
                'Submitting...'
              ) : (
                <>
                  <Layers className="w-4 h-4" />
                  Submit to Area Cluster
                </>
              )}
            </button>
          </div>

        </form>
      </div>
    </div>,
    document.body
  )
}
