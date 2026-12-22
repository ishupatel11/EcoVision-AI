'use client'

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import dynamic from 'next/dynamic'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import type { RecyclingCenter } from '@/types'
import type { MapCameraTrigger } from '@/components/maps/RecyclingMap'
import {
  MapPin,
  Search,
  Navigation,
  Clock,
  Phone,
  Star,
  Award,
  Filter,
  Sparkles,
  ExternalLink,
  CheckCircle2,
  Globe,
  Crosshair,
  Truck,
  ShieldCheck,
  IndianRupee,
  Building2,
  Warehouse,
  Bookmark,
  X,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  ArrowUpDown,
} from 'lucide-react'
import api from '@/lib/api'
import { requirementApi } from '@/lib/api/requirement'
import { useAuthStore } from '@/store/authStore'
import { useGeolocation } from '@/hooks/useGeolocation'
import ProtectedRoute from '@/components/layout/ProtectedRoute'

const RecyclingMapComponent = dynamic(
  () => import('@/components/maps/RecyclingMap'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full min-h-[540px] rounded-3xl bg-slate-900/80 flex items-center justify-center border border-white/10">
        <div className="text-center space-y-2">
          <Sparkles className="w-8 h-8 text-emerald-400 animate-spin mx-auto" />
          <p className="text-xs font-poppins font-medium text-slate-400">
            Loading Interactive Circular Map...
          </p>
        </div>
      </div>
    ),
  }
)

const CITY_COORDINATES: Record<string, { lat: number; lng: number; label: string }> = {
  ahmedabad: { lat: 23.0225, lng: 72.5714, label: 'Ahmedabad, Gujarat' },
  surat: { lat: 21.1702, lng: 72.8311, label: 'Surat, Gujarat' },
  vadodara: { lat: 22.3072, lng: 73.1812, label: 'Vadodara, Gujarat' },
  rajkot: { lat: 22.3039, lng: 70.8022, label: 'Rajkot, Gujarat' },
  gandhinagar: { lat: 23.2156, lng: 72.6369, label: 'Gandhinagar, Gujarat' },
  mumbai: { lat: 19.076, lng: 72.8777, label: 'Mumbai, Maharashtra' },
  pune: { lat: 18.5204, lng: 73.8567, label: 'Pune, Maharashtra' },
  bengaluru: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru, Karnataka' },
  bangalore: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru, Karnataka' },
  delhi: { lat: 28.6139, lng: 77.209, label: 'New Delhi, Delhi' },
  'new delhi': { lat: 28.6139, lng: 77.209, label: 'New Delhi, Delhi' },
  hyderabad: { lat: 17.385, lng: 78.4867, label: 'Hyderabad, Telangana' },
  chennai: { lat: 13.0827, lng: 80.2707, label: 'Chennai, Tamil Nadu' },
  jaipur: { lat: 26.9124, lng: 75.7873, label: 'Jaipur, Rajasthan' },
  kanpur: { lat: 26.4499, lng: 80.3319, label: 'Kanpur, Uttar Pradesh' },
  nagpur: { lat: 21.1458, lng: 79.0882, label: 'Nagpur, Maharashtra' },
  roorkee: { lat: 29.8543, lng: 77.888, label: 'Roorkee, Uttarakhand' },
  patna: { lat: 25.5941, lng: 85.1376, label: 'Patna, Bihar' },
  gurgaon: { lat: 28.4595, lng: 77.0266, label: 'Gurgaon, Haryana' },
  noida: { lat: 28.5355, lng: 77.391, label: 'Noida, Uttar Pradesh' },
}

const QUICK_CITIES = [
  { key: 'all_india', label: 'All India' },
  { key: 'ahmedabad', label: 'Ahmedabad' },
  { key: 'surat', label: 'Surat' },
  { key: 'vadodara', label: 'Vadodara' },
  { key: 'rajkot', label: 'Rajkot' },
  { key: 'mumbai', label: 'Mumbai' },
  { key: 'pune', label: 'Pune' },
  { key: 'delhi', label: 'Delhi' },
  { key: 'bengaluru', label: 'Bengaluru' },
  { key: 'hyderabad', label: 'Hyderabad' },
  { key: 'chennai', label: 'Chennai' },
  { key: 'jaipur', label: 'Jaipur' },
]

