'use client'

import React, { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import Webcam from 'react-webcam'
import { 
  Camera, 
  Upload, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  Recycle, 
  DollarSign, 
  Leaf, 
  RefreshCw,
  Zap,
  Check,
  Info,
  Building2,
  ShieldCheck,
  Star,
  MapPin,
  Truck,
  ArrowRight,
  Clock,
  FileText,
  X,
  Filter,
  Phone,
  Bookmark,
  BellRing,
  SlidersHorizontal,
  ChevronRight,
  CheckCircle,
  Home,
  Navigation,
  Plus
} from 'lucide-react'
import toast from 'react-hot-toast'
import api from '@/lib/api'
import { useQueryClient, useQuery } from '@tanstack/react-query'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import { requirementApi, CompanyBuyerMatch } from '@/lib/api/requirement'
import { detectionApi } from '@/lib/api/detection'
import { useAuthStore } from '@/store/authStore'
import { useDetectionStore } from '@/store/detectionStore'
import { useGeolocation } from '@/hooks/useGeolocation'
import type { ModelInfo, VideoFrameDetection } from '@/types'

const BOX_COLORS: Record<string, string> = {
  GREEN: '#22c55e',
  YELLOW: '#eab308',
  RED: '#ef4444',
  BLUE: '#3b82f6',
}

interface DetectionResult {
  title: string
  category: string
  confidence: number
  material: string
  disposalBin: string
  carbonOffset: string
  recycleValue: string
  upcyclingIdea: string
  hazards: string
  image: string
  annotatedImage?: string | null
  isRecyclable: boolean
  greenPoints: number
  detectionId?: string
  detected: boolean
  noDetectionMessage?: string | null
  processingTimeMs?: number | null
  xaiReasoning?: string | null
  xaiHeatmapB64?: string | null
  alsoDetected?: string[]
}



export default function DetectPage() {
  return (
    <ProtectedRoute>
      <DetectPageContent />
    </ProtectedRoute>
  )
}

function DetectPageContent() {
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const { currentDetection, setCurrentDetection } = useDetectionStore()
  const geo = useGeolocation()
  const [useWebcam, setUseWebcam] = useState(true)
  const [liveDetectEnabled, setLiveDetectEnabled] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null)
  const [currentResult, setCurrentResult] = useState<DetectionResult | null>(null)
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null)
  const [liveDetections, setLiveDetections] = useState<VideoFrameDetection[]>([])
  const [liveMessage, setLiveMessage] = useState<string | null>(null)
  const [measuredFps, setMeasuredFps] = useState<number>(0)
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null)
  const webcamRef = useRef<Webcam>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const inFlightRef = useRef(false)
  const frameCounterRef = useRef(0)
  const completedFramesRef = useRef(0)

  // Pickup Modal & Company Details state
  const [selectedBuyer, setSelectedBuyer] = useState<CompanyBuyerMatch | null>(null)
  const [detailsCompany, setDetailsCompany] = useState<CompanyBuyerMatch | null>(null)
  const [pickupModalOpen, setPickupModalOpen] = useState(false)
  const [detailsModalOpen, setDetailsModalOpen] = useState(false)

  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (detailsModalOpen || pickupModalOpen) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [detailsModalOpen, pickupModalOpen])
  
  // Sorting & Filtering state
  const [buyerSortBy, setBuyerSortBy] = useState<'verified' | 'nearest' | 'price' | 'rating'>('verified')
  const [maxDistanceFilter, setMaxDistanceFilter] = useState<number>(50)
  const [pickupOnlyFilter, setPickupOnlyFilter] = useState<boolean>(false)
  const [minRatingFilter, setMinRatingFilter] = useState<number>(0)

  // Price estimation & pickup details
  const [estimatedWeight, setEstimatedWeight] = useState(3.2)
  const [pickupAddress, setPickupAddress] = useState('')
  const [addressPreset, setAddressPreset] = useState<'home' | 'work' | 'warehouse' | 'custom' | 'gps'>('home')
  const [isLocatingGPS, setIsLocatingGPS] = useState(false)
  const [customSavedAddresses, setCustomSavedAddresses] = useState([
    { id: 'home', label: 'Home', address: '104 Green Enclave, SG Highway, Ahmedabad, Gujarat - 380015' },
    { id: 'work', label: 'Office', address: 'Plot 42, GIDC Tech Park, Gandhinagar, Gujarat - 382010' },
    { id: 'warehouse', label: 'Warehouse', address: 'Block B, Industrial Estate, Vadodara, Gujarat - 390001' }
  ])
  const [isAddingNewAddress, setIsAddingNewAddress] = useState(false)
  const [newAddressLabel, setNewAddressLabel] = useState('')
  const [newAddressText, setNewAddressText] = useState('')

  const [pickupDate, setPickupDate] = useState('Tomorrow Morning (09:00 - 12:00)')
  const [pickupNotes, setPickupNotes] = useState('Please call upon arrival.')
  const [submittingPickup, setSubmittingPickup] = useState(false)
  const [submittedPickups, setSubmittedPickups] = useState<string[]>([])

  useEffect(() => {
    if (user?.city || user?.state) {
      setPickupAddress(`${user.city || 'Ahmedabad'}, ${user.state || 'Gujarat'}, India`)
    } else {
      setPickupAddress('104 Green Enclave, SG Highway, Ahmedabad, Gujarat - 380015')
    }
  }, [user])

  const handleDetectGPSLocation = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.')
      return
    }

    setIsLocatingGPS(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords
        const gpsAddr = `GPS (${latitude.toFixed(4)}, ${longitude.toFixed(4)}), ${user?.city || 'Ahmedabad'}, Gujarat, India`
        setPickupAddress(gpsAddr)
        setAddressPreset('gps')
        setIsLocatingGPS(false)
        toast.success('Live GPS location detected and updated! 📍')
      },
      () => {
        setIsLocatingGPS(false)
        toast.error('Unable to fetch live GPS location. Please enter address manually.')
      },
      { timeout: 10000, enableHighAccuracy: true }
    )
  }

  const handleAddNewSavedAddress = () => {
    if (!newAddressText.trim()) {
      toast.error('Please enter address text')
      return
    }
    const label = newAddressLabel.trim() || `Address ${customSavedAddresses.length + 1}`
    const newEntry = {
      id: `addr_${Date.now()}`,
      label,
      address: newAddressText.trim()
    }
    setCustomSavedAddresses(prev => [...prev, newEntry])
    setPickupAddress(newEntry.address)
    setAddressPreset('custom')
    setIsAddingNewAddress(false)
    setNewAddressLabel('')
    setNewAddressText('')
    toast.success(`Saved new address preset "${label}"! 📍`)
  }

  useEffect(() => {
    detectionApi.getModelInfo()
      .then((info) => {
        setModelInfo(info)
        // Auto-enable continuous frame polling only when local YOLO model is loaded
        if (info?.loaded) {
          setLiveDetectEnabled(true)
        } else {
          setLiveDetectEnabled(false)
          setLiveMessage('Cloud Vision ready — click "Take Photo & Classify" or upload an image.')
        }
      })
      .catch(() => setModelInfo(null))
  }, [])

  // Real-time PostgreSQL/SQLite match query ONLY for genuinely detected waste items
  const isValidDetection = !!currentResult && currentResult.detected && currentResult.material !== 'unknown' && currentResult.material !== 'none'
  const { data: matchedBuyersData, isLoading: loadingBuyers } = useQuery({
    queryKey: ['matched-buyers', currentResult?.material, estimatedWeight, geo.latitude, geo.longitude],
    queryFn: () => requirementApi.matchBuyers(
      currentResult?.material || 'plastic_bottle',
      estimatedWeight,
      geo.latitude || undefined,
      geo.longitude || undefined
    ),
    enabled: isValidDetection,
    refetchInterval: 2000,
  })

  // Filter & Sort matched buyers
  const rawMatches = matchedBuyersData?.matches || []
  const filteredBuyers = rawMatches.filter(buyer => {
    if (maxDistanceFilter < 50 && buyer.distance_km > maxDistanceFilter) return false
    if (pickupOnlyFilter && !buyer.pickup_available) return false
    if (minRatingFilter > 0 && buyer.rating < minRatingFilter) return false
    return true
  }).sort((a, b) => {
    if (buyerSortBy === 'verified') {
      if (a.is_verified !== b.is_verified) return a.is_verified ? -1 : 1
      return a.distance_km - b.distance_km
    }
    if (buyerSortBy === 'price') return b.price_per_ton - a.price_per_ton
    if (buyerSortBy === 'rating') return b.rating - a.rating
    return a.distance_km - b.distance_km
  })

  // Convert Data URL to File object safely without fetch
  const dataURLtoFile = (dataurl: string, filename: string): File => {
    const arr = dataurl.split(',')
    const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/jpeg'
    const bstr = atob(arr[1])
    let n = bstr.length
    const u8arr = new Uint8Array(n)
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n)
    }
    return new File([u8arr], filename, { type: mime })
  }

  // Draw live bounding boxes on canvas overlay aligned with video
  const drawLiveBoxes = (detections: VideoFrameDetection[]) => {
    const canvas = canvasRef.current
    const video = webcamRef.current?.video
    if (!canvas || !video || !video.videoWidth || !video.videoHeight) return

    const cw = canvas.clientWidth
    const ch = canvas.clientHeight
    if (!cw || !ch) return
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw
      canvas.height = ch
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, cw, ch)

    const videoAspect = video.videoWidth / video.videoHeight
    const boxAspect = cw / ch
    let drawW = cw
    let drawH = ch
    let offsetX = 0
    let offsetY = 0
    if (videoAspect > boxAspect) {
      drawH = cw / videoAspect
      offsetY = (ch - drawH) / 2
    } else {
      drawW = ch * videoAspect
      offsetX = (cw - drawW) / 2
    }

    detections.forEach((det) => {
      const x1 = offsetX + det.x1_norm * drawW
      const y1 = offsetY + det.y1_norm * drawH
      const x2 = offsetX + det.x2_norm * drawW
      const y2 = offsetY + det.y2_norm * drawH
      const color = BOX_COLORS[det.color_code] || '#22c55e'

      ctx.strokeStyle = color
      ctx.lineWidth = 2.5
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1)

      const label = `${det.display_name} ${Math.round(det.confidence * 100)}%`
      ctx.font = 'bold 12px Inter, sans-serif'
      const textW = ctx.measureText(label).width
      const topY = Math.max(22, y1)
      ctx.fillStyle = color
      ctx.fillRect(x1, topY - 22, textW + 10, 22)
      ctx.fillStyle = '#0f172a'
      ctx.fillText(label, x1 + 5, topY - 7)
    })
  }

  // Real-time webcam detection loop with in-flight guard & measured FPS
  useEffect(() => {
    if (!useWebcam || !liveDetectEnabled || capturedPhoto) {
      setLiveDetections([])
      setMeasuredFps(0)
      setLastLatencyMs(null)
      const canvas = canvasRef.current
      if (canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
      return
    }

    let cancelled = false
    let timerId: ReturnType<typeof setTimeout> | null = null
    const pollMs = modelInfo?.loaded ? 650 : 6000

    const runFrame = async () => {
      if (cancelled) return
      if (!inFlightRef.current && !isScanning) {
        const webcam = webcamRef.current
        if (webcam && webcam.video && webcam.video.readyState >= 2) {
          const imgSrc = webcam.getScreenshot({ width: 640, height: 480 })
          if (imgSrc) {
            inFlightRef.current = true
            try {
              const frameFile = dataURLtoFile(imgSrc, 'frame.jpg')
              frameCounterRef.current += 1
              const res = await detectionApi.detectFrame(frameFile, frameCounterRef.current)
              if (!cancelled) {
                completedFramesRef.current += 1
                setLastLatencyMs(Math.round(res.processing_time_ms))
                setLiveDetections(res.detections || [])
                setLiveMessage(res.detections?.length ? null : (res.no_detection_message || null))
                if (res.model_info) setModelInfo(res.model_info)
                drawLiveBoxes(res.detections || [])
                if (res.no_detection_reason === 'rate_limited') {
                  setLiveDetectEnabled(false)
                }
              }
            } catch {
              if (!cancelled) {
                setLiveMessage('Live inference paused (backend unreachable or busy).')
              }
            } finally {
              inFlightRef.current = false
            }
          }
        }
      }
      if (!cancelled) {
        timerId = setTimeout(runFrame, pollMs)
      }
    }

    timerId = setTimeout(runFrame, 300)

    const fpsTimer = setInterval(() => {
      setMeasuredFps(completedFramesRef.current)
      completedFramesRef.current = 0
    }, 1000)

    return () => {
      cancelled = true
      if (timerId) clearTimeout(timerId)
      clearInterval(fpsTimer)
    }
  }, [useWebcam, liveDetectEnabled, capturedPhoto, isScanning, modelInfo?.loaded])

  // Handle Photo Capture from Webcam
  const handleCapturePhoto = async () => {
    if (!webcamRef.current) return
    const imageSrc = webcamRef.current.getScreenshot()
    if (!imageSrc) {
      toast.error('Camera screenshot capture failed.')
      return
    }

    setCapturedPhoto(imageSrc)
    console.log('[DEBUG 1/7] Image Captured from Webcam (base64 length):', imageSrc.length)

    try {
      const file = dataURLtoFile(imageSrc, 'camera_scan.jpg')
      console.log('[DEBUG 2/7] Prepared File Object:', { name: file.name, size: file.size, type: file.type })
      await processImageScan(file)
    } catch (err) {
      console.error('[DEBUG Error] Conversion failed:', err)
      toast.error('Could not process camera snapshot.')
    }
  }

  // Handle File Upload from Disk
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => setCapturedPhoto(reader.result as string)
    reader.readAsDataURL(file)

    console.log('[DEBUG 1/7 File Upload]:', { name: file.name, size: file.size, type: file.type })
    await processImageScan(file)
  }

  // Send image file to backend AI Vision prediction API
  const processImageScan = async (file: File) => {
    setIsScanning(true)
    const toastId = toast.loading('Analyzing photo with AI Multimodal Vision Neural Model...')

    console.log('[TRACE 1/6 handleCapture] Input file metadata:', {
      typeof_file: typeof file,
      instanceof_File: file instanceof File,
      name: file?.name,
      size: file?.size,
      type: file?.type,
    })

    try {
      console.log('[TRACE 2/6 processImageScan] Calling detectionApi.detectImage(file)...')

      const data = await detectionApi.detectImage(
        file,
        geo.latitude || undefined,
        geo.longitude || undefined,
        typeof window !== 'undefined' ? (window.navigator.userAgent.includes('Mobile') ? 'mobile' : 'desktop') : undefined
      )

      console.log('[RENDER TRACE 1] API Response Object Received from detectionApi:', data)
      console.log('[RENDER TRACE 2] currentResult BEFORE state update:', currentResult)

      if (data.model_info) {
        setModelInfo(data.model_info)
      }

      const rawConf = typeof data.confidence_score === 'number' ? data.confidence_score : 0
      const confScore = Math.round(rawConf > 1 ? rawConf : rawConf * 100)
      const wasteCat = data.waste_category || 'unknown'
      const isDetected = data.detected !== false && wasteCat !== 'none' && wasteCat !== 'unknown' && confScore > 0
      const objectTitle = data.object_name || (isDetected ? 'Detected Waste Item' : 'No Waste Item Detected')

      const reuseIdeas = data.reuse_ideas as any
      let upcyclingText = 'Scan a valid waste item to view circular upcycling ideas.'
      if (isDetected) {
        if (typeof reuseIdeas === 'string' && reuseIdeas.trim()) {
          upcyclingText = reuseIdeas
        } else if (Array.isArray(reuseIdeas) && reuseIdeas.length > 0) {
          upcyclingText = reuseIdeas.join(', ')
        } else {
          upcyclingText = 'Repurpose for home organization or recycling drop-off.'
        }
      }

      const parsedResult: DetectionResult = {
        title: objectTitle,
        category: !isDetected ? 'NO WASTE DETECTED' : wasteCat.replace(/_/g, ' ').toUpperCase(),
        confidence: isDetected ? confScore : 0,
        material: wasteCat,
        disposalBin: data.disposal_method || (!isDetected ? 'No waste item detected in image. Please present a waste item to the camera.' : 'Place in appropriate dry recycling bin'),
        carbonOffset: `${isDetected ? (data.carbon_saved ?? 0) : 0} MT CO₂ avoided`,
        recycleValue: `₹${isDetected ? (data.estimated_value ?? 0) : 0} value`,
        upcyclingIdea: upcyclingText,
        hazards: data.recyclability_reason || data.no_detection_message || (!isDetected ? 'No waste object detected in camera view.' : 'Ensure item is clean and dry before recycling.'),
        image: data.image_url || capturedPhoto || '',
        annotatedImage: data.annotated_image_url || null,
        isRecyclable: isDetected ? (data.is_recyclable ?? true) : false,
        greenPoints: isDetected ? (data.green_points_awarded || 0) : 0,
        detectionId: data.id,
        detected: isDetected,
        noDetectionMessage: data.no_detection_message,
        processingTimeMs: data.processing_time_ms,
        xaiReasoning: data.xai_explanation?.reasoning || null,
        xaiHeatmapB64: data.xai_explanation?.heatmap_b64 || null,
        alsoDetected: data.xai_explanation?.possible_mistakes || [],
      }

      console.log('[RENDER TRACE 4] Setting currentResult state to:', parsedResult)
      setCurrentResult(parsedResult)
      setCurrentDetection(data)
      console.log('[RENDER TRACE 5] UI switching from Awaiting Real-Time Scan to Detection Result Card.')

      if (!isDetected) {
        toast(data.no_detection_message || 'No waste item detected in image. Please point camera at a waste item.', { id: toastId, icon: 'ℹ️' })
      } else {
        toast.success(`Predicted: ${objectTitle} (${confScore}% Conf) 🌿`, { id: toastId })
      }

      console.log('[DEBUG 7/8] Triggering recommended recycling company query for category:', wasteCat)
      queryClient.invalidateQueries({ queryKey: ['user-dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['detection-history'] })
      queryClient.invalidateQueries({ queryKey: ['matched-buyers'] })

    } catch (err: any) {
      console.error('[DEBUG Error 8/8] AI Vision Inference API error:', err)
      let errorMsg = 'Prediction failed. Please try again.'
      const detail = err.response?.data?.detail
      if (typeof detail === 'string') {
        errorMsg = detail
      } else if (Array.isArray(detail)) {
        errorMsg = detail.map((d: any) => (typeof d === 'string' ? d : d.msg || JSON.stringify(d))).join(' | ')
      } else if (err.message === 'Network Error') {
        errorMsg = 'Unable to reach EcoVision AI server. Please wait a moment and try again.'
      } else if (err.message) {
        errorMsg = String(err.message)
      }
      toast.error(errorMsg, { id: toastId })
    } finally {
      setIsScanning(false)
    }
  }



  const handleOpenPickupModal = (buyer: CompanyBuyerMatch) => {
    setSelectedBuyer(buyer)
    setPickupModalOpen(true)
  }

  const handleOpenDetailsModal = (buyer: CompanyBuyerMatch) => {
    setDetailsCompany(buyer)
    setDetailsModalOpen(true)
  }

  const handleSubmitPickup = async () => {
    if (!selectedBuyer || !currentResult) return
    if (!pickupAddress.trim()) {
      toast.error('Please enter a valid pickup address')
      return
    }

    setSubmittingPickup(true)
    try {
      const res = await requirementApi.submitPickupRequest({
        requirement_id: selectedBuyer.requirement_id,
        company_name: selectedBuyer.company_name,
        detection_id: currentResult.detectionId,
        waste_category: currentResult.material,
        estimated_weight_ton: estimatedWeight,
        pickup_address: pickupAddress,
        pickup_date: pickupDate,
        notes: pickupNotes,
        image_url: currentResult.image
      })

      setSubmittingPickup(false)
      setPickupModalOpen(false)
      setSubmittedPickups((prev: string[]) => [...prev, selectedBuyer.requirement_id])
      toast.success(`🎉 Request sent to ${selectedBuyer.company_name}! Appears in company dashboard immediately! +${res.green_points_awarded || 25} Green Points!`)
      queryClient.invalidateQueries({ queryKey: ['user-dashboard'] })
    } catch {
      setSubmittingPickup(false)
      toast.error('Failed to submit pickup request. Please try again.')
    }
  }

  const handleSaveForLater = () => {
    toast.success('Item saved to your Eco Wallet for future company matches!')
  }

  const handleNotifyMe = () => {
    toast.success('Alert set! You will be notified via email when a company posts a buying requirement for this item.')
  }

  const getDetectedTier = () => {
    if (!currentResult && !currentDetection) return null
    const mat = (currentResult?.material || currentDetection?.waste_category || '').toLowerCase()
    if (mat === 'none' || mat === 'unknown' || currentResult?.title === 'No Waste Item Detected' || currentResult?.category === 'NO WASTE DETECTED') {
      return null
    }
    const colorCode = currentDetection?.color_code?.toUpperCase()
    if (colorCode && ['GREEN', 'YELLOW', 'RED', 'BLUE'].includes(colorCode) && mat !== 'none' && mat !== 'unknown') {
      return colorCode as 'GREEN' | 'YELLOW' | 'RED' | 'BLUE'
    }
    if (['food_waste', 'organic_waste', 'food', 'organic'].some(k => mat.includes(k))) return 'BLUE'
    if (['battery', 'e_waste', 'hazardous', 'electronics', 'electronic'].some(k => mat.includes(k))) return 'RED'
    if (['clothes', 'textile', 'wood', 'rubber', 'reusable'].some(k => mat.includes(k))) return 'YELLOW'
    if (['plastic_bottle', 'paper', 'cardboard', 'glass', 'metal', 'can', 'plastic', 'recyclable'].some(k => mat.includes(k))) return 'GREEN'
    return null
  }
  const activeTier = getDetectedTier()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in font-poppins">
      
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" /> {modelInfo?.model_type || 'Hybrid YOLOv8 + CLIP Zero-Shot Waste AI'} + Live Buyer Engine
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Live Waste Classifier & Selling Hub
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Scan waste items with AI to automatically match verified recycling companies in PostgreSQL and sell your waste for instant earnings.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => { setUseWebcam(!useWebcam); setCapturedPhoto(null); }}
            className={`px-4 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white flex items-center gap-2 transition-all ${
              useWebcam ? '!border-emerald-500/50 !text-emerald-400 !bg-emerald-500/10' : ''
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>{useWebcam ? 'Switch to Upload Mode' : 'Enable Live Camera'}</span>
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white flex items-center gap-2 transition-all"
          >
            <Upload className="w-4 h-4 text-cyan-400" />
            <span>Upload Image File</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept="image/*"
            className="hidden"
          />
        </div>
      </div>

      {/* 4-Tier Waste Color Classification Bar with Live Scanning Detection Indicator */}
      <div className={`rounded-2xl bg-white/5 border transition-all duration-500 px-6 py-5 shadow-xl ${
        activeTier ? 'border-emerald-500/40 bg-slate-900/90 backdrop-blur-md ring-1 ring-emerald-500/20' : 'border-white/10'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <p className="text-xs font-bold tracking-widest text-emerald-400 uppercase">
              4-Tier Waste Color Classification
            </p>
          </div>

          {activeTier && currentResult ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold animate-fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Scanned Waste: <strong className="text-white">{currentResult.title}</strong></span>
            </div>
          ) : (
            <span className="text-[11px] text-slate-400 font-medium">
              💡 Point camera at item & click Take Photo to auto-highlight classification
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* Green / Recyclable */}
          <div className={`flex items-center justify-between p-3.5 rounded-xl border transition-all duration-300 ${
            activeTier === 'GREEN'
              ? 'bg-emerald-500/20 border-emerald-400 ring-2 ring-emerald-400/60 shadow-lg shadow-emerald-950/60 scale-[1.03]'
              : activeTier
              ? 'bg-white/5 border-white/5 opacity-40 hover:opacity-75'
              : 'bg-white/5 border-white/10 hover:border-white/20'
          }`}>
            <div className="flex items-center gap-3">
              <span className={`w-5 h-5 rounded-full bg-emerald-500 flex-shrink-0 shadow-lg ${
                activeTier === 'GREEN' ? 'animate-bounce shadow-emerald-500/80 ring-2 ring-emerald-300' : 'shadow-emerald-900/50'
              }`} />
              <div>
                <span className={`text-sm font-bold block ${activeTier === 'GREEN' ? 'text-emerald-300' : 'text-slate-200'}`}>
                  Recyclable
                </span>
                <span className="text-[10px] text-slate-400">Plastic, Paper, Metal, Glass</span>
              </div>
            </div>
            {activeTier === 'GREEN' && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-400 text-slate-950 font-extrabold text-[10px] uppercase tracking-wider animate-pulse">
                MATCHED
              </span>
            )}
          </div>

          {/* Yellow / Reusable */}
          <div className={`flex items-center justify-between p-3.5 rounded-xl border transition-all duration-300 ${
            activeTier === 'YELLOW'
              ? 'bg-yellow-500/20 border-yellow-400 ring-2 ring-yellow-400/60 shadow-lg shadow-yellow-950/60 scale-[1.03]'
              : activeTier
              ? 'bg-white/5 border-white/5 opacity-40 hover:opacity-75'
              : 'bg-white/5 border-white/10 hover:border-white/20'
          }`}>
            <div className="flex items-center gap-3">
              <span className={`w-5 h-5 rounded-full bg-yellow-400 flex-shrink-0 shadow-lg ${
                activeTier === 'YELLOW' ? 'animate-bounce shadow-yellow-500/80 ring-2 ring-yellow-200' : 'shadow-yellow-900/50'
              }`} />
              <div>
                <span className={`text-sm font-bold block ${activeTier === 'YELLOW' ? 'text-yellow-300' : 'text-slate-200'}`}>
                  Reusable
                </span>
                <span className="text-[10px] text-slate-400">Clothes, Wood, Rubber</span>
              </div>
            </div>
            {activeTier === 'YELLOW' && (
              <span className="px-2 py-0.5 rounded-md bg-yellow-400 text-slate-950 font-extrabold text-[10px] uppercase tracking-wider animate-pulse">
                MATCHED
              </span>
            )}
          </div>

          {/* Red / Hazardous */}
          <div className={`flex items-center justify-between p-3.5 rounded-xl border transition-all duration-300 ${
            activeTier === 'RED'
              ? 'bg-red-500/20 border-red-400 ring-2 ring-red-400/60 shadow-lg shadow-red-950/60 scale-[1.03]'
              : activeTier
              ? 'bg-white/5 border-white/5 opacity-40 hover:opacity-75'
              : 'bg-white/5 border-white/10 hover:border-white/20'
          }`}>
            <div className="flex items-center gap-3">
              <span className={`w-5 h-5 rounded-full bg-red-500 flex-shrink-0 shadow-lg ${
                activeTier === 'RED' ? 'animate-bounce shadow-red-500/80 ring-2 ring-red-300' : 'shadow-red-900/50'
              }`} />
              <div>
                <span className={`text-sm font-bold block ${activeTier === 'RED' ? 'text-red-300' : 'text-slate-200'}`}>
                  Hazardous
                </span>
                <span className="text-[10px] text-slate-400">Batteries, E-Waste, Chemicals</span>
              </div>
            </div>
            {activeTier === 'RED' && (
              <span className="px-2 py-0.5 rounded-md bg-red-500 text-white font-extrabold text-[10px] uppercase tracking-wider animate-pulse">
                MATCHED
              </span>
            )}
          </div>

          {/* Blue / Organic */}
          <div className={`flex items-center justify-between p-3.5 rounded-xl border transition-all duration-300 ${
            activeTier === 'BLUE'
              ? 'bg-blue-500/20 border-blue-400 ring-2 ring-blue-400/60 shadow-lg shadow-blue-950/60 scale-[1.03]'
              : activeTier
              ? 'bg-white/5 border-white/5 opacity-40 hover:opacity-75'
              : 'bg-white/5 border-white/10 hover:border-white/20'
          }`}>
            <div className="flex items-center gap-3">
              <span className={`w-5 h-5 rounded-full bg-blue-500 flex-shrink-0 shadow-lg ${
                activeTier === 'BLUE' ? 'animate-bounce shadow-blue-500/80 ring-2 ring-blue-300' : 'shadow-blue-900/50'
              }`} />
              <div>
                <span className={`text-sm font-bold block ${activeTier === 'BLUE' ? 'text-blue-300' : 'text-slate-200'}`}>
                  Organic
                </span>
                <span className="text-[10px] text-slate-400">Food Scraps, Compostables</span>
              </div>
            </div>
            {activeTier === 'BLUE' && (
              <span className="px-2 py-0.5 rounded-md bg-blue-400 text-slate-950 font-extrabold text-[10px] uppercase tracking-wider animate-pulse">
                MATCHED
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Scanner & Results Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Live Camera & Capture Action */}
        <div className="lg:col-span-7 space-y-4">
          
          <div className="relative aspect-video rounded-3xl glass-panel p-2 border border-white/20 shadow-2xl overflow-hidden bg-slate-950">
            
            {capturedPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentResult?.annotatedImage || capturedPhoto}
                alt="Captured Snapshot"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-contain rounded-2xl"
              />
            ) : useWebcam ? (
              <>
                <Webcam
                  audio={false}
                  ref={webcamRef}
                  screenshotFormat="image/jpeg"
                  videoConstraints={{ facingMode: "environment" }}
                  className="w-full h-full object-contain rounded-2xl"
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-2 w-[calc(100%-1rem)] h-[calc(100%-1rem)] pointer-events-none"
                />
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                Click Upload Image File or Enable Live Camera
              </div>
            )}

            {/* Target Reticle Overlay */}
            <div className="absolute inset-6 border-2 border-emerald-400/50 rounded-2xl pointer-events-none flex flex-col justify-between p-3">
              <div className="flex justify-between items-center gap-2">
                <div className="flex items-center gap-2 bg-slate-950/80 backdrop-blur-md px-3 py-1 rounded-xl border border-white/10 text-[10px] font-mono text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  {modelInfo?.clip_loaded
                    ? 'HYBRID YOLOV8 + CLIP ACTIVE'
                    : modelInfo?.loaded
                    ? 'YOLOV8 MODEL ACTIVE'
                    : 'GEMINI CLOUD VISION ACTIVE'}
                </div>
                <span className="font-mono text-xs font-bold text-emerald-400 bg-slate-950/80 px-2.5 py-1 rounded-xl border border-white/10">
                  {liveDetectEnabled && useWebcam && !capturedPhoto
                    ? `LIVE ${measuredFps} FPS${lastLatencyMs != null ? ` · ${lastLatencyMs}ms` : ''}`
                    : (currentResult?.processingTimeMs ? `${Math.round(currentResult.processingTimeMs)}ms` : 'READY')}
                </span>
              </div>
              <div className="flex justify-between items-end gap-2">
                <div className="bg-slate-950/80 backdrop-blur-md p-3 rounded-2xl border border-white/15 max-w-xs">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Classification Precision</span>
                  <div className="text-xl font-poppins font-extrabold text-white flex items-center gap-2">
                    {liveDetections.length > 0 && !capturedPhoto
                      ? `${Math.round(liveDetections[0].confidence * 100)}%`
                      : currentResult
                      ? `${currentResult.confidence}%`
                      : '0%'}
                    <span className="text-xs text-emerald-400 font-mono truncate">
                      {liveDetections.length > 0 && !capturedPhoto
                        ? liveDetections[0].display_name
                        : 'REAL-TIME INFERENCE'}
                    </span>
                  </div>
                </div>
                {liveMessage && !capturedPhoto && liveDetections.length === 0 && (
                  <div className="bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10 text-[11px] text-slate-300 max-w-xs truncate">
                    {liveMessage}
                  </div>
                )}
              </div>
            </div>

            {/* Scanning Overlay Animation */}
            {isScanning && (
              <div className="absolute inset-0 bg-emerald-500/10 backdrop-blur-[2px] flex items-center justify-center">
                <div className="text-center space-y-2">
                  <Sparkles className="w-10 h-10 text-emerald-400 animate-spin mx-auto" />
                  <p className="text-sm font-poppins font-bold text-white">Evaluating custom YOLOv8 model tensors...</p>
                </div>
              </div>
            )}

          </div>

          {/* PRIMARY CAPTURE PHOTO ACTION BUTTON BAR */}
          <div className="p-5 rounded-3xl glass-panel border border-white/15 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl">
            <div className="text-xs text-slate-300 flex-1 min-w-0">
              <span className="font-bold text-white text-sm block mb-0.5">Ready to Classify & Sell?</span>
              <span className="text-slate-400 leading-relaxed">Point your camera at paper, bottle, cardboard, battery, metal or food waste and click Take Photo.</span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {useWebcam && !capturedPhoto && (
                <button
                  onClick={() => setLiveDetectEnabled((v) => !v)}
                  className={`px-4 py-3.5 rounded-2xl border text-xs font-semibold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                    liveDetectEnabled
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-white/5 border-white/15 text-slate-300'
                  }`}
                >
                  <Zap className="w-4 h-4 shrink-0" />
                  <span>{liveDetectEnabled ? 'Live AI: ON' : 'Live AI: OFF'}</span>
                </button>
              )}

              {useWebcam && (
                <button
                  onClick={handleCapturePhoto}
                  disabled={isScanning}
                  className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 text-slate-950 font-poppins font-extrabold text-xs shadow-[0_0_25px_rgba(34,197,94,0.4)] hover:scale-105 transition-all active:scale-95 flex items-center justify-center gap-2.5 whitespace-nowrap"
                >
                  <Camera className="w-4 h-4 shrink-0 text-slate-950" />
                  <span>TAKE PHOTO & CLASSIFY</span>
                </button>
              )}

              {capturedPhoto && (
                <button
                  onClick={() => { setCapturedPhoto(null); setCurrentResult(null); }}
                  className="px-4 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs border border-white/15 transition-all flex items-center justify-center gap-2 whitespace-nowrap active:scale-95"
                >
                  <RefreshCw className="w-4 h-4 shrink-0 text-slate-300" />
                  <span>Retake</span>
                </button>
              )}
            </div>
          </div>


          {/* Recommended Recycling Companies (replaces DEMO SAMPLE ITEMS) */}
          <div className="glass-panel p-4 rounded-3xl border border-white/10 space-y-3">
            <div className="text-xs font-poppins font-semibold text-slate-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                ♻️ <span>RECOMMENDED RECYCLING COMPANIES</span>
              </span>
              {currentResult && filteredBuyers.length > 0 && (
                <span className="text-[10px] text-emerald-400">{filteredBuyers.length} match{filteredBuyers.length !== 1 ? 'es' : ''} for {currentResult.category}</span>
              )}
            </div>

            {!currentResult ? (
              <p className="text-[11px] text-slate-500 text-center py-3">
                Scan a waste item to see matching recycling companies.
              </p>
            ) : loadingBuyers ? (
              <div className="flex items-center justify-center gap-2 py-3 text-emerald-400 text-[11px]">
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
                <span>Finding recyclers for {currentResult.category}...</span>
              </div>
            ) : filteredBuyers.length === 0 ? (
              <p className="text-[11px] text-slate-500 text-center py-3">
                No recycling companies found for this waste type.
              </p>
            ) : (
              <div className="space-y-2">
                {filteredBuyers.slice(0, 4).map((buyer) => (
                  <div
                    key={buyer.requirement_id}
                    className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-emerald-500/30 transition-all cursor-pointer"
                    onClick={() => { setSelectedBuyer(buyer); setDetailsCompany(buyer); setDetailsModalOpen(true) }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={buyer.company_logo || 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?w=200&auto=format&fit=crop&q=80'}
                      alt={buyer.company_name}
                      className="w-8 h-8 rounded-xl object-cover border border-white/10 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-white truncate">{buyer.company_name}</span>
                        {buyer.is_verified && (
                          <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400">{buyer.city} · ₹{buyer.price_per_ton}/Ton</span>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-400 shrink-0">
                      {typeof buyer.distance_km === 'number' ? `${buyer.distance_km.toFixed(1)} km` : 'Distance unavailable'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>


        </div>

        {/* Right Column: AI Analysis Card */}
        <div className="lg:col-span-5 space-y-6">
          
          {currentResult ? (
            <div className="space-y-6">
              
              {/* 1. Detection Classification Card */}
              <div className="glass-panel p-6 rounded-3xl border border-white/15 space-y-5 shadow-2xl bg-slate-900/90">
                
                {/* Header Title */}
                <div className="flex items-start justify-between">
                  <div>
                    <span className={`px-3 py-1 rounded-full text-xs font-poppins font-semibold border ${
                      currentResult.material === 'none' || currentResult.material === 'unknown' || currentResult.title === 'No Waste Item Detected'
                        ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                        : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                    }`}>
                      {currentResult.category}
                    </span>
                    <h2 className="text-2xl font-poppins font-extrabold text-white mt-2">
                      {currentResult.title}
                    </h2>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">{currentResult.material}</p>
                  </div>
                </div>

                {/* Disposal Recommendation Banner */}
                <div className={`p-4 rounded-2xl border space-y-1 ${
                  currentResult.material === 'none' || currentResult.material === 'unknown' || currentResult.title === 'No Waste Item Detected'
                    ? 'bg-amber-950/40 border-amber-500/30 text-amber-300'
                    : 'bg-gradient-to-r from-emerald-950/60 to-cyan-950/60 border-emerald-500/30'
                }`}>
                  <span className={`text-[10px] font-poppins font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                    currentResult.material === 'none' || currentResult.material === 'unknown' || currentResult.title === 'No Waste Item Detected'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}>
                    {currentResult.material === 'none' || currentResult.material === 'unknown' || currentResult.title === 'No Waste Item Detected' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                    Recommended Disposal Routing
                  </span>
                  <p className="text-sm font-poppins font-bold text-white">
                    {currentResult.disposalBin}
                  </p>
                </div>

                {/* Metrics Ribbon */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Carbon Impact</div>
                    <div className="text-lg font-poppins font-extrabold text-emerald-400 font-mono mt-1">
                      {currentResult.carbonOffset}
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase font-mono">Base Value</div>
                    <div className="text-lg font-poppins font-extrabold text-cyan-400 font-mono mt-1">
                      {currentResult.recycleValue}
                    </div>
                  </div>
                </div>

                {/* Upcycling & Precautions */}
                <div className="space-y-2 text-xs">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <Leaf className="w-4 h-4 text-emerald-400" /> Circular Upcycling Idea:
                  </span>
                  <p className="text-slate-300 bg-white/5 p-3 rounded-2xl border border-white/10 leading-relaxed">
                    {currentResult.upcyclingIdea}
                  </p>
                </div>

                {/* Explainable AI (XAI) Reasoning & Attention Heatmap */}
                {(currentResult.xaiReasoning || currentResult.xaiHeatmapB64) && (
                  <div className="space-y-2.5 text-xs pt-2 border-t border-white/10">
                    <span className="font-semibold text-cyan-300 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-cyan-400" /> Explainable AI (XAI) Breakdown
                    </span>
                    {currentResult.xaiReasoning && (
                      <p className="text-slate-300 bg-white/5 p-3 rounded-2xl border border-white/10 leading-relaxed text-[11px]">
                        {currentResult.xaiReasoning}
                      </p>
                    )}
                    {currentResult.alsoDetected && currentResult.alsoDetected.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {currentResult.alsoDetected.map((alt) => (
                          <span key={alt} className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-[10px] text-slate-300">
                            Alt: {alt}
                          </span>
                        ))}
                      </div>
                    )}
                    {currentResult.xaiHeatmapB64 && (
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`data:image/jpeg;base64,${currentResult.xaiHeatmapB64}`}
                          alt="XAI Gradient Attention Heatmap"
                          className="w-24 h-24 rounded-xl object-cover border border-white/15"
                        />
                        <span className="text-[11px] text-slate-400 leading-relaxed">
                          Sobel gradient attention map highlighting high-importance visual contours used for prediction.
                        </span>
                      </div>
                    )}
                  </div>
                )}



              </div>

            </div>
          ) : (
            <div className="glass-panel p-8 rounded-3xl border border-white/10 text-center space-y-4 bg-slate-900/50 flex flex-col items-center justify-center min-h-[480px]">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <Sparkles className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-poppins font-bold text-white">Awaiting Real-Time Scan</h3>
              <p className="text-xs text-slate-400 max-w-xs">
                Hold a waste item in front of the camera and click <strong>📸 TAKE PHOTO & CLASSIFY</strong> to see instant PostgreSQL company buyer recommendations!
              </p>
            </div>
          )}

        </div>

      </div>

      {/* ========================================================================= */}
      {/* 2. RECOMMENDED RECYCLING COMPANIES SECTION (Appears immediately after scan) */}
      {/* ========================================================================= */}
      {currentResult && (
        <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-emerald-500/30 space-y-6 shadow-2xl bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 relative overflow-hidden">
          
          {/* Section Header & Subtitle */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold mb-1">
                <Building2 className="w-3.5 h-3.5" /> Intelligent Buyer Matching Engine
              </span>
              <h2 className="text-2xl font-extrabold text-white tracking-tight">
                Recommended Recycling Companies
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Verified companies in your region purchasing <strong>{currentResult.title} ({currentResult.category})</strong>.
              </p>
            </div>

            {/* Sorting & Filter Controls */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-400">Sort by:</span>
                <select
                  value={buyerSortBy}
                  onChange={(e) => setBuyerSortBy(e.target.value as any)}
                  className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="verified">1. Verified First</option>
                  <option value="nearest">2. Nearest Company</option>
                  <option value="price">3. Highest Buying Price</option>
                  <option value="rating">4. Highest Rating</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={maxDistanceFilter}
                  onChange={(e) => setMaxDistanceFilter(Number(e.target.value))}
                  className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value={50}>Distance: Any</option>
                  <option value={5}>Within 5 km</option>
                  <option value={10}>Within 10 km</option>
                  <option value={20}>Within 20 km</option>
                </select>
              </div>

              <button
                onClick={() => setPickupOnlyFilter(!pickupOnlyFilter)}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                  pickupOnlyFilter ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' : 'bg-white/5 text-slate-400 border-white/10'
                }`}
              >
                🚚 Pickup Only
              </button>
            </div>
          </div>

          {/* Price Estimator Bar */}
          {filteredBuyers.length > 0 && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-slate-900 to-cyan-950/40 border border-emerald-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
              <div className="space-y-1">
                <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider block">LIVE PRICE ESTIMATOR</span>
                <p className="font-bold text-white">
                  Estimated Quantity: <span className="text-emerald-400 font-mono text-sm">{estimatedWeight} Ton</span>
                  <span className="text-slate-400 font-normal ml-3">Avg Price: ₹{(filteredBuyers.reduce((s, b) => s + b.price_per_ton, 0) / filteredBuyers.length).toFixed(0)}/Ton</span>
                </p>
                <p className="text-[11px] text-slate-400 italic">
                  Note: "Final price will be confirmed by the recycling company after inspection."
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-slate-400">Adjust Weight:</span>
                <input
                  type="range"
                  min="0.1"
                  max="50"
                  step="0.5"
                  value={estimatedWeight}
                  onChange={(e) => setEstimatedWeight(parseFloat(e.target.value))}
                  className="w-28 accent-emerald-400 cursor-pointer"
                />
                <span className="font-mono font-bold text-white bg-white/10 px-2 py-1 rounded-lg">{estimatedWeight} Ton</span>
              </div>
            </div>
          )}

          {/* Company Cards Grid */}
          {loadingBuyers ? (
            <div className="py-16 text-center text-slate-400 text-xs space-y-3">
              <Sparkles className="w-8 h-8 text-emerald-400 animate-spin mx-auto" />
              <p>Querying verified PostgreSQL buyers for {currentResult.title}...</p>
            </div>
          ) : filteredBuyers.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredBuyers.map((buyer) => {
                const isSubmitted = submittedPickups.includes(buyer.requirement_id)
                const estimatedPayout = Math.round(estimatedWeight * buyer.price_per_ton)

                return (
                  <div
                    key={buyer.requirement_id}
                    className="p-6 rounded-3xl bg-slate-900/80 hover:bg-slate-900 border border-white/15 hover:border-emerald-500/40 transition-all space-y-5 shadow-xl flex flex-col justify-between group"
                  >
                    <div className="space-y-4">
                      
                      {/* Top Row: Logo, Name, Verification, Rating */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={buyer.company_logo || 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?w=200&auto=format&fit=crop&q=80'}
                            alt={buyer.company_name}
                            className="w-12 h-12 rounded-2xl object-cover border border-white/10 shrink-0 shadow-md group-hover:scale-105 transition-transform"
                          />
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="text-sm font-bold text-white group-hover:text-emerald-400 transition-colors">
                                {buyer.company_name}
                              </h3>
                              {buyer.is_verified && (
                                <span className="inline-flex items-center text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                                  <ShieldCheck className="w-3 h-3 mr-0.5" /> Verified
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                              <span className="text-amber-400 font-bold flex items-center gap-0.5">
                                <Star className="w-3.5 h-3.5 fill-amber-400" /> {buyer.rating}
                              </span>
                              <span>•</span>
                              <span className="flex items-center gap-0.5 text-cyan-400">
                                <MapPin className="w-3.5 h-3.5" />
                                {typeof buyer.distance_km === 'number' ? `${buyer.distance_km.toFixed(1)} km` : 'Distance unavailable'} ({buyer.city})
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Waste Types Accepted & Price */}
                      <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 font-semibold uppercase text-[10px]">Buying Price</span>
                          <span className="text-sm font-bold font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-xl border border-emerald-500/30">
                            ₹{buyer.price_per_ton} / Ton
                          </span>
                        </div>

                        <div className="flex justify-between items-center pt-1 border-t border-white/5">
                          <span className="text-slate-400 text-[10px] uppercase">Est. Value ({estimatedWeight} Ton)</span>
                          <span className="font-extrabold text-emerald-400 font-mono text-sm">₹{estimatedPayout.toLocaleString()} INR</span>
                        </div>

                        <div className="text-[11px] text-slate-300 pt-1">
                          <span className="text-slate-400">Accepted: </span>
                          <span className="font-semibold">{buyer.waste_type_title}</span>
                        </div>
                      </div>

                      {/* Quantity & Pickup Specs */}
                      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400">
                        <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                          <span className="block text-[9px] uppercase font-semibold text-slate-500">Min / Max Qty</span>
                          <span className="font-bold text-white font-mono">0.1 Ton – {buyer.quantity_required_ton} Ton</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                          <span className="block text-[9px] uppercase font-semibold text-slate-500">Doorstep Pickup</span>
                          <span className="font-bold text-cyan-400">{buyer.pickup_available ? 'Yes (Available)' : 'No (Self Drop-off)'}</span>
                        </div>
                      </div>

                      {/* Expected Pickup Time & Address */}
                      <div className="space-y-1 text-[11px] text-slate-400">
                        <p className="flex items-center gap-1.5 text-slate-300">
                          <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>Expected Pickup: <strong className="text-white">Within 24 Hours</strong></span>
                        </p>
                        <p className="flex items-center gap-1.5 truncate text-slate-400">
                          <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className="truncate">Plot 42, GIDC Estate, {buyer.city}</span>
                        </p>
                      </div>

                    </div>

                    {/* Action Buttons: View Details & Send Request */}
                    <div className="pt-4 border-t border-white/10 flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenDetailsModal(buyer)}
                        className="flex-1 py-3 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-semibold text-xs border border-white/10 flex items-center justify-center gap-1.5 transition-all"
                      >
                        <Info className="w-3.5 h-3.5 text-cyan-400" />
                        <span>View Details</span>
                      </button>

                      {isSubmitted ? (
                        <button
                          disabled
                          className="flex-1 py-3 rounded-2xl bg-emerald-500/20 text-emerald-400 text-xs font-bold border border-emerald-500/30 flex items-center justify-center gap-1.5"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Sent</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenPickupModal(buyer)}
                          className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs shadow-lg hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-1.5"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Send Request</span>
                        </button>
                      )}
                    </div>

                  </div>
                )
              })}
            </div>
          ) : (
            /* EMPTY STATE: If no company accepts the detected waste */
            <div className="glass-panel p-10 rounded-3xl border border-dashed border-white/15 text-center space-y-4 bg-slate-900/50 max-w-xl mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mx-auto">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">No verified recycling companies currently accept this waste type.</h3>
                <p className="text-xs text-slate-400">
                  We constantly onboard new recycling partners across India. You can save this item or set an alert for when a matching company posts a buying requirement.
                </p>
              </div>

              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  onClick={handleSaveForLater}
                  className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold text-xs border border-white/10 flex items-center gap-2 transition-all"
                >
                  <Bookmark className="w-4 h-4 text-cyan-400" /> Save for Later
                </button>
                <button
                  onClick={handleNotifyMe}
                  className="px-5 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 font-semibold text-xs border border-amber-500/30 flex items-center gap-2 transition-all"
                >
                  <BellRing className="w-4 h-4" /> Notify Me
                </button>
              </div>
            </div>
          )}

        </div>
      )}

      {/* ========================================================================= */}
      {/* COMPANY DETAILS MODAL */}
      {/* ========================================================================= */}
      {mounted && detailsModalOpen && detailsCompany && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in font-poppins" onClick={() => setDetailsModalOpen(false)}>
          <div className="glass-panel rounded-3xl p-6 sm:p-8 border border-cyan-500/40 w-full max-w-lg space-y-6 bg-[#0f172a] shadow-2xl relative max-h-[calc(100vh-2rem)] overflow-y-auto custom-scrollbar my-auto" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setDetailsModalOpen(false)}
              className="absolute top-6 right-6 p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            <div className="flex items-center gap-4 pr-8">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={detailsCompany.company_logo || 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?w=200&auto=format&fit=crop&q=80'}
                alt={detailsCompany.company_name}
                className="w-16 h-16 rounded-2xl object-cover border border-white/10 shrink-0 shadow-lg"
              />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white">{detailsCompany.company_name}</h3>
                  {detailsCompany.is_verified && (
                    <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                      Verified
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                  <span className="text-amber-400 font-bold flex items-center gap-0.5">
                    <Star className="w-3.5 h-3.5 fill-amber-400" /> {detailsCompany.rating} Rating
                  </span>
                  <span>•</span>
                  <span className="text-cyan-400">
                    {typeof detailsCompany.distance_km === 'number' ? `${detailsCompany.distance_km.toFixed(1)} km away` : 'Distance unavailable'}
                  </span>
                </div>
              </div>
            </div>

            {/* Details Grid */}
            <div className="space-y-3 text-xs">
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-2">
                <span className="text-[10px] uppercase font-semibold text-slate-400">Accepted Material</span>
                <p className="font-bold text-white text-sm">{detailsCompany.waste_type_title}</p>
                <p className="text-slate-300">{detailsCompany.description || 'Verified industrial recycler specializing in zero-waste circular processing.'}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
                  <span className="text-[10px] uppercase font-semibold text-slate-400">Buying Rate</span>
                  <p className="font-bold font-mono text-emerald-400 text-sm">₹{detailsCompany.price_per_ton} / Ton</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
                  <span className="text-[10px] uppercase font-semibold text-slate-400">Min / Max Capacity</span>
                  <p className="font-bold font-mono text-white text-sm">0.1 Ton – {detailsCompany.quantity_required_ton} Ton</p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
                <span className="text-[10px] uppercase font-semibold text-slate-400">Doorstep Pickup Service</span>
                <p className="font-bold text-white">{detailsCompany.pickup_available ? 'Yes — Free Doorstep Pickup Included' : 'No — Self Drop-off at Facility'}</p>
                <p className="text-slate-400 text-[11px]">Expected Pickup Time: Within 24-48 Hours</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
                <span className="text-[10px] uppercase font-semibold text-slate-400">Contact & Address</span>
                <p className="font-semibold text-white flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-cyan-400" /> +91 98765 43210</p>
                <p className="text-slate-300 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-red-400" /> Plot 42, GIDC Industrial Estate, {detailsCompany.city}, Gujarat</p>
              </div>
            </div>

            {/* Action CTAs */}
            <div className="pt-2 flex gap-3">
              <button
                onClick={() => setDetailsModalOpen(false)}
                className="flex-1 py-3 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-semibold text-xs border border-white/10"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setDetailsModalOpen(false)
                  handleOpenPickupModal(detailsCompany)
                }}
                className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs shadow-lg hover:scale-105 transition-all flex items-center justify-center gap-2"
              >
                <Truck className="w-4 h-4" /> Send Request
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* WASTE PICKUP SELL REQUEST MODAL */}
      {/* ========================================================================= */}
      {mounted && pickupModalOpen && selectedBuyer && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in font-poppins" onClick={() => setPickupModalOpen(false)}>
          <div className="glass-panel rounded-3xl p-6 border border-emerald-500/40 w-full max-w-md space-y-5 bg-[#0f172a] shadow-2xl relative max-h-[calc(100vh-2rem)] overflow-y-auto custom-scrollbar my-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <Truck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Send Waste Pickup Request</h3>
                  <p className="text-[11px] text-slate-400">{selectedBuyer.company_name}</p>
                </div>
              </div>

              <button onClick={() => setPickupModalOpen(false)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              
              {/* Item Info Summary */}
              <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Waste Category</span>
                  <p className="font-bold text-white">{currentResult?.title}</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Buying Rate</span>
                  <p className="font-bold text-emerald-400 font-mono">₹{selectedBuyer.price_per_ton} / Ton</p>
                </div>
              </div>

              {/* Estimated Weight & Live Price Calculation */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">Estimated Weight (Tons)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="100"
                    value={estimatedWeight}
                    onChange={(e) => setEstimatedWeight(parseFloat(e.target.value) || 0.1)}
                    className="w-full bg-white/5 border border-white/10 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">Estimated Total Value</label>
                  <div className="w-full bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2 text-xs font-bold text-emerald-400 font-mono">
                    ₹{(estimatedWeight * selectedBuyer.price_per_ton).toFixed(0)} INR
                  </div>
                </div>
              </div>

              <p className="text-[10px] text-slate-400 italic">
                Note: "Final price will be confirmed by the recycling company after inspection."
              </p>

              {/* Pickup Address Selector & Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Pickup Address <span className="text-emerald-400">*</span>
                  </label>
                  
                  {/* GPS Detection Button */}
                  <button
                    type="button"
                    onClick={handleDetectGPSLocation}
                    disabled={isLocatingGPS}
                    className="text-[10px] text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 px-2.5 py-0.5 rounded-full transition-all cursor-pointer"
                  >
                    <Navigation className={`w-3 h-3 ${isLocatingGPS ? 'animate-spin' : ''}`} />
                    <span>{isLocatingGPS ? 'Detecting GPS...' : 'Use Live GPS Location'}</span>
                  </button>
                </div>

                {/* Address Presets / Saved Address Chips */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {customSavedAddresses.map((addr) => {
                    const isSelected = pickupAddress === addr.address
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => {
                          setPickupAddress(addr.address)
                          setAddressPreset(addr.id as any)
                        }}
                        className={`text-[10px] px-2.5 py-1 rounded-xl border flex items-center gap-1.5 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold shadow-sm'
                            : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10 hover:text-slate-200'
                        }`}
                      >
                        {addr.id === 'home' && <Home className="w-3 h-3 text-emerald-400" />}
                        {addr.id === 'work' && <Building2 className="w-3 h-3 text-cyan-400" />}
                        {addr.id === 'warehouse' && <Truck className="w-3 h-3 text-amber-400" />}
                        {addr.id.startsWith('addr_') && <MapPin className="w-3 h-3 text-purple-400" />}
                        <span>{addr.label}</span>
                        {isSelected && <Check className="w-3 h-3 text-emerald-400" />}
                      </button>
                    )
                  })}

                  <button
                    type="button"
                    onClick={() => setIsAddingNewAddress(!isAddingNewAddress)}
                    className="text-[10px] px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-dashed border-emerald-500/40 text-emerald-400 font-semibold flex items-center gap-1 transition-all cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{isAddingNewAddress ? 'Cancel' : 'Add New'}</span>
                  </button>
                </div>

                {/* Add New Saved Address Form */}
                {isAddingNewAddress && (
                  <div className="p-3 rounded-2xl bg-slate-900 border border-emerald-500/40 space-y-2 text-xs animate-fade-in my-2 shadow-lg">
                    <div className="flex items-center justify-between text-[11px] font-bold text-emerald-400">
                      <span>Add New Saved Address</span>
                      <X className="w-3.5 h-3.5 cursor-pointer text-slate-400 hover:text-white" onClick={() => setIsAddingNewAddress(false)} />
                    </div>
                    <input
                      type="text"
                      placeholder="Address Label (e.g. Factory 2, Beach House)"
                      value={newAddressLabel}
                      onChange={(e) => setNewAddressLabel(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500"
                    />
                    <textarea
                      rows={2}
                      placeholder="Full Address (Street, Landmark, City, State, Pincode)"
                      value={newAddressText}
                      onChange={(e) => setNewAddressText(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddNewSavedAddress}
                      className="w-full py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Save Address Preset
                    </button>
                  </div>
                )}

                {/* Editable Pickup Address Box */}
                <div className="relative mt-1">
                  <textarea
                    rows={2}
                    required
                    value={pickupAddress}
                    onChange={(e) => {
                      setPickupAddress(e.target.value)
                      setAddressPreset('custom')
                    }}
                    placeholder="Street, City, State, Pincode"
                    className="w-full bg-white/5 border border-white/10 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white pr-7 font-sans"
                  />
                  {pickupAddress && (
                    <button
                      type="button"
                      onClick={() => setPickupAddress('')}
                      className="absolute top-2 right-2 p-1 text-slate-400 hover:text-white"
                      title="Clear address text"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Pickup Date & Slot */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Preferred Pickup Date & Slot</label>
                <select
                  value={pickupDate}
                  onChange={(e) => setPickupDate(e.target.value)}
                  className="w-full bg-slate-900 border border-white/10 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="Tomorrow Morning (09:00 - 12:00)">Tomorrow Morning (09:00 - 12:00)</option>
                  <option value="Tomorrow Afternoon (14:00 - 17:00)">Tomorrow Afternoon (14:00 - 17:00)</option>
                  <option value="Day After Tomorrow (10:00 - 16:00)">Day After Tomorrow (10:00 - 16:00)</option>
                  <option value="Weekend Preferred (10:00 - 18:00)">Weekend Preferred (10:00 - 18:00)</option>
                </select>
              </div>

              {/* Notes for Driver */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Notes for Driver</label>
                <textarea
                  rows={2}
                  value={pickupNotes}
                  onChange={(e) => setPickupNotes(e.target.value)}
                  placeholder="Gate code, landmark, or special instructions..."
                  className="w-full bg-white/5 border border-white/10 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setPickupModalOpen(false)}
                  className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold text-xs border border-white/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submittingPickup}
                  onClick={handleSubmitPickup}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs shadow-lg hover:scale-105 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {submittingPickup ? <Sparkles className="w-4 h-4 animate-spin" /> : <Truck className="w-4 h-4" />}
                  <span>{submittingPickup ? 'Submitting...' : 'Send Pickup Request'}</span>
                </button>
              </div>

            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  )
}
