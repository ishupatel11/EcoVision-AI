'use client'

import React, { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { 
  ShoppingBag, Search, Filter, CheckCircle2, XCircle, Clock,
  Trash2, Edit3, Star, Sparkles, MapPin, Tag, Calendar, 
  User, Building2, Ban, Eye, X, Check, ArrowUpRight,
  Layers, DollarSign, LayoutGrid, List
} from 'lucide-react'
import toast from 'react-hot-toast'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import { useAuthStore } from '@/store/authStore'
import { companyApi, PickupRequestItem, CompanyRequirementItem } from '@/lib/api/company'
import { requirementApi } from '@/lib/api/requirement'

export interface AdminMarketplaceItem {
  id: string
  title: string
  category: string
  quantity_ton: number
  price_total: number
  price_per_ton: number
  seller_name: string
  seller_email: string
  seller_phone?: string
  seller_type: 'Citizen' | 'Company'
  location: string
  city: string
  created_at: string
  status: 'active' | 'pending' | 'sold' | 'rejected'
  is_featured: boolean
  image_url?: string
}

// Category fallback images
const CATEGORY_IMAGES: Record<string, string> = {
  plastic: 'https://images.unsplash.com/photo-1526958097901-5e6d742d3371?auto=format&fit=crop&w=600&q=80',
  metal: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=600&q=80',
  e_waste: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=600&q=80',
  paper: 'https://images.unsplash.com/photo-1532153975070-2e9ab71f1b14?auto=format&fit=crop&w=600&q=80',
  glass: 'https://images.unsplash.com/photo-1516937941344-00b4e0337589?auto=format&fit=crop&w=600&q=80',
  organic: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80',
  default: 'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=600&q=80'
}

export default function AdminMarketplacePage() {
  return <AdminMarketplaceContent />
}

function AdminMarketplaceContent() {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()

  // Filter States
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [cityFilter, setCityFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sellerTypeFilter, setSellerTypeFilter] = useState('all')
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'highest_price' | 'lowest_price'>('newest')
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')

  // Edit Modal State
  const [editItem, setEditItem] = useState<AdminMarketplaceItem | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editCategory, setEditCategory] = useState('')
  const [editQuantity, setEditQuantity] = useState(0)
  const [editPrice, setEditPrice] = useState(0)
  const [editCity, setEditCity] = useState('')
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false)

  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (editItem) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [editItem])

  // Local overrides for Admin Actions (Approve/Reject/Feature/Delete/Edit)
  const [localOverrides, setLocalOverrides] = useState<Record<string, Partial<AdminMarketplaceItem>>>({})
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set())

  // Real backend queries
  const { data: requestsData, isLoading: loadingRequests } = useQuery({
    queryKey: ['admin-marketplace-requests'],
    queryFn: () => companyApi.getRequests('all'),
    refetchInterval: 15000,
  })

  const { data: requirementsData, isLoading: loadingReqs } = useQuery({
    queryKey: ['admin-marketplace-requirements'],
    queryFn: companyApi.getRequirements,
    refetchInterval: 30000,
  })

  // Normalize raw backend data into unified AdminMarketplaceItem structure
  const rawListings: AdminMarketplaceItem[] = useMemo(() => {
    const items: AdminMarketplaceItem[] = []

    // 1. Convert Citizen Pickup Requests into Marketplace Listings
    if (requestsData?.requests) {
      requestsData.requests.forEach((r: PickupRequestItem) => {
        const catKey = r.waste_category?.toLowerCase() || 'default'
        const statusMap: Record<string, 'active' | 'pending' | 'sold' | 'rejected'> = {
          pending: 'pending',
          accepted: 'active',
          pickup_scheduled: 'active',
          on_the_way: 'active',
          collected: 'active',
          completed: 'sold',
          cancelled: 'rejected'
        }

        const cityExtract = r.pickup_address?.split(',').slice(-2, -1)[0]?.trim() || r.pickup_address?.split(',').slice(-1)[0]?.trim() || 'Ahmedabad'

        items.push({
          id: `req-${r.id}`,
          title: `${r.waste_category.replace(/_/g, ' ').toUpperCase()} Waste Batch`,
          category: r.waste_category.toLowerCase(),
          quantity_ton: r.estimated_weight_ton || 0.5,
          price_total: r.total_estimated_earnings || 7500,
          price_per_ton: r.price_per_ton || 15000,
          seller_name: r.user_name || 'Citizen Supplier',
          seller_email: r.user_email || 'citizen@ecovision.ai',
          seller_phone: r.user_phone,
          seller_type: 'Citizen',
          location: r.pickup_address || 'Ahmedabad, Gujarat',
          city: cityExtract,
          created_at: r.created_at || '2026-07-30',
          status: statusMap[r.status] || 'active',
          is_featured: false,
          image_url: CATEGORY_IMAGES[catKey] || CATEGORY_IMAGES.default
        })
      })
    }

    // 2. Convert Company Requirements into Marketplace Listings
    if (requirementsData?.requirements) {
      requirementsData.requirements.forEach((req: CompanyRequirementItem) => {
        const catKey = req.waste_category?.toLowerCase() || 'plastic'
        const qty = req.quantity_required_ton || 5.0
        const price = req.price_per_ton || 25000
        items.push({
          id: `comp-req-${req.id}`,
          title: req.waste_type_title || `${req.waste_category.toUpperCase()} Bulk Requirement`,
          category: req.waste_category.toLowerCase(),
          quantity_ton: qty,
          price_total: price * qty,
          price_per_ton: price,
          seller_name: req.company_name || 'Verified Recycler',
          seller_email: 'recycler@ecovision.ai',
          seller_type: 'Company',
          location: 'GIDC Vatva Industrial Estate, Ahmedabad',
          city: 'Ahmedabad',
          created_at: req.created_at || '2026-07-28',
          status: 'active',
          is_featured: true,
          image_url: CATEGORY_IMAGES[catKey] || CATEGORY_IMAGES.default
        })
      })
    }

    return items
  }, [requestsData, requirementsData])

  // All listings directly from database
  const allListings = rawListings

  // Compute Summary KPI Stats
  const kpiStats = useMemo(() => {
    const total = allListings.length
    const active = allListings.filter((i) => i.status === 'active').length
    const pending = allListings.filter((i) => i.status === 'pending').length
    const sold = allListings.filter((i) => i.status === 'sold').length
    const featured = allListings.filter((i) => i.is_featured).length
    return { total, active, pending, sold, featured }
  }, [allListings])

  // Extract unique cities for filter dropdown
  const uniqueCities = useMemo(() => {
    const cities = new Set<string>()
    allListings.forEach((item) => {
      if (item.city) cities.add(item.city)
    })
    return Array.from(cities)
  }, [allListings])

  // Filter & Sort listings
  const filteredListings = useMemo(() => {
    return allListings
      .filter((item) => {
        // Search query
        if (
          search &&
          !item.title.toLowerCase().includes(search.toLowerCase()) &&
          !item.seller_name.toLowerCase().includes(search.toLowerCase()) &&
          !item.location.toLowerCase().includes(search.toLowerCase())
        ) {
          return false
        }
        // Category filter
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
        // City filter
        if (cityFilter !== 'all' && item.city !== cityFilter) return false
        // Status filter
        if (statusFilter !== 'all') {
          if (statusFilter === 'featured') {
            if (!item.is_featured) return false
          } else if (item.status !== statusFilter) {
            return false
          }
        }
        // Seller type filter
        if (sellerTypeFilter !== 'all' && item.seller_type !== sellerTypeFilter) return false

        return true
      })
      .sort((a, b) => {
        if (sortOrder === 'newest') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        if (sortOrder === 'oldest') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        if (sortOrder === 'highest_price') return b.price_total - a.price_total
        if (sortOrder === 'lowest_price') return a.price_total - b.price_total
        return 0
      })
  }, [allListings, search, categoryFilter, cityFilter, statusFilter, sellerTypeFilter, sortOrder])

  // Real Admin Actions Handlers connected to PostgreSQL Backend
  const handleApprove = async (id: string, title: string) => {
    try {
      await requirementApi.executeListingAction(id, 'approve')
      toast.success(`Listing "${title}" approved & activated!`)
      queryClient.invalidateQueries({ queryKey: ['admin-marketplace-requests'] })
      queryClient.invalidateQueries({ queryKey: ['admin-marketplace-requirements'] })
    } catch {
      toast.error('Failed to approve listing.')
    }
  }

  const handleReject = async (id: string, title: string) => {
    try {
      await requirementApi.executeListingAction(id, 'reject')
      toast.error(`Listing "${title}" rejected.`)
      queryClient.invalidateQueries({ queryKey: ['admin-marketplace-requests'] })
      queryClient.invalidateQueries({ queryKey: ['admin-marketplace-requirements'] })
    } catch {
      toast.error('Failed to reject listing.')
    }
  }

  const handleToggleFeature = async (id: string, title: string, currentFeatured: boolean) => {
    try {
      await requirementApi.executeListingAction(id, 'toggle_feature')
      toast.success(`Listing "${title}" ${!currentFeatured ? 'marked as Featured' : 'unfeatured'}.`)
      queryClient.invalidateQueries({ queryKey: ['admin-marketplace-requirements'] })
    } catch {
      toast.error('Failed to update feature status.')
    }
  }

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to delete listing "${title}"?`)) return
    try {
      await requirementApi.executeListingAction(id, 'delete')
      toast.success(`Listing "${title}" deleted successfully.`)
      queryClient.invalidateQueries({ queryKey: ['admin-marketplace-requests'] })
      queryClient.invalidateQueries({ queryKey: ['admin-marketplace-requirements'] })
    } catch {
      toast.error('Failed to delete listing.')
    }
  }

  const handleEditClick = (item: AdminMarketplaceItem) => {
    setEditItem(item)
    setEditTitle(item.title)
    setEditCategory(item.category)
    setEditCity(item.city)
    setEditQuantity(item.quantity_ton)
    setEditPrice(item.price_total)
  }

  const handleSaveEdit = async () => {
    if (!editItem) return
    setIsSubmittingEdit(true)
    try {
      await requirementApi.updateListing(editItem.id, {
        title: editTitle,
        category: editCategory,
        city: editCity,
        quantity_ton: Number(editQuantity),
        price_total: Number(editPrice),
      })
      setIsSubmittingEdit(false)
      setEditItem(null)
      toast.success('Marketplace item updated successfully')
      queryClient.invalidateQueries({ queryKey: ['admin-marketplace-requests'] })
      queryClient.invalidateQueries({ queryKey: ['admin-marketplace-requirements'] })
    } catch {
      setIsSubmittingEdit(false)
      toast.error('Failed to update marketplace listing.')
    }
  }

  const isLoading = loadingRequests || loadingReqs

  return (
    <div className="max-w-7xl mx-auto space-y-5 animate-fade-in font-poppins px-4 sm:px-6 lg:px-8 py-6">

      {/* ══════════════════════════════════════════════
          COMPACT HERO HEADER (-40% height)
      ══════════════════════════════════════════════ */}
      <div className="relative overflow-hidden rounded-2xl border border-cyan-500/20 shadow-[0_8px_40px_rgba(6,182,212,0.08)]"
        style={{ background: 'linear-gradient(135deg, rgba(8,12,26,0.98) 0%, rgba(6,12,24,0.98) 60%, rgba(4,14,28,0.98) 100%)' }}>
        {/* Ambient glow blobs */}
        <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full blur-3xl pointer-events-none opacity-30"
          style={{ background: 'radial-gradient(circle, rgba(6,182,212,0.25) 0%, transparent 70%)' }} />
        <div className="absolute -bottom-8 -left-8 w-48 h-48 rounded-full blur-3xl pointer-events-none opacity-20"
          style={{ background: 'radial-gradient(circle, rgba(34,197,94,0.2) 0%, transparent 70%)' }} />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5">
          <div className="flex items-center gap-4">
            {/* Icon badge */}
            <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-lg"
              style={{ background: 'linear-gradient(135deg, rgba(6,182,212,0.2), rgba(6,182,212,0.06))', border: '1px solid rgba(6,182,212,0.25)' }}>
              <ShoppingBag className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-cyan-400/80">Super Admin</span>
                <span className="w-1 h-1 rounded-full bg-cyan-500/40" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Marketplace Control</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-tight">
                Recycling Marketplace
              </h1>
              <p className="text-xs text-slate-400 mt-0.5 hidden sm:block">
                Monitor, approve, feature, edit and manage waste listings from citizens & companies.
              </p>
            </div>
          </div>

          {/* Right-side stats strip */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <div className="flex items-center gap-2 px-4 py-2 rounded-xl border border-cyan-500/20 text-xs"
              style={{ background: 'rgba(6,182,212,0.06)' }}>
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-slate-400">Total</span>
              <span className="font-extrabold text-white font-mono text-sm">{kpiStats.total}</span>
            </div>
            {kpiStats.pending > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-500/25 text-xs"
                style={{ background: 'rgba(245,158,11,0.06)' }}>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                <span className="font-bold text-amber-300 font-mono">{kpiStats.pending}</span>
                <span className="text-amber-400/70">Pending</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════
          SINGLE KPI STRIP (No Duplicates)
      ══════════════════════════════════════════════ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Total Listings',
            value: kpiStats.total,
            icon: <ShoppingBag className="w-4 h-4" />,
            sub: 'All postings',
            accentColor: 'rgba(6,182,212,1)',
            borderCss: 'border-white/[0.06]',
            bgCss: 'rgba(255,255,255,0.02)',
            textColor: 'text-white',
            iconBg: 'rgba(6,182,212,0.12)',
            iconColor: 'text-cyan-400',
          },
          {
            label: 'Active',
            value: kpiStats.active,
            icon: <CheckCircle2 className="w-4 h-4" />,
            sub: 'Published & live',
            accentColor: 'rgba(34,197,94,1)',
            borderCss: 'border-emerald-500/20',
            bgCss: 'rgba(34,197,94,0.04)',
            textColor: 'text-emerald-400',
            iconBg: 'rgba(34,197,94,0.12)',
            iconColor: 'text-emerald-400',
          },
          {
            label: 'Pending Approval',
            value: kpiStats.pending,
            icon: <Clock className="w-4 h-4" />,
            sub: 'Awaiting review',
            accentColor: 'rgba(245,158,11,1)',
            borderCss: 'border-amber-500/20',
            bgCss: 'rgba(245,158,11,0.04)',
            textColor: 'text-amber-400',
            iconBg: 'rgba(245,158,11,0.12)',
            iconColor: 'text-amber-400',
          },
          {
            label: 'Sold / Completed',
            value: kpiStats.sold,
            icon: <DollarSign className="w-4 h-4" />,
            sub: 'Transactions done',
            accentColor: 'rgba(168,85,247,1)',
            borderCss: 'border-purple-500/20',
            bgCss: 'rgba(168,85,247,0.04)',
            textColor: 'text-purple-400',
            iconBg: 'rgba(168,85,247,0.12)',
            iconColor: 'text-purple-400',
          },
        ].map((stat) => (
          <div key={stat.label}
            className={`group relative p-4 rounded-2xl border backdrop-blur-xl overflow-hidden cursor-default transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${stat.borderCss}`}
            style={{ background: stat.bgCss }}
          >
            {/* Subtle hover shimmer */}
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-400 pointer-events-none"
              style={{ background: 'radial-gradient(circle at top right, rgba(255,255,255,0.03), transparent 60%)' }} />
            <div className="flex items-center justify-between mb-3">
              <span className={`text-[10px] font-bold uppercase tracking-widest ${stat.iconColor} opacity-80`}>{stat.label}</span>
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${stat.iconColor}`}
                style={{ background: stat.iconBg }}>
                {stat.icon}
              </div>
            </div>
            <div className={`text-2xl font-extrabold font-mono ${stat.textColor}`}>{stat.value}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">{stat.sub}</div>
            {/* Bottom accent line */}
            <div className="absolute bottom-0 left-0 right-0 h-[1.5px] opacity-0 group-hover:opacity-100 transition-all duration-300"
              style={{ background: `linear-gradient(to right, transparent, ${stat.accentColor}, transparent)` }} />
          </div>
        ))}
      </div>

      {/* ══════════════════════════════════════════════
          PREMIUM FILTER TOOLBAR
      ══════════════════════════════════════════════ */}
      <div className="rounded-2xl border border-white/[0.06] backdrop-blur-xl overflow-hidden"
        style={{ background: 'rgba(8,12,26,0.92)' }}>

        {/* Top row: Search + count + toggle */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 px-5 py-4">
          {/* Search */}
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search listing, seller, or location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none transition-all duration-200 border border-white/[0.06] focus:border-cyan-500/40 focus:bg-white/[0.04]"
              style={{ background: 'rgba(255,255,255,0.03)' }}
            />
          </div>

          {/* Right: result count + view toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-slate-500 font-mono hidden sm:block">
              <strong className="text-white">{filteredListings.length}</strong> results
            </span>
            {/* Grid / List toggle */}
            <div className="flex items-center p-1 rounded-xl gap-0.5 border border-white/[0.06]"
              style={{ background: 'rgba(255,255,255,0.02)' }}>
              <button
                onClick={() => setViewMode('grid')}
                id="marketplace-grid-toggle"
                title="Grid View"
                className={`p-2 rounded-lg transition-all duration-200 ${viewMode === 'grid'
                  ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                id="marketplace-list-toggle"
                title="Table View"
                className={`p-2 rounded-lg transition-all duration-200 ${viewMode === 'table'
                  ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-white/[0.04]" />

        {/* Filter dropdowns row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 px-5 py-4">
          {[
            {
              label: 'Category', value: categoryFilter,
              onChange: (v: string) => setCategoryFilter(v),
              options: [
                { value: 'all', label: 'All Categories' },
                { value: 'plastic', label: '♻ Plastic' },
                { value: 'metal', label: '⚙ Metal' },
                { value: 'paper', label: '📄 Paper' },
                { value: 'glass', label: '🔵 Glass' },
                { value: 'e_waste', label: '💻 E-Waste' },
                { value: 'organic', label: '🌱 Organic' },
              ]
            },
            {
              label: 'City', value: cityFilter,
              onChange: (v: string) => setCityFilter(v),
              options: [
                { value: 'all', label: 'All Cities' },
                ...uniqueCities.map(c => ({ value: c, label: c }))
              ]
            },
            {
              label: 'Status', value: statusFilter,
              onChange: (v: string) => setStatusFilter(v),
              options: [
                { value: 'all', label: 'All Statuses' },
                { value: 'active', label: '✅ Active' },
                { value: 'pending', label: '⏳ Pending' },
                { value: 'sold', label: '✔ Sold' },
                { value: 'rejected', label: '✗ Rejected' },
                { value: 'featured', label: '⭐ Featured' },
              ]
            },
            {
              label: 'Seller Type', value: sellerTypeFilter,
              onChange: (v: string) => setSellerTypeFilter(v),
              options: [
                { value: 'all', label: 'All Sellers' },
                { value: 'Citizen', label: '👤 Citizens' },
                { value: 'Company', label: '🏢 Companies' },
              ]
            },
            {
              label: 'Sort By', value: sortOrder,
              onChange: (v: string) => setSortOrder(v as any),
              options: [
                { value: 'newest', label: 'Newest First' },
                { value: 'oldest', label: 'Oldest First' },
                { value: 'highest_price', label: 'Price: High→Low' },
                { value: 'lowest_price', label: 'Price: Low→High' },
              ]
            },
          ].map((filter) => (
            <div key={filter.label} className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block pl-0.5">{filter.label}</label>
              <select
                value={filter.value}
                onChange={(e) => filter.onChange(e.target.value)}
                className="w-full rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500/30 transition-all duration-200 border border-white/[0.06] appearance-none cursor-pointer hover:border-white/[0.12]"
                style={{ background: 'rgba(255,255,255,0.04)' }}
              >
                {filter.options.map(o => (
                  <option key={o.value} value={o.value} style={{ background: '#080c1a' }}>{o.label}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>

      {/* ══════════════════════════════════════════════
          LISTINGS STREAM
      ══════════════════════════════════════════════ */}
      {isLoading ? (
        <div className="py-20 text-center space-y-4">
          <div className="relative mx-auto w-12 h-12">
            <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin" />
            <div className="absolute inset-2 rounded-full border border-emerald-500/20 border-t-emerald-400 animate-spin" style={{ animationDuration: '1.5s', animationDirection: 'reverse' }} />
          </div>
          <p className="text-sm text-slate-400">Loading marketplace listings...</p>
        </div>
      ) : filteredListings.length === 0 ? (
        <div className="py-20 rounded-2xl text-center space-y-4 border border-white/[0.05]"
          style={{ background: 'rgba(8,12,26,0.7)' }}>
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto"
            style={{ background: 'rgba(6,182,212,0.08)', border: '1px solid rgba(6,182,212,0.15)' }}>
            <ShoppingBag className="w-6 h-6 text-cyan-400 opacity-60" />
          </div>
          <h3 className="text-base font-bold text-white">No listings match your filters</h3>
          <p className="text-sm text-slate-500 max-w-xs mx-auto">Try adjusting the search or filter options.</p>
        </div>
      ) : viewMode === 'grid' ? (

        /* ─────────────── PREMIUM GRID VIEW ─────────────── */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredListings.map((item) => (
            <div
              key={item.id}
              className={`group relative rounded-2xl overflow-hidden flex flex-col transition-all duration-300 ease-out cursor-default
                hover:-translate-y-1.5 hover:shadow-[0_20px_50px_rgba(0,0,0,0.45)]
                ${item.is_featured
                  ? 'border border-amber-400/25 shadow-[0_0_24px_rgba(251,191,36,0.05)]'
                  : 'border border-white/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.25)]'
                }`}
              style={{ background: item.is_featured ? 'rgba(18,14,8,0.94)' : 'rgba(8,12,24,0.92)', backdropFilter: 'blur(20px)' }}
            >
              {/* Featured top-glow accent */}
              {item.is_featured && (
                <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-amber-400/60 to-transparent" />
              )}

              {/* ── Image Section ── */}
              <div className="relative h-44 overflow-hidden">
                <img
                  src={item.image_url}
                  alt={item.title}
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 opacity-80"
                />
                {/* Gradient overlay */}
                <div className="absolute inset-0"
                  style={{ background: 'linear-gradient(to top, rgba(8,12,24,0.98) 0%, rgba(8,12,24,0.45) 45%, rgba(8,12,24,0.05) 80%, transparent 100%)' }} />

                {/* Status badge — top left */}
                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wide shadow-lg backdrop-blur-md border ${
                    item.status === 'active'  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25' :
                    item.status === 'pending' ? 'bg-amber-500/15  text-amber-300  border-amber-400/25'   :
                    item.status === 'sold'    ? 'bg-purple-500/15 text-purple-300 border-purple-400/25'  :
                                               'bg-red-500/15    text-red-300    border-red-400/25'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      item.status === 'active'  ? 'bg-emerald-400 animate-pulse' :
                      item.status === 'pending' ? 'bg-amber-400  animate-pulse' :
                      item.status === 'sold'    ? 'bg-purple-400' : 'bg-red-400'
                    }`} />
                    {item.status}
                  </span>
                  {item.is_featured && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400 text-slate-900 text-[9px] font-extrabold shadow-md">
                      <Star className="w-2.5 h-2.5 fill-slate-900" /> Featured
                    </span>
                  )}
                </div>

                {/* Seller type — top right */}
                <div className="absolute top-3 right-3">
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-bold border shadow-lg backdrop-blur-md ${
                    item.seller_type === 'Company'
                      ? 'bg-violet-500/15 text-violet-300 border-violet-400/25'
                      : 'bg-cyan-500/15   text-cyan-300   border-cyan-400/25'
                  }`}>
                    {item.seller_type === 'Company' ? <Building2 className="w-2.5 h-2.5" /> : <User className="w-2.5 h-2.5" />}
                    {item.seller_type}
                  </span>
                </div>

                {/* Category chip — bottom left */}
                <div className="absolute bottom-3 left-3">
                  <span className="px-2.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-widest border border-white/10 text-slate-300 backdrop-blur-md"
                    style={{ background: 'rgba(8,12,24,0.8)' }}>
                    {item.category.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              {/* ── Card Body ── */}
              <div className="flex flex-col flex-1 p-4 gap-3">

                {/* Title + Price */}
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-white leading-snug group-hover:text-cyan-300 transition-colors duration-200 line-clamp-2 flex-1">
                    {item.title}
                  </h3>
                  <div className="text-right shrink-0">
                    <div className="text-base font-extrabold font-mono text-emerald-400 leading-none">
                      ₹{item.price_total.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                      ₹{item.price_per_ton}/Ton
                    </div>
                  </div>
                </div>

                {/* Metric Pills row */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-xl border border-white/[0.05]" style={{ background: 'rgba(255,255,255,0.02)' }}>
                    <span className="text-[8px] text-slate-500 font-bold uppercase tracking-widest block">Quantity</span>
                    <span className="text-xs font-bold text-white font-mono">{item.quantity_ton} Ton</span>
                  </div>
                  <div className="p-2.5 rounded-xl border border-white/[0.05]" style={{ background: 'rgba(255,255,255,0.02)' }}>
                    <span className="text-[8px] text-slate-500 font-bold uppercase tracking-widest block">Seller</span>
                    <span className="text-xs font-bold text-cyan-300 truncate block" title={item.seller_name}>{item.seller_name}</span>
                  </div>
                </div>

                {/* Meta row */}
                <div className="space-y-1 text-[10px]">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <MapPin className="w-3 h-3 text-cyan-400 shrink-0" />
                    <span className="truncate">{item.location}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-500 font-mono">
                    <Calendar className="w-3 h-3 text-amber-400/70 shrink-0" />
                    <span>{item.created_at}</span>
                  </div>
                </div>
              </div>

              {/* ── Admin Action Bar ── */}
              <div className="px-4 pb-4 pt-0 flex items-center justify-between gap-2 border-t border-white/[0.05] pt-3">
                {/* Left: icon actions */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleToggleFeature(item.id, item.title, item.is_featured)}
                    title={item.is_featured ? 'Unfeature' : 'Feature Listing'}
                    className={`w-8 h-8 rounded-xl flex items-center justify-center border transition-all duration-200 hover:scale-110 active:scale-95 ${
                      item.is_featured
                        ? 'bg-amber-400/12 border-amber-400/35 text-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.15)]'
                        : 'bg-white/[0.03] border-white/[0.06] text-slate-500 hover:text-amber-300 hover:border-amber-400/30'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${item.is_featured ? 'fill-amber-300' : ''}`} />
                  </button>
                  <button
                    onClick={() => handleEditClick(item)}
                    title="Edit Listing"
                    className="w-8 h-8 rounded-xl flex items-center justify-center border border-cyan-500/20 bg-cyan-500/[0.06] text-cyan-400 hover:bg-cyan-500/15 hover:scale-110 active:scale-95 transition-all duration-200"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(item.id, item.title)}
                    title="Delete Listing"
                    className="w-8 h-8 rounded-xl flex items-center justify-center border border-red-500/20 bg-red-500/[0.05] text-red-400 hover:bg-red-500/15 hover:scale-110 active:scale-95 transition-all duration-200"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Right: Approve / Reject */}
                <div className="flex items-center gap-1.5">
                  {item.status !== 'active' && (
                    <button
                      onClick={() => handleApprove(item.id, item.title)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold text-slate-950 hover:scale-105 active:scale-95 transition-all duration-200 shadow"
                      style={{ background: 'linear-gradient(135deg, #10b981, #34d399)' }}
                    >
                      <Check className="w-3 h-3" /> Approve
                    </button>
                  )}
                  {item.status !== 'rejected' && item.status !== 'active' && (
                    <button
                      onClick={() => handleReject(item.id, item.title)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-semibold text-red-300 border border-red-500/20 hover:bg-red-500/10 hover:scale-105 active:scale-95 transition-all duration-200"
                    >
                      <X className="w-3 h-3" /> Reject
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

      ) : (
        /* ─────────────── PREMIUM TABLE VIEW ─────────────── */
        <div className="rounded-2xl overflow-hidden border border-white/[0.06] shadow-xl"
          style={{ background: 'rgba(8,12,24,0.92)', backdropFilter: 'blur(20px)' }}>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/[0.05]" style={{ background: 'rgba(255,255,255,0.018)' }}>
                  {['Listing', 'Category', 'Qty / Price', 'Seller', 'Location', 'Status', 'Actions'].map((h, i) => (
                    <th key={h} className={`px-4 py-3.5 text-[9px] font-bold uppercase tracking-widest text-slate-500 ${i === 6 ? 'text-right' : ''}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filteredListings.map((item) => (
                  <tr key={item.id} className="group transition-colors duration-150 hover:bg-white/[0.02]">

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <img src={item.image_url} alt={item.title}
                          className="w-9 h-9 rounded-xl object-cover shrink-0 border border-white/[0.06] group-hover:scale-105 transition-transform duration-200" />
                        <div>
                          <div className="text-sm font-bold text-white flex items-center gap-1.5">
                            {item.title}
                            {item.is_featured && <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />}
                          </div>
                          <div className="text-[9px] text-slate-600 font-mono mt-0.5">#{item.id.slice(0, 16)}</div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span className="px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider font-mono text-cyan-300 border border-cyan-500/15"
                        style={{ background: 'rgba(6,182,212,0.07)' }}>
                        {item.category.replace(/_/g, ' ')}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="text-sm font-extrabold text-emerald-400 font-mono">₹{item.price_total.toLocaleString()}</div>
                      <div className="text-[9px] text-slate-500 font-mono">{item.quantity_ton} Ton · ₹{item.price_per_ton}/Ton</div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="text-sm font-semibold text-white leading-tight">{item.seller_name}</div>
                      <span className={`inline-block text-[8px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider mt-0.5 ${
                        item.seller_type === 'Company' ? 'bg-violet-500/12 text-violet-300' : 'bg-cyan-500/12 text-cyan-300'
                      }`}>
                        {item.seller_type}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="text-sm text-white font-medium">{item.city}</div>
                      <div className="text-[9px] text-slate-500 truncate max-w-[130px]">{item.location}</div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wide border ${
                        item.status === 'active'  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-400/20' :
                        item.status === 'pending' ? 'bg-amber-500/10  text-amber-300  border-amber-400/20'   :
                        item.status === 'sold'    ? 'bg-purple-500/10 text-purple-300 border-purple-400/20'  :
                                                   'bg-red-500/10    text-red-300    border-red-400/20'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          item.status === 'active' ? 'bg-emerald-400 animate-pulse' :
                          item.status === 'pending' ? 'bg-amber-400 animate-pulse' :
                          item.status === 'sold' ? 'bg-purple-400' : 'bg-red-400'
                        }`} />
                        {item.status}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleToggleFeature(item.id, item.title, item.is_featured)}
                          title="Toggle Feature"
                          className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-all duration-200 hover:scale-110 ${
                            item.is_featured ? 'bg-amber-400/12 border-amber-400/30 text-amber-300' : 'bg-white/[0.03] border-white/[0.06] text-slate-500 hover:text-amber-300'
                          }`}
                        >
                          <Star className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleEditClick(item)}
                          title="Edit"
                          className="w-7 h-7 rounded-lg flex items-center justify-center border border-cyan-500/20 bg-cyan-500/[0.06] text-cyan-400 hover:bg-cyan-500/15 hover:scale-110 transition-all duration-200"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id, item.title)}
                          title="Delete"
                          className="w-7 h-7 rounded-lg flex items-center justify-center border border-red-500/20 bg-red-500/[0.05] text-red-400 hover:bg-red-500/15 hover:scale-110 transition-all duration-200"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                        {item.status !== 'active' && (
                          <button
                            onClick={() => handleApprove(item.id, item.title)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-slate-950 hover:scale-105 active:scale-95 transition-all duration-200 shadow ml-0.5"
                            style={{ background: 'linear-gradient(135deg, #10b981, #34d399)' }}
                          >
                            <Check className="w-3 h-3" /> Approve
                          </button>
                        )}
                      </div>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          EDIT LISTING MODAL
      ══════════════════════════════════════════════ */}
      {mounted && editItem && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 backdrop-blur-lg animate-fade-in"
          style={{ background: 'rgba(4,6,16,0.85)' }} onClick={() => setEditItem(null)}>
          <div className="w-full max-w-md rounded-2xl border border-white/[0.08] p-6 space-y-5 shadow-2xl max-h-[calc(100vh-2rem)] overflow-y-auto my-auto"
            style={{ background: 'rgba(10,14,28,0.98)', backdropFilter: 'blur(28px)' }} onClick={(e) => e.stopPropagation()}>

            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.06]">
              <h3 className="text-base font-bold text-white flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl flex items-center justify-center"
                  style={{ background: 'rgba(6,182,212,0.1)', border: '1px solid rgba(6,182,212,0.2)' }}>
                  <Edit3 className="w-4 h-4 text-cyan-400" />
                </span>
                Edit Listing
              </h3>
              <button
                onClick={() => setEditItem(null)}
                className="w-8 h-8 rounded-xl flex items-center justify-center border border-white/[0.08] text-slate-400 hover:text-white hover:bg-white/[0.06] transition-all duration-150"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Fields */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block">Listing Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl px-4 py-2.5 text-sm text-white border border-white/[0.07] focus:outline-none focus:border-cyan-500/40 transition-colors duration-200"
                  style={{ background: 'rgba(255,255,255,0.04)' }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block">Category</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full rounded-xl px-3 py-2.5 text-sm text-white border border-white/[0.07] focus:outline-none focus:border-cyan-500/40 transition-colors duration-200 appearance-none"
                    style={{ background: 'rgba(255,255,255,0.04)' }}
                  >
                    <option value="plastic" style={{ background: '#080c1a' }}>Plastic</option>
                    <option value="metal"   style={{ background: '#080c1a' }}>Metal</option>
                    <option value="paper"   style={{ background: '#080c1a' }}>Paper</option>
                    <option value="glass"   style={{ background: '#080c1a' }}>Glass</option>
                    <option value="e_waste" style={{ background: '#080c1a' }}>E-Waste</option>
                    <option value="organic" style={{ background: '#080c1a' }}>Organic</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block">City</label>
                  <input
                    type="text"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    className="w-full rounded-xl px-3 py-2.5 text-sm text-white border border-white/[0.07] focus:outline-none focus:border-cyan-500/40 transition-colors duration-200"
                    style={{ background: 'rgba(255,255,255,0.04)' }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block">Quantity (Tons)</label>
                  <input
                    type="number"
                    value={editQuantity}
                    onChange={(e) => setEditQuantity(Number(e.target.value))}
                    className="w-full rounded-xl px-3 py-2.5 text-sm text-white border border-white/[0.07] focus:outline-none focus:border-cyan-500/40 transition-colors duration-200 font-mono"
                    style={{ background: 'rgba(255,255,255,0.04)' }}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block">Total Price (₹)</label>
                  <input
                    type="number"
                    value={editPrice}
                    onChange={(e) => setEditPrice(Number(e.target.value))}
                    className="w-full rounded-xl px-3 py-2.5 text-sm text-white border border-white/[0.07] focus:outline-none focus:border-cyan-500/40 transition-colors duration-200 font-mono"
                    style={{ background: 'rgba(255,255,255,0.04)' }}
                  />
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.06]">
              <button
                onClick={() => setEditItem(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 border border-white/[0.08] hover:bg-white/[0.05] hover:text-white transition-all duration-200"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={isSubmittingEdit}
                className="px-5 py-2 rounded-xl text-sm font-bold text-slate-950 shadow-lg hover:shadow-cyan-500/20 hover:scale-105 active:scale-95 transition-all duration-200 disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg, #06b6d4, #22d3ee)' }}
              >
                {isSubmittingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>

          </div>
        </div>,
        document.body
      )}

    </div>
  )
}