const CATEGORIES = [
  { id: 'all', label: 'All Streams', icon: '🌐' },
  { id: 'e_waste', label: 'E-Waste & Tech', icon: '⚡' },
  { id: 'battery', label: 'Batteries', icon: '🔋' },
  { id: 'plastic_bottle', label: 'Plastics & PET', icon: '🍾' },
  { id: 'metal', label: 'Metals & Scrap', icon: '⚙️' },
  { id: 'paper', label: 'Paper & Pulp', icon: '📦' },
  { id: 'organic_waste', label: 'Organic & Bio', icon: '🌿' },
  { id: 'clothes', label: 'Textiles', icon: '👕' },
  { id: 'glass', label: 'Glass', icon: '🍷' },
]

function matchesCategoryFilter(center: RecyclingCenter, catId: string): boolean {
  if (catId === 'all') return true
  const rawCats = (center.accepted_categories || []).map((cat) => cat.toLowerCase())
  const typesLower = (center.acceptedTypes || []).map((t) => t.toLowerCase())
  const cType = (center.center_type || '').toLowerCase()
  const cName = (center.name || '').toLowerCase()
  const target = catId.toLowerCase()
  const targetPretty = target.replace('_', ' ')

  return (
    rawCats.some((cat) => cat === target || cat.includes(target)) ||
    typesLower.some((t) => t.includes(targetPretty) || t.includes(target)) ||
    cType.includes(targetPretty) ||
    cName.includes(targetPretty) ||
    (catId === 'e_waste' &&
      (typesLower.some((t) => t.includes('electronics') || t.includes('battery')) ||
        cType.includes('e-waste') ||
        cType.includes('it asset') ||
        cType.includes('hazard'))) ||
    (catId === 'battery' &&
      (rawCats.includes('battery') || cType.includes('battery') || cType.includes('li-ion'))) ||
    (catId === 'plastic_bottle' &&
      (typesLower.some((t) => t.includes('plastic')) || cType.includes('plastic') || cType.includes('pet'))) ||
    (catId === 'metal' &&
      (typesLower.some((t) => t.includes('metal') || t.includes('aluminum') || t.includes('can')) ||
        cType.includes('metal') ||
        cType.includes('scrap') ||
        cType.includes('lead'))) ||
    (catId === 'paper' &&
      (typesLower.some((t) => t.includes('paper') || t.includes('corrugated') || t.includes('cardboard')) ||
        cType.includes('paper') ||
        cType.includes('pulp'))) ||
    (catId === 'organic_waste' &&
      (typesLower.some((t) => t.includes('organic') || t.includes('compost') || t.includes('food')) ||
        cType.includes('organic') ||
        cType.includes('solid waste') ||
        cType.includes('biomedical') ||
        cType.includes('carbon')))
  )
}

export default function MapPage() {
  return (
    <ProtectedRoute>
      <MapPageContent />
    </ProtectedRoute>
  )
}

