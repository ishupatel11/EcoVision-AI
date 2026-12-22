'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ShoppingCart, Plus, Search, Edit3, Trash2,
  CheckCircle2, Clock, Package, Sparkles, RefreshCw, AlertCircle,
  X, DollarSign, Scale, Check
} from 'lucide-react'
import toast from 'react-hot-toast'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import { companyApi, CompanyRequirementItem, PickupRequestItem } from '@/lib/api/company'
import { useAuthStore } from '@/store/authStore'

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  accepted: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
  pickup_scheduled: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  on_the_way: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
  collected: 'bg-teal-500/10 text-teal-400 border-teal-500/30',
  completed: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  cancelled: 'bg-red-500/10 text-red-400 border-red-500/30',
}

const DEFAULT_PRICES: Record<string, { title: string; price: number }> = {
  plastic: { title: 'PET Plastic Bottled Scrap Bulk Batch', price: 25000 },
  metal: { title: 'Aluminium Sheet & Metal Can Scrap', price: 90000 },
  paper: { title: 'Corrugated Cardboard & Waste Paper Batch', price: 15000 },
  glass: { title: 'Broken Glass Bottles & Culinary Cullet', price: 12000 },
  e_waste: { title: 'E-Waste PCB Boards & Electronic Scrap', price: 200000 },
  organic: { title: 'Wet Municipal Food & Organic Compost Waste', price: 8000 },
}

function getInventoryStatusStyle(pct: number) {
  if (pct >= 95) return { label: 'Critical', badge: 'bg-red-500/10 text-red-400 border-red-500/30', bar: 'bg-red-500' }
  if (pct >= 70) return { label: 'Near Full', badge: 'bg-amber-500/10 text-amber-400 border-amber-500/30', bar: 'bg-amber-500' }
  return { label: 'Active', badge: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30', bar: 'bg-cyan-500' }
}

export default function CompanyMarketplacePage() {
  return (
    <ProtectedRoute allowedRoles={['company', 'admin']}>
      <MarketplaceContent />
    </ProtectedRoute>
  )
}

function MarketplaceContent() {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const searchParams = useSearchParams()
  const initialTab = (searchParams?.get('tab') as 'listings' | 'inventory' | 'buy' | 'sell') || 'listings'

  const [activeTab, setActiveTab] = useState<'listings' | 'inventory' | 'buy' | 'sell'>(initialTab)
  const [search, setSearch] = useState('')
  const [inventoryView, setInventoryView] = useState<'cards' | 'table'>('cards')

  // Edit Modal State
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [selectedReq, setSelectedReq] = useState<CompanyRequirementItem | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editPrice, setEditPrice] = useState<number>(0)
  const [editQty, setEditQty] = useState<number>(0)
  const [editCategory, setEditCategory] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editPickup, setEditPickup] = useState(true)
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false)

  // Create Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [newCategory, setNewCategory] = useState('plastic')
  const [newTitle, setNewTitle] = useState('PET Plastic Bottled Scrap Bulk Batch')
  const [newPrice, setNewPrice] = useState<number>(25000)
  const [newQty, setNewQty] = useState<number>(25.0)
  const [newPickup, setNewPickup] = useState(true)
  const [newDesc, setNewDesc] = useState('')
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false)

  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (editModalOpen || createModalOpen) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [editModalOpen, createModalOpen])

  useEffect(() => {
    const tabParam = searchParams?.get('tab') as 'listings' | 'inventory' | 'buy' | 'sell'
    if (tabParam) {
      setActiveTab(tabParam)
    }
  }, [searchParams])

  // Real requirements / inventory / listings data with 2s live sync
  const { data: requirementsData, isLoading: loadingReqs, refetch: refetchReqs } = useQuery({
    queryKey: ['company-requirements'],
    queryFn: companyApi.getRequirements,
    refetchInterval: 2000,
  })

  // Real pickup requests with 2s live sync
  const { data: requestsData, isLoading: loadingRequests, refetch: refetchRequests } = useQuery({
    queryKey: ['company-requests-marketplace'],
    queryFn: () => companyApi.getRequests('all'),
    refetchInterval: 2000,
  })

  const allRequests: PickupRequestItem[] = requestsData?.requests ?? []
  const reqItems: CompanyRequirementItem[] = requirementsData?.requirements ?? []

  const listings: CompanyRequirementItem[] = reqItems.filter(r =>
    search === '' || r.waste_type_title?.toLowerCase().includes(search.toLowerCase()) || r.waste_category?.toLowerCase().includes(search.toLowerCase())
  )

  // Active / incoming orders (Buy Waste)
  const incomingOrders = allRequests.filter(r =>
    ['pending', 'accepted', 'pickup_scheduled', 'on_the_way', 'collected'].includes(r.status)
  ).filter(r =>
    search === '' || r.waste_category?.toLowerCase().includes(search.toLowerCase()) || r.user_name?.toLowerCase().includes(search.toLowerCase())
  )

  // Completed transactions (Sell Waste / Disbursement)
  const completedOrders = allRequests.filter(r => r.status === 'completed').filter(r =>
    search === '' || r.waste_category?.toLowerCase().includes(search.toLowerCase())
  )

  // Inventory Calculations
  const totalTon = reqItems.reduce((s, i) => s + (i.quantity_fulfilled_ton || 0), 0)
  const totalCapacity = reqItems.reduce((s, i) => s + (i.quantity_required_ton || 0), 0)
  const overallPct = totalCapacity > 0 ? Math.round((totalTon / totalCapacity) * 100) : 0
  const criticalCount = reqItems.filter(i => {
    const p = i.quantity_required_ton > 0 ? Math.round((i.quantity_fulfilled_ton / i.quantity_required_ton) * 100) : 0
    return p >= 95
  }).length
  const nearFullCount = reqItems.filter(i => {
    const p = i.quantity_required_ton > 0 ? Math.round((i.quantity_fulfilled_ton / i.quantity_required_ton) * 100) : 0
    return p >= 70 && p < 95
  }).length

  const handleOpenEditReq = (req: CompanyRequirementItem) => {
    setSelectedReq(req)
    setEditTitle(req.waste_type_title || '')
    setEditCategory(req.waste_category || 'plastic')
    setEditPrice(req.price_per_ton || 0)
    setEditQty(req.quantity_required_ton || 0)
    setEditDesc(req.description || '')
    setEditPickup(req.pickup_available ?? true)
    setEditModalOpen(true)
  }

  const handleSaveEditReq = async () => {
    if (!selectedReq) return
    if (!editPrice || editPrice <= 0) {
      toast.error('Please enter a valid price per ton')
      return
    }
    setIsSubmittingEdit(true)
    try {
      await companyApi.updateRequirement(selectedReq.id, {
        waste_type_title: editTitle,
        waste_category: editCategory,
        price_per_ton: Number(editPrice),
        quantity_required_ton: Number(editQty),
        description: editDesc,
        pickup_available: editPickup,
      })
      toast.success(`Buying price updated to ₹${Number(editPrice).toLocaleString()}/Ton!`)
      setEditModalOpen(false)
      queryClient.invalidateQueries({ queryKey: ['company-requirements'] })
      queryClient.invalidateQueries({ queryKey: ['company-requirements-dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['matched-buyers'] })
    } catch {
      toast.error('Failed to update requirement price.')
    } finally {
      setIsSubmittingEdit(false)
    }
  }

  const handleCategorySelect = (cat: string) => {
    setNewCategory(cat)
    if (DEFAULT_PRICES[cat]) {
      setNewTitle(DEFAULT_PRICES[cat].title)
      setNewPrice(DEFAULT_PRICES[cat].price)
    }
  }

  const handleSaveCreateReq = async () => {
    if (!newPrice || newPrice <= 0) {
      toast.error('Please enter a valid price per ton')
      return
    }
    setIsSubmittingCreate(true)
    try {
      await companyApi.createRequirement({
        company_name: user?.company_name || user?.full_name || 'Company',
        waste_category: newCategory,
        waste_type_title: newTitle,
        price_per_ton: Number(newPrice),
        quantity_required_ton: Number(newQty),
        pickup_available: newPickup,
        description: newDesc || `${newTitle} bulk procurement requirement.`,
      })
      toast.success('New waste buying requirement published!')
      setCreateModalOpen(false)
      queryClient.invalidateQueries({ queryKey: ['company-requirements'] })
      queryClient.invalidateQueries({ queryKey: ['company-requirements-dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['matched-buyers'] })
    } catch {
      toast.error('Failed to publish new requirement.')
    } finally {
      setIsSubmittingCreate(false)
    }
  }

  const handleDeleteReq = async (id: string) => {
    if (!confirm('Are you sure you want to remove this requirement listing?')) return
    try {
      await companyApi.deleteRequirement(id)
      toast.success('Listing removed.')
      queryClient.invalidateQueries({ queryKey: ['company-requirements'] })
      queryClient.invalidateQueries({ queryKey: ['company-requirements-dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['matched-buyers'] })
    } catch {
      toast.error('Failed to remove listing.')
    }
  }

  const handleProcessRequest = async (req: PickupRequestItem, action: string) => {
    try {
      await companyApi.processAction(req.id, { action })
      toast.success(`Request ${action.replace(/_/g, ' ')}!`)
      queryClient.invalidateQueries({ queryKey: ['company-requests-marketplace'] })
      queryClient.invalidateQueries({ queryKey: ['company-requirements'] })
    } catch {
      toast.error('Action failed. Please try again.')
    }
  }

  const isLoading = loadingReqs || loadingRequests

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-fade-in font-poppins">

      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-950 to-cyan-950/60 border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xl">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold">
            <ShoppingCart className="w-3.5 h-3.5" /> B2B Marketplace & Storage Inventory
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Marketplace</h1>
          <p className="text-xs text-slate-400">Post waste buying requirements, manage custom buying prices per Ton, and manage category capacities.</p>
        </div>
        <button
          onClick={() => setCreateModalOpen(true)}
          className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-bold text-xs shadow-lg hover:scale-105 transition-all flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Requirement / Listing
        </button>
      </div>

      {/* Tabs + Search & Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div className="flex bg-white/5 border border-white/10 rounded-2xl p-1 gap-1 flex-wrap">
          <button
            onClick={() => setActiveTab('listings')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${activeTab === 'listings' ? 'bg-cyan-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}`}
          >
            Marketplace Listings ({listings.length})
          </button>

          <button
            onClick={() => setActiveTab('inventory')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${activeTab === 'inventory' ? 'bg-purple-500 text-white shadow' : 'text-slate-400 hover:text-white'}`}
          >
            Company Inventory & Storage ({reqItems.length})
          </button>

          <button
            onClick={() => setActiveTab('buy')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${activeTab === 'buy' ? 'bg-blue-500 text-white shadow' : 'text-slate-400 hover:text-white'}`}
          >
            Buy Waste ({incomingOrders.length})
          </button>

          <button
            onClick={() => setActiveTab('sell')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${activeTab === 'sell' ? 'bg-emerald-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}`}
          >
            Sell Waste ({completedOrders.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search category, order, or material..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-white/[0.04] border border-white/10 focus:border-cyan-500 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-all"
            />
          </div>

          <button
            onClick={() => { refetchReqs(); refetchRequests(); toast('Refreshed marketplace & inventory data', { icon: '🔄' }) }}
            className="p-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-cyan-400 transition-all shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center gap-3 py-12 text-slate-500">
          <Sparkles className="w-6 h-6 text-cyan-400 animate-spin" />
          <span className="text-sm">Loading marketplace data...</span>
        </div>
      )}

      {/* TAB 1: MARKETPLACE LISTINGS */}
      {!isLoading && activeTab === 'listings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {listings.length === 0 ? (
            <div className="col-span-3 glass-panel border border-white/10 rounded-3xl p-14 text-center space-y-3">
              <ShoppingCart className="w-10 h-10 text-cyan-400 mx-auto opacity-40" />
              <p className="text-slate-400 font-semibold">No listings available</p>
              <p className="text-xs text-slate-500">Post requirements to attract waste sellers to your company.</p>
              <button onClick={() => setCreateModalOpen(true)} className="inline-block px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs hover:scale-105 transition-all">Post First Requirement</button>
            </div>
          ) : listings.map((req) => (
            <div key={req.id} className="glass-panel border border-white/15 hover:border-cyan-500/40 rounded-3xl p-6 space-y-4 shadow-xl transition-all flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 text-[10px] font-mono font-bold uppercase">
                    {req.waste_category.replace(/_/g, ' ')}
                  </span>
                  <span className="text-xs font-bold text-cyan-400 font-mono bg-cyan-500/10 px-2.5 py-1 rounded-xl">₹{req.price_per_ton}/Ton</span>
                </div>
                <h3 className="text-sm font-bold text-white">{req.waste_type_title}</h3>
                <p className="text-[11px] text-slate-400 line-clamp-2">{req.description || 'No description provided.'}</p>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 pt-2 border-t border-white/10">
                  <div><span>Required:</span> <span className="font-bold text-white font-mono">{req.quantity_required_ton} Ton</span></div>
                  <div><span>Pickup:</span> <span className="font-bold text-cyan-400">{req.pickup_available ? 'YES' : 'NO'}</span></div>
                  <div><span>Fulfilled:</span> <span className="font-bold text-emerald-400 font-mono">{req.quantity_fulfilled_ton} Ton</span></div>
                  <div><span>Status:</span> <span className="font-bold text-white uppercase text-[10px]">{req.status}</span></div>
                </div>
              </div>
              <div className="flex gap-2 pt-3 border-t border-white/10">
                <button
                  onClick={() => handleOpenEditReq(req)}
                  className="flex-1 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 font-semibold text-[11px] border border-cyan-500/20 flex items-center justify-center gap-1.5 transition-all"
                >
                  <Edit3 className="w-3.5 h-3.5 text-cyan-400" /> Edit Price & Listing
                </button>
                <button onClick={() => handleDeleteReq(req.id)} className="py-2 px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-[11px] transition-all">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: COMPANY INVENTORY & STORAGE MANAGEMENT */}
      {!isLoading && activeTab === 'inventory' && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total Stock Fulfilled', value: `${totalTon.toFixed(1)} Ton`, color: 'text-white' },
              { label: 'Overall Storage Capacity', value: `${overallPct}%`, color: overallPct >= 90 ? 'text-red-400' : overallPct >= 70 ? 'text-amber-400' : 'text-cyan-400' },
              { label: 'Critical Capacity Categories', value: String(criticalCount), color: 'text-red-400' },
              { label: 'Near Full Storage Categories', value: String(nearFullCount), color: 'text-amber-400' },
            ].map((s) => (
              <div key={s.label} className="glass-panel border border-white/10 rounded-3xl p-5 space-y-2 shadow-xl">
                <p className="text-[11px] text-slate-400 uppercase font-semibold">{s.label}</p>
                <p className={`text-2xl font-extrabold font-mono ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* Controls Bar */}
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-purple-400" /> Storage Stock & Category Capacity
            </h3>
            <div className="flex bg-white/5 border border-white/10 rounded-2xl p-1 gap-1">
              <button onClick={() => setInventoryView('cards')} className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${inventoryView === 'cards' ? 'bg-purple-500 text-white' : 'text-slate-400 hover:text-white'}`}>Cards</button>
              <button onClick={() => setInventoryView('table')} className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${inventoryView === 'table' ? 'bg-purple-500 text-white' : 'text-slate-400 hover:text-white'}`}>Table</button>
            </div>
          </div>

          {/* Cards View */}
          {inventoryView === 'cards' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {reqItems.length === 0 ? (
                <div className="col-span-3 glass-panel border border-white/10 rounded-3xl p-12 text-center text-slate-400 space-y-2">
                  <Package className="w-10 h-10 text-purple-400 mx-auto opacity-50" />
                  <p className="font-bold text-white">No inventory stock categories found</p>
                  <p className="text-xs text-slate-500">Create requirement listings to start tracking storage inventory.</p>
                </div>
              ) : reqItems.map((item) => {
                const pct = item.quantity_required_ton > 0 ? Math.round((item.quantity_fulfilled_ton / item.quantity_required_ton) * 100) : 0
                const st = getInventoryStatusStyle(pct)

                return (
                  <div key={item.id} className="glass-panel border border-white/15 hover:border-purple-500/40 rounded-3xl p-6 space-y-4 shadow-xl transition-all flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-slate-300 text-[10px] font-mono font-bold uppercase">
                          {item.waste_category.replace(/_/g, ' ')}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase font-mono ${st.badge}`}>
                          {st.label} ({pct}%)
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-white">{item.waste_type_title}</h4>

                      {/* Capacity Bar */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-slate-400">
                          <span>Stock Storage</span>
                          <span className="font-mono text-white font-bold">{item.quantity_fulfilled_ton} / {item.quantity_required_ton} Ton</span>
                        </div>
                        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                          <div className={`h-full ${st.bar} transition-all duration-500`} style={{ width: `${Math.min(pct, 100)}%` }} />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 pt-2 border-t border-white/10 font-mono">
                        <div><span>Price/Ton:</span> <span className="font-bold text-cyan-400">₹{item.price_per_ton}</span></div>
                        <div><span>Est. Value:</span> <span className="font-bold text-emerald-400">₹{(item.quantity_fulfilled_ton * item.price_per_ton).toFixed(0)}</span></div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex justify-end">
                      <button
                        onClick={() => handleOpenEditReq(item)}
                        className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold text-[11px] border border-white/10 flex items-center gap-1.5 transition-all"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-purple-400" /> Edit Price & Capacity
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Table View */}
          {inventoryView === 'table' && (
            <div className="glass-panel border border-white/10 rounded-3xl shadow-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-white/10 bg-white/[0.02]">
                      {['Category', 'Material Title', 'Stock Fulfilled', 'Required Cap.', 'Storage %', 'Price/Ton', 'Status', 'Action'].map(h => (
                        <th key={h} className="px-5 py-4 text-left text-[10px] font-semibold uppercase text-slate-500">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {reqItems.map(item => {
                      const pct = item.quantity_required_ton > 0 ? Math.round((item.quantity_fulfilled_ton / item.quantity_required_ton) * 100) : 0
                      const st = getInventoryStatusStyle(pct)

                      return (
                        <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="px-5 py-4 font-mono text-cyan-400 font-bold">{item.waste_category.replace(/_/g, ' ')}</td>
                          <td className="px-5 py-4 font-semibold text-white">{item.waste_type_title}</td>
                          <td className="px-5 py-4 font-mono text-emerald-400 font-bold">{item.quantity_fulfilled_ton} Ton</td>
                          <td className="px-5 py-4 font-mono text-slate-300">{item.quantity_required_ton} Ton</td>
                          <td className="px-5 py-4 font-mono text-white font-bold">{pct}%</td>
                          <td className="px-5 py-4 font-mono text-cyan-400">₹{item.price_per_ton}</td>
                          <td className="px-5 py-4">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase font-mono ${st.badge}`}>
                              {st.label}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <button
                              onClick={() => handleOpenEditReq(item)}
                              className="px-3 py-1.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 text-[10px] font-bold transition-all"
                            >
                              Edit Price
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BUY WASTE (INCOMING USER PICKUP REQUESTS) */}
      {!isLoading && activeTab === 'buy' && (
        <div className="glass-panel border border-white/10 rounded-3xl shadow-xl overflow-hidden">
          {incomingOrders.length === 0 ? (
            <div className="p-14 text-center space-y-3">
              <Package className="w-10 h-10 text-slate-500 mx-auto opacity-40" />
              <p className="text-slate-400 font-semibold">No active buy requests found</p>
              <p className="text-xs text-slate-500">User waste pickup sell submissions will appear here.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02]">
                    {['Request ID', 'User / Seller', 'Waste Category', 'Weight (Ton)', 'Rate (₹/Ton)', 'Total Value', 'Submitted On', 'Status', 'Action'].map(h => (
                      <th key={h} className="px-5 py-4 text-left text-[10px] font-semibold uppercase text-slate-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {incomingOrders.map(r => (
                    <tr key={r.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-4 font-mono text-cyan-400">{r.id.slice(0, 8).toUpperCase()}</td>
                      <td className="px-5 py-4 font-semibold text-white">{r.user_name}</td>
                      <td className="px-5 py-4 text-slate-300">{r.waste_category.replace(/_/g, ' ')}</td>
                      <td className="px-5 py-4 font-mono text-slate-300">{r.estimated_weight_ton} Ton</td>
                      <td className="px-5 py-4 text-slate-300">₹{r.price_per_ton}</td>
                      <td className="px-5 py-4 font-mono text-cyan-400 font-bold">₹{r.total_estimated_earnings.toFixed(0)}</td>
                      <td className="px-5 py-4 text-slate-400">{r.created_at}</td>
                      <td className="px-5 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase font-mono ${STATUS_STYLES[r.status] || STATUS_STYLES.pending}`}>
                          {r.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        {r.status === 'pending' && (
                          <button onClick={() => handleProcessRequest(r, 'accept')} className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 border border-cyan-500/30 text-[10px] font-bold transition-all">Accept</button>
                        )}
                        {r.status === 'accepted' && (
                          <button onClick={() => handleProcessRequest(r, 'schedule')} className="px-3 py-1.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 border border-blue-500/30 text-[10px] font-bold transition-all">Schedule</button>
                        )}
                        {(r.status === 'pickup_scheduled' || r.status === 'on_the_way') && (
                          <button onClick={() => handleProcessRequest(r, 'complete')} className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold transition-all">Complete</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SELL WASTE / COMPLETED TRANSACTIONS */}
      {!isLoading && activeTab === 'sell' && (
        <div className="glass-panel border border-white/10 rounded-3xl shadow-xl overflow-hidden">
          {completedOrders.length === 0 ? (
            <div className="p-14 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto opacity-40" />
              <p className="text-slate-400 font-semibold">No completed waste sales yet</p>
              <p className="text-xs text-slate-500">Fulfilled orders and material disbursements will appear here.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02]">
                    {['Transaction ID', 'Partner / User', 'Material Category', 'Total Weight', 'Disbursed Payout', 'Completed Date', 'Status'].map(h => (
                      <th key={h} className="px-5 py-4 text-left text-[10px] font-semibold uppercase text-slate-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {completedOrders.map(r => (
                    <tr key={r.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-4 font-mono text-cyan-400">{r.id.slice(0, 8).toUpperCase()}</td>
                      <td className="px-5 py-4 font-semibold text-white">{r.user_name}</td>
                      <td className="px-5 py-4 text-slate-300">{r.waste_category.replace(/_/g, ' ')}</td>
                      <td className="px-5 py-4 font-mono text-slate-300">{r.estimated_weight_ton} Ton</td>
                      <td className="px-5 py-4 font-mono text-emerald-400 font-bold">₹{r.total_estimated_earnings.toFixed(0)}</td>
                      <td className="px-5 py-4 text-slate-400">{r.created_at}</td>
                      <td className="px-5 py-4">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase font-mono bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                          Completed
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* EDIT PRICE & CAPACITY REQUIREMENT MODAL */}
      {/* ========================================================================= */}
      {mounted && editModalOpen && selectedReq && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in font-poppins" onClick={() => setEditModalOpen(false)}>
          <div className="glass-panel rounded-3xl p-6 border border-cyan-500/40 w-full max-w-lg space-y-5 bg-[#0b1220] shadow-2xl relative max-h-[calc(100vh-2rem)] overflow-y-auto my-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Edit Waste Buying Price & Requirement</h3>
                  <p className="text-[11px] text-slate-400">{selectedReq.company_name || 'Company Requirement'}</p>
                </div>
              </div>

              <button onClick={() => setEditModalOpen(false)} className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-white/5 transition-all">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              
              {/* Category & Title */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider">Material Listing Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 focus:border-cyan-500 rounded-xl px-3.5 py-2.5 text-xs text-white font-medium focus:outline-none transition-all"
                />
              </div>

              {/* Price & Quantity Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5" /> Buying Price (₹ / Ton)
                  </label>
                  <input
                    type="number"
                    step="500"
                    min="1000"
                    value={editPrice}
                    onChange={(e) => setEditPrice(parseFloat(e.target.value) || 0)}
                    className="w-full bg-cyan-500/10 border border-cyan-500/40 focus:border-cyan-400 rounded-xl px-3.5 py-2.5 text-sm text-cyan-300 font-extrabold font-mono focus:outline-none transition-all"
                  />
                  {/* Quick price adjustment pill buttons */}
                  <div className="flex gap-1 pt-1">
                    <button onClick={() => setEditPrice(prev => Math.max(1000, prev - 1000))} className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-[9px] text-slate-400 font-mono border border-white/10">-₹1k</button>
                    <button onClick={() => setEditPrice(prev => prev + 1000)} className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-[9px] text-cyan-300 font-mono border border-cyan-500/30">+₹1k</button>
                    <button onClick={() => setEditPrice(prev => prev + 5000)} className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-[9px] text-cyan-300 font-mono border border-cyan-500/30">+₹5k</button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-purple-400 uppercase tracking-wider flex items-center gap-1">
                    <Scale className="w-3.5 h-3.5" /> Capacity (Ton)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={editQty}
                    onChange={(e) => setEditQty(parseFloat(e.target.value) || 0)}
                    className="w-full bg-purple-500/10 border border-purple-500/40 focus:border-purple-400 rounded-xl px-3.5 py-2.5 text-sm text-purple-300 font-extrabold font-mono focus:outline-none transition-all"
                  />
                </div>
              </div>

              {/* Doorstep Pickup Toggle */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-white text-xs">Doorstep Pickup Service</p>
                  <p className="text-[10px] text-slate-400">Offer free pickup at seller's location</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditPickup(!editPickup)}
                  className={`w-12 h-6 rounded-full p-1 transition-colors ${editPickup ? 'bg-cyan-500' : 'bg-slate-700'}`}
                >
                  <div className={`w-4 h-4 rounded-full bg-slate-950 transition-transform ${editPickup ? 'translate-x-6' : 'translate-x-0'}`} />
                </button>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider">Description & Procurement Terms</label>
                <textarea
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder="Specify material condition, segregation requirements..."
                  className="w-full bg-white/5 border border-white/10 focus:border-cyan-500 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none transition-all"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-white/10 flex gap-3">
              <button
                onClick={() => setEditModalOpen(false)}
                className="flex-1 py-3 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-300 font-semibold text-xs border border-white/10 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEditReq}
                disabled={isSubmittingEdit}
                className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-bold text-xs shadow-lg hover:scale-105 transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {isSubmittingEdit ? 'Saving Price...' : 'Save Price & Changes'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* CREATE NEW REQUIREMENT LISTING MODAL */}
      {/* ========================================================================= */}
      {mounted && createModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in font-poppins" onClick={() => setCreateModalOpen(false)}>
          <div className="glass-panel rounded-3xl p-6 border border-emerald-500/40 w-full max-w-lg space-y-5 bg-[#0b1220] shadow-2xl relative max-h-[calc(100vh-2rem)] overflow-y-auto my-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Post New Waste Buying Requirement</h3>
                  <p className="text-[11px] text-slate-400">Set custom buying price (₹/Ton) and capacity</p>
                </div>
              </div>

              <button onClick={() => setCreateModalOpen(false)} className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-white/5 transition-all">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              
              {/* Category & Title */}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider">Waste Type</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 focus:border-emerald-500 rounded-xl px-3 py-2.5 text-xs text-white font-medium focus:outline-none transition-all appearance-none"
                  >
                    <option value="plastic" className="bg-slate-900">Plastic</option>
                    <option value="metal" className="bg-slate-900">Metal</option>
                    <option value="paper" className="bg-slate-900">Paper</option>
                    <option value="glass" className="bg-slate-900">Glass</option>
                    <option value="e_waste" className="bg-slate-900">E-Waste</option>
                    <option value="organic" className="bg-slate-900">Organic</option>
                  </select>
                </div>

                <div className="col-span-2 space-y-1.5">
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider">Listing Title</label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. PET Bottles Scrap Bulk"
                    className="w-full bg-white/5 border border-white/10 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-xs text-white font-medium focus:outline-none transition-all"
                  />
                </div>
              </div>

              {/* Price & Quantity Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5" /> Buying Price (₹ / Ton)
                  </label>
                  <input
                    type="number"
                    step="500"
                    min="1000"
                    value={newPrice}
                    onChange={(e) => setNewPrice(parseFloat(e.target.value) || 0)}
                    className="w-full bg-emerald-500/10 border border-emerald-500/40 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-sm text-emerald-300 font-extrabold font-mono focus:outline-none transition-all"
                  />
                  {/* Quick price adjustment pill buttons */}
                  <div className="flex gap-1 pt-1">
                    <button onClick={() => setNewPrice(prev => Math.max(1000, prev - 1000))} className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-[9px] text-slate-400 font-mono border border-white/10">-₹1k</button>
                    <button onClick={() => setNewPrice(prev => prev + 1000)} className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-[9px] text-emerald-300 font-mono border border-emerald-500/30">+₹1k</button>
                    <button onClick={() => setNewPrice(prev => prev + 5000)} className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-[9px] text-emerald-300 font-mono border border-emerald-500/30">+₹5k</button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1">
                    <Scale className="w-3.5 h-3.5" /> Required Capacity (Ton)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={newQty}
                    onChange={(e) => setNewQty(parseFloat(e.target.value) || 0)}
                    className="w-full bg-cyan-500/10 border border-cyan-500/40 focus:border-cyan-400 rounded-xl px-3.5 py-2.5 text-sm text-cyan-300 font-extrabold font-mono focus:outline-none transition-all"
                  />
                </div>
              </div>

              {/* Doorstep Pickup Toggle */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-white text-xs">Include Doorstep Pickup</p>
                  <p className="text-[10px] text-slate-400">Offer doorstep pickup at facility location</p>
                </div>
                <button
                  type="button"
                  onClick={() => setNewPickup(!newPickup)}
                  className={`w-12 h-6 rounded-full p-1 transition-colors ${newPickup ? 'bg-emerald-500' : 'bg-slate-700'}`}
                >
                  <div className={`w-4 h-4 rounded-full bg-slate-950 transition-transform ${newPickup ? 'translate-x-6' : 'translate-x-0'}`} />
                </button>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider">Procurement Description & Terms</label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Specify material purity, moisture limits, delivery or pickup requirements..."
                  className="w-full bg-white/5 border border-white/10 focus:border-emerald-500 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none transition-all"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-white/10 flex gap-3">
              <button
                onClick={() => setCreateModalOpen(false)}
                className="flex-1 py-3 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-300 font-semibold text-xs border border-white/10 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveCreateReq}
                disabled={isSubmittingCreate}
                className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs shadow-lg hover:scale-105 transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {isSubmittingCreate ? 'Publishing...' : 'Publish Requirement'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  )
}