function MapPageContent() {
  const { user } = useAuthStore()
  const geo = useGeolocation()
  const queryClient = useQueryClient()

  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [facilityKindFilter, setFacilityKindFilter] = useState<'all' | 'company' | 'depot' | 'saved'>('all')
  const [radiusFilterKm, setRadiusFilterKm] = useState<number | null>(null)
  const [sortBy, setSortBy] = useState<'distance' | 'price' | 'rating'>('distance')
  const [searchQuery, setSearchQuery] = useState('')

  const [userLat, setUserLat] = useState<number>(23.0225)
  const [userLng, setUserLng] = useState<number>(72.5714)
  const [activeCityKey, setActiveCityKey] = useState<string>('all_india')
  const [locationLabel, setLocationLabel] = useState<string>('Ahmedabad, Gujarat (Default)')
  const [gpsLoading, setGpsLoading] = useState(false)
  const [manualLocationSet, setManualLocationSet] = useState(false)

  const [selectedCenter, setSelectedCenter] = useState<RecyclingCenter | null>(null)
  const [mapExpanded, setMapExpanded] = useState(false)
  const [cameraTrigger, setCameraTrigger] = useState<MapCameraTrigger>({ mode: 'fit_all', seq: 0 })
  const snapToNearestRef = useRef(false)

  // Persistent Saved / Bookmarked Facilities
  const favStorageKey = useMemo(() => `ecovision_map_favs_${user?.id || 'guest'}`, [user?.id])
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    try {
      const raw = localStorage.getItem(favStorageKey)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) setFavoriteIds(new Set(parsed))
      }
    } catch {
      // ignore storage errors
    }
  }, [favStorageKey])

  const toggleFavorite = useCallback(
    (center: RecyclingCenter) => {
      setFavoriteIds((prev) => {
        const next = new Set(prev)
        if (next.has(center.id)) {
          next.delete(center.id)
          toast.success(`Removed ${center.name} from saved`)
        } else {
          next.add(center.id)
          toast.success(`Saved ${center.name} to bookmarks`)
        }
        try {
          localStorage.setItem(favStorageKey, JSON.stringify(Array.from(next)))
        } catch {
          // ignore
        }
        return next
      })
    },
    [favStorageKey]
  )

  // Sync automatic GPS or user profile city once unless manually overridden
  useEffect(() => {
    if (manualLocationSet) return

    if (geo.latitude && geo.longitude) {
      setUserLat(geo.latitude)
      setUserLng(geo.longitude)
      setLocationLabel('Live GPS Location')
      return
    }

    if (user?.city) {
      const cityKey = user.city.toLowerCase().trim()
      if (CITY_COORDINATES[cityKey]) {
        const match = CITY_COORDINATES[cityKey]
        setUserLat(match.lat)
        setUserLng(match.lng)
        setActiveCityKey(cityKey)
        setLocationLabel(`${user.city}, ${user.country || 'India'}`)
        return
      }
    }

    setUserLat(CITY_COORDINATES.ahmedabad.lat)
    setUserLng(CITY_COORDINATES.ahmedabad.lng)
    setLocationLabel('Ahmedabad, Gujarat (Default)')
  }, [geo.latitude, geo.longitude, user, manualLocationSet])

  // Fetch enriched recycling centers & verified buyers from backend with real coordinates
  const { data: dbCenters, isLoading, isError, isPlaceholderData, refetch } = useQuery<RecyclingCenter[]>({
    queryKey: ['recycling-centers', Number(userLat.toFixed(3)), Number(userLng.toFixed(3))],
    queryFn: async () => {
      const res = await api.get('/user/recycling-centers', {
        params: { latitude: userLat, longitude: userLng },
      })
      return res.data
    },
    placeholderData: (prev) => prev,
  })

  const recyclingCenters = useMemo(() => dbCenters || [], [dbCenters])

  const getCategoryCount = useCallback(
    (catId: string) => {
      if (catId === 'all') return recyclingCenters.length
      return recyclingCenters.filter((c) => matchesCategoryFilter(c, catId)).length
    },
    [recyclingCenters]
  )

  const filteredCenters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = recyclingCenters.filter((center) => {
      if (!matchesCategoryFilter(center, selectedCategory)) return false

      if (facilityKindFilter === 'company' && center.facility_kind !== 'company') return false
      if (facilityKindFilter === 'depot' && center.facility_kind !== 'depot') return false
      if (facilityKindFilter === 'saved' && !favoriteIds.has(center.id)) return false

      if (radiusFilterKm !== null && center.distance_km !== null && center.distance_km !== undefined) {
        if (center.distance_km > radiusFilterKm) return false
      }

      if (q !== '') {
        const hay = [
          center.name,
          center.address,
          center.city,
          center.state || '',
          center.center_type || '',
          ...(center.acceptedTypes || []),
        ]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }

      return true
    })

    const sorted = [...list]
    sorted.sort((a, b) => {
      if (sortBy === 'price') {
        return (b.top_price_per_ton || 0) - (a.top_price_per_ton || 0)
      }
      if (sortBy === 'rating') {
        return (b.rating || 0) - (a.rating || 0)
      }
      const da = a.distance_km ?? 999999
      const db = b.distance_km ?? 999999
      return da - db
    })
    return sorted
  }, [recyclingCenters, selectedCategory, facilityKindFilter, favoriteIds, radiusFilterKm, searchQuery, sortBy])

  // Keep selectedCenter valid and synced with fresh distance_km when filters or origin change
  useEffect(() => {
    if (isPlaceholderData) return

    if (filteredCenters.length === 0) {
      snapToNearestRef.current = false
      setSelectedCenter(null)
      return
    }

    if (snapToNearestRef.current) {
      snapToNearestRef.current = false
      setSelectedCenter(filteredCenters[0])
      return
    }

    if (!selectedCenter) {
      setSelectedCenter(filteredCenters[0])
      return
    }

    const updatedMatch = filteredCenters.find((c) => c.id === selectedCenter.id)
    if (!updatedMatch) {
      setSelectedCenter(filteredCenters[0])
    } else if (updatedMatch !== selectedCenter) {
      setSelectedCenter(updatedMatch)
    }
  }, [filteredCenters, selectedCenter, isPlaceholderData])

  // Network Telemetry Metrics
  const telemetry = useMemo(() => {
    const citiesCount = new Set(filteredCenters.map((c) => c.city).filter(Boolean)).size
    const withDist = filteredCenters.filter((c) => c.distance_km !== null && c.distance_km !== undefined)
    const nearest = withDist.length > 0 ? withDist.reduce((a, b) => ((a.distance_km ?? 9999) <= (b.distance_km ?? 9999) ? a : b)) : null
    const withPrice = filteredCenters.filter((c) => (c.top_price_per_ton || 0) > 0)
    const topOffer = withPrice.length > 0 ? withPrice.reduce((a, b) => ((a.top_price_per_ton || 0) >= (b.top_price_per_ton || 0) ? a : b)) : null
    const pickupCount = filteredCenters.filter((c) => c.pickup_available).length
    return { citiesCount, nearest, topOffer, pickupCount }
  }, [filteredCenters])

  const triggerCamera = useCallback((mode: MapCameraTrigger['mode']) => {
    setCameraTrigger((prev) => ({ mode, seq: prev.seq + 1 }))
  }, [])

  const handleSelectCenter = useCallback(
    (center: RecyclingCenter) => {
      setSelectedCenter(center)
      triggerCamera('focus_selected')
    },
    [triggerCamera]
  )

  const handleCitySelect = (key: string) => {
    setActiveCityKey(key)
    snapToNearestRef.current = true
    setSelectedCenter(null)
    if (key === 'all_india') {
      setManualLocationSet(false)
      setRadiusFilterKm(null)
      triggerCamera('fit_all')
      return
    }
    const cityObj = CITY_COORDINATES[key]
    if (cityObj) {
      setManualLocationSet(true)
      setUserLat(cityObj.lat)
      setUserLng(cityObj.lng)
      setLocationLabel(cityObj.label)
      triggerCamera('focus_user')
    }
  }

  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser')
      return
    }
    setGpsLoading(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setManualLocationSet(true)
        setActiveCityKey('gps')
        snapToNearestRef.current = true
        setSelectedCenter(null)
        setUserLat(pos.coords.latitude)
        setUserLng(pos.coords.longitude)
        setLocationLabel('Live GPS Location')
        setGpsLoading(false)
        toast.success('Updated map to your live GPS coordinates!')
        triggerCamera('focus_user')
      },
      (err) => {
        setGpsLoading(false)
        toast.error(err.message || 'Unable to fetch GPS location. Pick a city pill instead.')
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const handleResetFilters = () => {
    setSelectedCategory('all')
    setFacilityKindFilter('all')
    setRadiusFilterKm(null)
    setSearchQuery('')
    setSortBy('distance')
    setActiveCityKey('all_india')
    triggerCamera('fit_all')
  }

  // --- Pickup Request Modal State ---
  const [pickupModalCenter, setPickupModalCenter] = useState<RecyclingCenter | null>(null)
  const [pickupCategory, setPickupCategory] = useState<string>('plastic_bottle')
  const [pickupWeightKg, setPickupWeightKg] = useState<string>('50')
  const [pickupAddress, setPickupAddress] = useState<string>('')
  const [pickupDate, setPickupDate] = useState<string>(() => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    return d.toISOString().split('T')[0]
  })
  const [pickupNotes, setPickupNotes] = useState<string>('')
  const [submittingPickup, setSubmittingPickup] = useState(false)

  const openPickupModal = useCallback(
    (center: RecyclingCenter) => {
      const defaultCat =
        center.active_requirements?.[0]?.waste_category ||
        center.accepted_categories?.[0] ||
        'plastic_bottle'
      setPickupCategory(defaultCat)
      setPickupAddress(user?.address || (user?.city ? `${user.city}, ${user.country || 'India'}` : locationLabel))
      setPickupNotes('')
      setPickupModalCenter(center)
    },
    [user, locationLabel]
  )

  const estimatedPayoutInr = useMemo(() => {
    if (!pickupModalCenter) return 0
    const weightKgNum = Math.max(0, parseFloat(pickupWeightKg) || 0)
    const weightTon = weightKgNum / 1000
    const matchedReq = pickupModalCenter.active_requirements?.find(
      (r) => r.waste_category === pickupCategory
    )
    const rate = matchedReq?.price_per_ton || pickupModalCenter.top_price_per_ton || 20000
    return Math.round(weightTon * rate)
  }, [pickupModalCenter, pickupWeightKg, pickupCategory])

  const handleSubmitPickup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pickupModalCenter) return
    const weightKgNum = parseFloat(pickupWeightKg)
    if (!weightKgNum || weightKgNum <= 0) {
      toast.error('Please enter a valid waste weight in kg')
      return
    }
    if (!pickupAddress.trim()) {
      toast.error('Please enter a pickup address')
      return
    }

    const matchedReq =
      pickupModalCenter.active_requirements?.find((r) => r.waste_category === pickupCategory) ||
      pickupModalCenter.active_requirements?.[0]

    setSubmittingPickup(true)
    try {
      const res = await requirementApi.submitPickupRequest({
        requirement_id: matchedReq?.id || pickupModalCenter.primary_requirement_id || undefined,
        company_name: pickupModalCenter.name,
        waste_category: pickupCategory,
        estimated_weight_ton: Number((weightKgNum / 1000).toFixed(4)),
        pickup_address: pickupAddress.trim(),
        pickup_date: pickupDate,
        notes: pickupNotes.trim() || `Booked directly from Eco Map (${pickupModalCenter.city})`,
      })
      toast.success(
        `Pickup requested with ${pickupModalCenter.name}! +${res.green_points_awarded || 25} Green Points earned.`
      )
      setPickupModalCenter(null)
      queryClient.invalidateQueries({ queryKey: ['user-dashboard'] })
    } catch {
      toast.error('Could not submit pickup request. Please check your details and try again.')
    } finally {
      setSubmittingPickup(false)
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-poppins font-semibold">
              <Globe className="w-3.5 h-3.5" /> India Circular Recovery Network
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 text-xs font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
              Origin: <strong className="text-white">{locationLabel}</strong>
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-poppins font-extrabold text-white tracking-tight">
            Interactive <span className="text-gradient-primary">Eco Map</span> & Buyer Radar
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Explore verified Indian recycling plants & drop-off hubs, compare live buying rates, and book doorstep pickups directly.
          </p>
        </div>

        {/* Search + Live GPS Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search city, plant, or material..."
              className="w-full bg-white/5 border border-white/15 rounded-full pl-11 pr-9 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500/60"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleDetectGPS}
            disabled={gpsLoading}
            className="px-4 py-2.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-poppins font-semibold inline-flex items-center justify-center gap-2 transition-all shrink-0"
          >
            {gpsLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Crosshair className="w-3.5 h-3.5" />
            )}
            Use Live GPS
          </button>
        </div>
      </div>

      {/* Live Network Telemetry KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="glass-card p-4 rounded-2xl border border-white/10">
          <p className="text-[11px] font-medium text-slate-400">Active Facilities</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-poppins font-extrabold text-white">
              {filteredCenters.length}
            </span>
            <span className="text-[11px] text-emerald-400 font-semibold">
              across {telemetry.citiesCount} cities
            </span>
          </div>
        </div>

        <div className="glass-card p-4 rounded-2xl border border-white/10">
          <p className="text-[11px] font-medium text-slate-400">Nearest Match</p>
          <div className="mt-1">
            <p className="text-sm font-poppins font-bold text-white truncate">
              {telemetry.nearest ? telemetry.nearest.name : '—'}
            </p>
            <p className="text-[11px] text-cyan-400 font-mono">
              {telemetry.nearest?.distance_km !== null && telemetry.nearest?.distance_km !== undefined
                ? `${telemetry.nearest.distance_km} km away`
                : 'Select city / GPS'}
            </p>
          </div>
        </div>

        <div className="glass-card p-4 rounded-2xl border border-white/10">
          <p className="text-[11px] font-medium text-slate-400">Highest Live Rate</p>
          <div className="mt-1">
            <p className="text-sm font-poppins font-bold text-emerald-400">
              {telemetry.topOffer?.top_price_per_ton
                ? `₹${telemetry.topOffer.top_price_per_ton.toLocaleString('en-IN')} / ton`
                : 'Drop-off Rewards'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {telemetry.topOffer ? telemetry.topOffer.name : 'Verified Circular Hubs'}
            </p>
          </div>
        </div>

        <div className="glass-card p-4 rounded-2xl border border-white/10">
          <p className="text-[11px] font-medium text-slate-400">Doorstep Pickup Buyers</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-poppins font-extrabold text-cyan-300">
              {telemetry.pickupCount}
            </span>
            <span className="text-[11px] text-slate-400">ready for booking</span>
          </div>
        </div>
      </div>

      {/* Quick City Switcher & Filter Toolbar */}
      <div className="glass-card p-4 rounded-3xl border border-white/10 space-y-3">
        {/* Row 1: City Quick Jump */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center flex-wrap gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400 mr-1 shrink-0 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-cyan-400" /> City:
            </span>
            {QUICK_CITIES.map((city) => {
              const active = activeCityKey === city.key
              return (
                <button
                  key={city.key}
                  type="button"
                  onClick={() => handleCitySelect(city.key)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all shrink-0 ${
                    active
                      ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/25'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
                  }`}
                >
                  {city.label}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Radius Pills */}
            <div className="flex items-center gap-1 bg-white/5 p-1 rounded-full border border-white/10">
              {[
                { label: 'All Dist', val: null },
                { label: '25 km', val: 25 },
                { label: '100 km', val: 100 },
                { label: '500 km', val: 500 },
              ].map((r) => (
                <button
                  key={r.label}
                  type="button"
                  onClick={() => setRadiusFilterKm(r.val)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
                    radiusFilterKm === r.val
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {/* Facility Kind Pills */}
            <div className="flex items-center gap-1 bg-white/5 p-1 rounded-full border border-white/10">
              {[
                { id: 'all' as const, label: 'All' },
                { id: 'company' as const, label: 'Buyers' },
                { id: 'depot' as const, label: 'Hubs' },
                { id: 'saved' as const, label: `Saved (${favoriteIds.size})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFacilityKindFilter(t.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
                    facilityKindFilter === t.id
                      ? 'bg-white/20 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Sort Selector */}
            <div className="inline-flex items-center gap-1.5 bg-white/5 px-3 py-1.5 rounded-full border border-white/10">
              <ArrowUpDown className="w-3 h-3 text-emerald-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'distance' | 'price' | 'rating')}
                className="bg-transparent text-[11px] font-semibold text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="distance" className="bg-slate-900">Sort: Nearest</option>
                <option value="price" className="bg-slate-900">Sort: Highest Payout</option>
                <option value="rating" className="bg-slate-900">Sort: Top Rated</option>
              </select>
            </div>
          </div>
        </div>

        {/* Row 2: Waste Stream Category Chips */}
        <div className="flex items-center flex-wrap gap-2 pt-2 border-t border-white/5">
          <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1 shrink-0 mr-1">
            <Filter className="w-3.5 h-3.5 text-emerald-400" /> Stream:
          </span>
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id
            const count = getCategoryCount(cat.id)
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-poppins font-semibold transition-all shrink-0 flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/20 border border-emerald-400/60'
                    : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    isSelected ? 'bg-slate-950/20 text-slate-950' : 'bg-white/10 text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Main Split Grid: Map Viewport + Facility Spotlight & List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Interactive Leaflet Map */}
        <div
          className={`${
            mapExpanded ? 'lg:col-span-12 h-[680px]' : 'lg:col-span-7 h-[580px] lg:h-[640px]'
          } relative rounded-3xl glass-panel p-2 border border-white/15 shadow-2xl overflow-hidden transition-all duration-300`}
        >
          <button
            type="button"
            onClick={() => setMapExpanded((v) => !v)}
            title={mapExpanded ? 'Restore split view' : 'Expand map width'}
            className="hidden lg:inline-flex absolute bottom-3 right-3 z-[400] items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/15 text-[11px] font-semibold text-slate-200 shadow-xl"
          >
            {mapExpanded ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-emerald-400" /> Split View
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-emerald-400" /> Expand Map
              </>
            )}
          </button>

          <RecyclingMapComponent
            userLat={userLat}
            userLng={userLng}
            locationLabel={locationLabel}
            radiusKm={radiusFilterKm}
            centers={filteredCenters}
            selectedCenter={selectedCenter}
            onSelectCenter={handleSelectCenter}
            onRequestPickup={openPickupModal}
            viewTrigger={cameraTrigger}
            onFitAll={() => triggerCamera('fit_all')}
            onFocusUser={() => triggerCamera('focus_user')}
            favoriteIds={favoriteIds}
          />
        </div>

        {/* Right Column: Spotlight Detail + Scrollable Facility Cards */}
        <div
          className={`${
            mapExpanded ? 'lg:col-span-12 grid grid-cols-1 lg:grid-cols-2 gap-6' : 'lg:col-span-5 flex flex-col gap-4 lg:max-h-[640px]'
          }`}
        >
          {/* Selected Facility Spotlight Card */}
          {selectedCenter && (
            <div className="glass-panel p-5 sm:p-6 rounded-3xl border border-emerald-500/40 bg-gradient-to-br from-emerald-950/40 via-slate-900/95 to-cyan-950/35 shadow-2xl space-y-4 shrink-0">
              <div className="flex justify-between items-start gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                      {selectedCenter.facility_kind === 'depot' ? (
                        <Warehouse className="w-3 h-3" />
                      ) : (
                        <Building2 className="w-3 h-3" />
                      )}
                      {selectedCenter.status || 'Open Now'}
                    </span>
                    {selectedCenter.gst_verified && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-300 bg-cyan-500/10 px-2 py-0.5 rounded-full border border-cyan-500/25">
                        <ShieldCheck className="w-3 h-3" /> GST Verified
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg sm:text-xl font-poppins font-extrabold text-white mt-1.5 leading-snug">
                    {selectedCenter.name}
                  </h2>
                  <p className="text-xs text-slate-300 flex items-center gap-1.5 mt-1">
                    <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span className="truncate">{selectedCenter.address}</span>
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleFavorite(selectedCenter)}
                    title="Bookmark facility"
                    className={`p-2 rounded-xl border transition-all ${
                      favoriteIds.has(selectedCenter.id)
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                        : 'bg-white/5 border-white/10 text-slate-400 hover:text-amber-300'
                    }`}
                  >
                    <Bookmark
                      className={`w-4 h-4 ${favoriteIds.has(selectedCenter.id) ? 'fill-amber-300' : ''}`}
                    />
                  </button>
                  <div className="flex items-center gap-1 text-amber-400 text-xs font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-400" /> {selectedCenter.rating || 4.8}
                  </div>
                  {selectedCenter.distance_km !== null && selectedCenter.distance_km !== undefined && (
                    <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                      {selectedCenter.distance_km} km
                    </span>
                  )}
                </div>
              </div>

              {/* Active Buying Requirement Banner (if company buyer) */}
              {selectedCenter.active_requirements && selectedCenter.active_requirements.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      Live Circular Requirement
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-sm font-poppins font-extrabold text-emerald-400">
                      <IndianRupee className="w-3.5 h-3.5" />
                      {selectedCenter.active_requirements[0].price_per_ton.toLocaleString('en-IN')} / ton
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-white">
                    {selectedCenter.active_requirements[0].waste_type_title}
                  </p>
                  {selectedCenter.active_requirements[0].description && (
                    <p className="text-[11px] text-slate-300 line-clamp-2">
                      {selectedCenter.active_requirements[0].description}
                    </p>
                  )}
                </div>
              )}

              {/* Hours & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-300 pt-1 border-t border-white/10">
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{selectedCenter.hours || 'Mon - Sat: 9am - 6pm'}</span>
                </div>
                <a
                  href={`tel:${selectedCenter.phone || '+919800010000'}`}
                  className="flex items-center gap-2 hover:text-cyan-300 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>{selectedCenter.phone || '+91 98000 10000'}</span>
                </a>
              </div>

              {/* Accepted Materials & Eco Multiplier */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {(selectedCenter.acceptedTypes || []).map((type, i) => (
                    <span
                      key={i}
                      className="text-[10px] px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-slate-200"
                    >
                      ✓ {type}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-300">
                  <Award className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Earn {selectedCenter.ecoScoreMultiplier || '+50 Eco Points'}</span>
                </div>
              </div>

              {/* Primary CTAs */}
              <div className="flex items-center gap-2.5 pt-1">
                {selectedCenter.facility_kind === 'company' && (
                  <button
                    type="button"
                    onClick={() => openPickupModal(selectedCenter)}
                    className="btn-primary flex-1 text-xs py-3 justify-center"
                  >
                    <Truck className="w-4 h-4" /> Book Pickup
                  </button>
                )}
                <a
                  href={`https://www.google.com/maps/dir/?api=1&origin=${userLat},${userLng}&destination=${selectedCenter.latitude},${selectedCenter.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`${
                    selectedCenter.facility_kind === 'company' ? 'btn-glass flex-1' : 'btn-primary w-full'
                  } text-xs py-3 justify-center`}
                >
                  <Navigation className="w-4 h-4" /> Directions <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}

          {/* Scrollable List of All Matching Facilities */}
          <div className="space-y-2.5 overflow-y-auto pr-1 flex-1 min-h-[220px]">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-poppins font-bold text-slate-400 uppercase tracking-wider">
                Matching Facilities ({filteredCenters.length})
              </h3>
              {(selectedCategory !== 'all' ||
                facilityKindFilter !== 'all' ||
                radiusFilterKm !== null ||
                searchQuery !== '') && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              )}
            </div>

            {isLoading && recyclingCenters.length === 0 ? (
              <div className="space-y-2.5">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-20 rounded-2xl skeleton-shimmer border border-white/10" />
                ))}
              </div>
            ) : isError && recyclingCenters.length === 0 ? (
              <div className="p-6 rounded-2xl glass-card border border-red-500/30 text-center space-y-2">
                <p className="text-xs text-red-300 font-semibold">
                  Could not load recycling network from backend.
                </p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="btn-glass text-xs px-4 py-2"
                >
                  Retry Connection
                </button>
              </div>
            ) : filteredCenters.length === 0 ? (
              <div className="p-6 rounded-2xl glass-card border border-white/10 text-center space-y-3">
                <p className="text-xs text-slate-300 font-medium">
                  No facilities match your current filters or radius.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="btn-primary text-xs px-4 py-2"
                >
                  Show All India Facilities
                </button>
              </div>
            ) : (
              filteredCenters.map((center) => {
                const isActive = selectedCenter?.id === center.id
                return (
                  <div
                    key={center.id}
                    onClick={() => handleSelectCenter(center)}
                    className={`p-3.5 rounded-2xl glass-card border transition-all cursor-pointer ${
                      isActive
                        ? 'border-emerald-500/60 bg-emerald-500/10 shadow-lg shadow-emerald-500/10'
                        : 'border-white/10 hover:border-white/25 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-sm font-bold text-white truncate">{center.name}</h4>
                          {favoriteIds.has(center.id) && (
                            <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {center.center_type} · {center.city}
                        </p>
                      </div>

                      <div className="text-right shrink-0 space-y-0.5">
                        {center.distance_km !== null && center.distance_km !== undefined && (
                          <span className="block text-xs font-mono text-cyan-400 font-bold">
                            {center.distance_km} km
                          </span>
                        )}
                        {center.top_price_per_ton ? (
                          <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            ₹{Math.round(center.top_price_per_ton / 1000)}k/t
                          </span>
                        ) : (
                          <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/10 text-slate-300">
                            Drop-off
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Direct Pickup Request Modal */}
      {pickupModalCenter && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="w-full max-w-lg glass-panel p-6 rounded-3xl border border-emerald-500/40 shadow-2xl space-y-5 animate-scale-in">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  Direct Eco Map Pickup Request
                </span>
                <h3 className="text-xl font-poppins font-extrabold text-white mt-0.5">
                  {pickupModalCenter.name}
                </h3>
                <p className="text-xs text-slate-400">{pickupModalCenter.address}</p>
              </div>
              <button
                type="button"
                onClick={() => setPickupModalCenter(null)}
                className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPickup} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Waste Material
                  </label>
                  <select
                    value={pickupCategory}
                    onChange={(e) => setPickupCategory(e.target.value)}
                    className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    {Array.from(
                      new Set([
                        ...(pickupModalCenter.accepted_categories || []),
                        'plastic_bottle',
                        'e_waste',
                        'metal',
                        'paper',
                        'organic_waste',
                      ])
                    ).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat.replace('_', ' ').toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Estimated Weight (kg)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={pickupWeightKg}
                    onChange={(e) => setPickupWeightKg(e.target.value)}
                    className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Pickup Address
                </label>
                <input
                  type="text"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="House/Flat no., Street, Landmark, City"
                  className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Preferred Pickup Date
                  </label>
                  <input
                    type="date"
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-col justify-center">
                  <span className="text-[10px] text-emerald-300 font-semibold">
                    Estimated Payout
                  </span>
                  <span className="text-base font-poppins font-extrabold text-emerald-400">
                    ₹{estimatedPayoutInr.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={pickupNotes}
                  onChange={(e) => setPickupNotes(e.target.value)}
                  placeholder="Packaging details, gate access, or preferred time slot..."
                  className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPickupModalCenter(null)}
                  className="btn-glass flex-1 text-xs py-3 justify-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPickup}
                  className="btn-primary flex-1 text-xs py-3 justify-center"
                >
                  {submittingPickup ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Truck className="w-4 h-4" />
                  )}
                  {submittingPickup ? 'Sending...' : 'Confirm Pickup Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
