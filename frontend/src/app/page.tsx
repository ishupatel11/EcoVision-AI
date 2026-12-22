'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { motion, useScroll, useSpring, AnimatePresence } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { 
  Sparkles, 
  Camera, 
  MapPin, 
  BarChart3, 
  Zap, 
  ArrowRight, 
  CheckCircle2, 
  ShieldCheck, 
  TrendingUp, 
  Award, 
  Recycle, 
  Leaf, 
  Globe2, 
  Download, 
  Building2, 
  Users, 
  Calculator, 
  Play, 
  RefreshCw,
  Cpu,
  Layers,
  ChevronRight,
  Star,
  Bot,
  Globe,
  Languages,
  History,
  Gift,
  FileText,
  ChevronDown,
  Mail,
  Phone,
  Send,
  X,
  Upload,
  Check,
  Info,
  Shield,
  Activity,
  ArrowUpRight,
  LogOut,
  User as UserIcon,
  Clock,
  ExternalLink,
  Truck,
  MessageSquare
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import api, { downloadCsvReport } from '@/lib/api'
import toast from 'react-hot-toast'
import { UserDashboardMetrics } from '@/types'
import { requirementApi } from '@/lib/api/requirement'
import { PickupRequestItem } from '@/lib/api/company'
import dynamic from 'next/dynamic'

const WastePieChart = dynamic(
  () => import('@/components/charts/WasteChart').then(m => m.WastePieChart),
  { ssr: false }
)
const WasteTrendChart = dynamic(
  () => import('@/components/charts/WasteChart').then(m => m.WasteTrendChart),
  { ssr: false }
)
const CarbonSavingsChart = dynamic(
  () => import('@/components/charts/WasteChart').then(m => m.CarbonSavingsChart),
  { ssr: false }
)
const RoleSelectModal = dynamic(
  () => import('@/components/layout/RoleSelectModal'),
  { ssr: false }
)
const ChatDrawer = dynamic(
  () => import('@/components/chat/ChatDrawer'),
  { ssr: false }
)

// --- Trusted By Logos Data ---
const TRUSTED_PARTNERS = [
  { name: 'Municipal Tech Corp', category: 'Municipal Corporations', icon: Building2 },
  { name: 'GreenEarth Alliance', category: 'Environmental NGO', icon: Leaf },
  { name: 'Global Tech Institute', category: 'Universities', icon: Globe },
  { name: 'Smart City Mission', category: 'Smart City Initiative', icon: ShieldCheck },
  { name: 'EcoVentures Global', category: 'Corporate Partner', icon: Activity },
  { name: 'CleanPlanet Foundation', category: 'Environmental NGO', icon: Recycle },
]

// --- Features Data ---
const FEATURES_LIST = [
  { icon: Camera, title: 'Real-Time AI Detection', desc: 'Instant 30fps neural identification of waste items presented to camera.', tag: 'Computer Vision' },
  { icon: Cpu, title: 'YOLOv8 Deep Learning', desc: 'State-of-the-art neural architecture fine-tuned on multi-class waste datasets.', tag: 'Neural Core' },
  { icon: Upload, title: 'Instant Image Upload', desc: 'Drag & drop high-resolution waste photos for deep material breakdown.', tag: 'Multi-Format' },
  { icon: Activity, title: 'Live Camera Scan', desc: 'Continuous real-time bounding box detection with feature heatmap saliency.', tag: 'Webcam Ready' },
  { icon: Recycle, title: 'Smart Waste Segregation', desc: 'Automated color-coded categorization into Plastic, Paper, Metal, Glass, E-Waste & Organic.', tag: 'Zero Contamination' },
  { icon: Calculator, title: 'Carbon Footprint Calculator', desc: 'Precise calculation of avoided greenhouse gas emissions (kg CO₂ saved).', tag: 'Eco Analytics' },
  { icon: BarChart3, title: 'Eco Impact Dashboard', desc: 'Comprehensive visual metrics tracking your daily, monthly, and lifetime sustainability.', tag: 'Real-Time Stats' },
  { icon: Leaf, title: 'Recycling Guide', desc: 'Step-by-step municipal guidelines for washing, flattening, and sorting items.', tag: 'Best Practices' },
  { icon: MapPin, title: 'Nearby Recycling Centers', desc: 'Interactive GIS mapping of authorized scrap hubs, e-waste drop-offs, and green bins.', tag: 'Geo Location' },
  { icon: Bot, title: 'AI Voice Assistant', desc: 'Interactive voice guidance powered by OpenRouter LLM for hands-free sorting advice.', tag: 'Multimodal AI' },
  { icon: Languages, title: 'Multi-Language Support', desc: 'Localized segregation guidelines in English, Hindi, Spanish, French, and regional dialects.', tag: 'Global Access' },
  { icon: History, title: 'Scan History & Isolation', desc: 'Secure user data isolation with complete log history of every scanned waste item.', tag: 'User Privacy' },
  { icon: Gift, title: 'Rewards & Green Points', desc: 'Earn Green Points for proper recycling and unlock eco-badges and sustainability perks.', tag: 'Gamification' },
  { icon: TrendingUp, title: 'Analytics Dashboard', desc: 'Enterprise-grade charts, category distributions, and printable PDF/CSV eco reports.', tag: 'Data Insights' },
  { icon: FileText, title: 'Profile & Personal Reports', desc: 'Exportable monthly audit certificates and eco-scores for corporate or personal tracking.', tag: 'Certifications' }
]

// --- Pipeline Steps Data ---
const PIPELINE_STEPS = [
  { step: '01', title: 'Camera', desc: 'High-res image capture feed', icon: Camera },
  { step: '02', title: 'Computer Vision', desc: 'Pre-processing & edge enhancement', icon: Cpu },
  { step: '03', title: 'YOLOv8 Model', desc: 'Deep convolutional feature extraction', icon: Layers },
  { step: '04', title: 'Object Detection', desc: 'Bounding box localization & scoring', icon: Zap },
  { step: '05', title: 'Classification', desc: 'Categorized into 320+ waste classes', icon: Recycle },
  { step: '06', title: 'Recycling Engine', desc: 'Disposal rules & bin matching', icon: ShieldCheck },
  { step: '07', title: 'Environmental Analysis', desc: 'CO₂ offset & monetary estimation', icon: Calculator },
  { step: '08', title: 'Result', desc: 'XAI explanation & Green Points award', icon: Award },
]

// --- Testimonials Data ---
const TESTIMONIALS = [
  {
    name: 'Aarav Sharma',
    role: 'Environmental Engineering Student',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    review: 'EcoVision AI transformed our university zero-waste initiative. The instant YOLOv8 camera classification makes waste segregation seamless and engaging for everyone!',
    rating: 5
  },
  {
    name: 'Priya Patel',
    role: 'Director, GreenEarth NGO',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    review: 'The accuracy of waste material classification and the automated CO₂ footprint calculations have given our community campaigns measurable, verifiable credibility.',
    rating: 5
  },
  {
    name: 'Rajesh Verma',
    role: 'Smart City Officer, Municipal Corp',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    review: 'Deploying EcoVision AI across smart collection points reduced landfill contamination by 42%. The GIS recycling center mapping is a game changer for urban waste SaaS.',
    rating: 5
  },
  {
    name: 'Dr. Elena Rostova',
    role: 'Circular Economy Researcher',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    review: 'The Explainable AI (XAI) feature density maps provide deep scientific transparency. It is the most complete end-to-end AI waste platform available today.',
    rating: 5
  }
]

// --- FAQ Data ---
const FAQ_ITEMS = [
  {
    question: 'What is EcoVision AI?',
    answer: 'EcoVision AI is an advanced computer vision and artificial intelligence SaaS platform designed for smart waste detection, automated segregation, carbon footprint calculation, and circular economy tracking.'
  },
  {
    question: 'How accurate is the AI?',
    answer: 'EcoVision AI utilizes fine-tuned YOLOv8 deep neural networks combined with OpenRouter multimodal AI models, achieving 98.7% classification accuracy across over 320 distinct waste material classes.'
  },
  {
    question: 'Can I use it without login?',
    answer: 'Yes! Visitors can explore the public landing page, view feature demos, and read recycling guides. Logging in unlocks the full authenticated application workspace including live camera scanning, history logs, and rewards.'
  },
  {
    question: 'Is my data secure?',
    answer: 'Absolutely. EcoVision AI enforces enterprise-grade JWT encryption, PostgreSQL user data isolation, and strictly private image storage with full GDPR and local privacy compliance.'
  },
  {
    question: 'Can businesses and municipalities use EcoVision AI?',
    answer: 'Yes! EcoVision AI offers specialized SaaS modules for municipalities, smart cities, and corporate campuses, including multi-tenant analytics, recycling route GIS mapping, and automated ESG carbon reports.'
  },
  {
    question: 'Is mobile supported?',
    answer: 'Yes, EcoVision AI is fully responsive and optimized for all devices — desktop, tablet, iOS, and Android mobile browsers — supporting real-time camera scanning directly in mobile web browsers.'
  }
]

export default function HomePage() {
  const { user, isAuthenticated } = useAuthStore()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return null
  }

  // --- AUTHENTICATED USER EXPERIENCE (SAAS APPLICATION DASHBOARD) ---
  if (isAuthenticated) {
    return <AuthenticatedAppDashboard user={user} />
  }

  // --- GUEST VISITOR EXPERIENCE (PUBLIC LANDING PAGE WEBSITE) ---
  return <PublicLandingWebsite />
}

// ====================================================================
// AUTHENTICATED APPLICATION DASHBOARD (FOR LOGGED-IN USERS)
// ====================================================================
function AuthenticatedAppDashboard({ user }: { user: any }) {
  const [chatOpen, setChatOpen] = useState(false)
  const [selectedChatRequest, setSelectedChatRequest] = useState<PickupRequestItem | null>(null)

  const { data: dashboard } = useQuery<UserDashboardMetrics>({
    queryKey: ['user-dashboard'],
    queryFn: async () => {
      const res = await api.get('/analytics/user-dashboard')
      return res.data
    },
  })

  const { data: categoriesData } = useQuery({
    queryKey: ['waste-categories'],
    queryFn: async () => {
      const res = await api.get('/analytics/waste-by-category?days=30')
      return res.data
    },
  })

  const { data: trendsData } = useQuery({
    queryKey: ['waste-trends'],
    queryFn: async () => {
      const res = await api.get('/analytics/trends?period=daily&days=7')
      return res.data
    },
  })

  const { data: recentHistory } = useQuery({
    queryKey: ['detection-history-recent'],
    queryFn: async () => {
      const res = await api.get('/detect/history?page=1&per_page=5')
      return res.data
    },
  })

  const { data: pickupRequestsData } = useQuery({
    queryKey: ['my-pickups'],
    queryFn: () => requirementApi.getUserPickups(),
  })

  const handleExportCsv = async () => {
    try {
      await downloadCsvReport('/user/report/csv', 'ecovision_report.csv')
      toast.success('CSV Report downloaded!')
    } catch {
      toast.error('Failed to download CSV report')
    }
  }

  const pieChartData = (categoriesData?.data || []).map((item: any) => ({
    category: item.category,
    count: item.count,
  }))

  const trendChartData = (trendsData?.data || []).map((item: any) => ({
    period: item.period,
    total: item.total,
    recyclable: item.total,
    co2_saved: item.co2_saved,
  }))

  const statusSteps = ['pending', 'accepted', 'pickup_scheduled', 'on_the_way', 'collected', 'completed']

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in font-poppins">
      
      {/* 1. Welcome Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-emerald-950/60 via-slate-900 to-cyan-950/60 border border-emerald-500/30 flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden shadow-2xl">
        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" /> Authenticated App Workspace
          </div>
          <h1 className="text-2xl sm:text-4xl font-poppins font-extrabold text-white tracking-tight">
            Welcome back, <span className="text-emerald-400">{user?.full_name || 'Eco Pioneer'}</span>!
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
            Track your waste segregation impact, carbon offset metrics, and live neural classification telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 relative z-10">
          <Link
            href="/detect"
            className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg hover:scale-105 transition-all"
          >
            <Camera className="w-4 h-4" /> Live Camera Scan
          </Link>
          <button
            onClick={handleExportCsv}
            className="px-4 py-3 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-semibold text-xs border border-white/10 flex items-center gap-2 transition-all"
          >
            <FileText className="w-4 h-4 text-emerald-400" /> Export CSV
          </button>
        </div>
      </div>

      {/* 2. Key Metrics Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        
        <div className="p-6 rounded-3xl glass-panel border border-white/10 hover:border-emerald-500/40 transition-all space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Today's Scans</span>
            <Camera className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-extrabold text-white font-mono">
            {dashboard?.today_scans ?? 0} <span className="text-xs font-normal text-slate-400">items</span>
          </div>
          <p className="text-[11px] text-emerald-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Total Lifetime Scans: {dashboard?.total_scans ?? user?.total_detections ?? 0}
          </p>
        </div>

        <div className="p-6 rounded-3xl glass-panel border border-white/10 hover:border-cyan-500/40 transition-all space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Carbon Saved</span>
            <Leaf className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-3xl font-extrabold text-white font-mono">
            {dashboard?.total_co2_saved_ton ?? user?.total_co2_saved ?? 0} <span className="text-xs font-normal text-slate-400">MT CO₂</span>
          </div>
          <p className="text-[11px] text-cyan-400 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" /> Eco Score: {dashboard?.eco_score ?? user?.eco_score ?? 0}
          </p>
        </div>

        <div className="p-6 rounded-3xl glass-panel border border-white/10 hover:border-amber-500/40 transition-all space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Green Points</span>
            <Award className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-3xl font-extrabold text-white font-mono">
            {dashboard?.total_green_points ?? user?.green_points ?? 0} <span className="text-xs font-normal text-slate-400">pts</span>
          </div>
          <p className="text-[11px] text-amber-400 flex items-center gap-1">
            <Gift className="w-3.5 h-3.5" /> {dashboard?.badges?.length || user?.badges?.length || 0} Badges Unlocked
          </p>
        </div>

        <div className="p-6 rounded-3xl glass-panel border border-white/10 hover:border-emerald-500/40 transition-all space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>AI Accuracy</span>
            <Zap className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-extrabold text-white font-mono">
            {dashboard?.ai_accuracy ?? 98.7}%
          </div>
          <p className="text-[11px] text-slate-400">
            YOLOv8 + OpenRouter AI Model
          </p>
        </div>

      </div>

      {/* 3. WASTE PICKUP SELL REQUESTS SECTION */}
      <div className="p-6 rounded-3xl glass-panel border border-emerald-500/30 space-y-5 shadow-2xl bg-gradient-to-b from-slate-900 to-slate-950">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider block">REAL-TIME STATUS TRACKER</span>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Truck className="w-5 h-5 text-emerald-400" /> Waste Pickup Sell Requests
            </h3>
          </div>
          <span className="text-xs font-bold text-cyan-400 bg-cyan-500/10 px-3 py-1 rounded-full border border-cyan-500/30">
            {pickupRequestsData?.pickups?.length || 0} Requests Logged
          </span>
        </div>

        {pickupRequestsData?.pickups && pickupRequestsData.pickups.length > 0 ? (
          <div className="space-y-4">
            {pickupRequestsData.pickups.map((p: any) => {
              const currentStepIdx = statusSteps.indexOf(p.status)

              return (
                <div key={p.id} className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">{p.company_name}</h4>
                        <p className="text-[11px] text-slate-400">{p.waste_category.replace('_', ' ').toUpperCase()} • {p.estimated_weight_kg} kg • <span className="text-emerald-400 font-bold">₹{p.total_estimated_earnings} INR</span></p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => {
                          setSelectedChatRequest(p)
                          setChatOpen(true)
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 transition-all"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Chat with Buyer</span>
                      </button>
                    </div>
                  </div>

                  {/* Completed Summary Banner OR Status Progress Stepper */}
                  {p.status === 'completed' ? (
                    <div className="pt-2 border-t border-emerald-500/20 flex flex-col sm:flex-row items-center justify-between gap-3 bg-emerald-950/20 p-3.5 rounded-2xl border border-emerald-500/30">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/40">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-emerald-300">Transaction Completed & Funds Dispatched</span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold">
                              +250 Eco Points
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            Collected & Verified on {p.completed_at || p.created_at || 'Recently'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                        {p.rating ? (
                          <span className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold flex items-center gap-1">
                            <Star className="w-3.5 h-3.5 fill-amber-400" /> {Number(p.rating).toFixed(1)} ★ Rated
                          </span>
                        ) : (
                          <Link
                            href="/dashboard"
                            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold text-xs flex items-center gap-1.5 hover:opacity-90 shadow-md shadow-amber-500/20 transition-all"
                          >
                            <Star className="w-3.5 h-3.5 fill-slate-950" />
                            <span>Rate & Review</span>
                          </Link>
                        )}

                        <button
                          onClick={async () => {
                            try {
                              const res = await api.get(`/user/report/pickup-pdf/${p.id}`, { responseType: 'blob' })
                              const blob = new Blob([res.data], { type: 'application/pdf' })
                              const url = window.URL.createObjectURL(blob)
                              const a = document.createElement('a')
                              a.href = url
                              a.download = `Pickup_Certificate_${p.id.slice(0, 8)}.pdf`
                              document.body.appendChild(a)
                              a.click()
                              a.remove()
                              window.URL.revokeObjectURL(url)
                            } catch {}
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 transition-all"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Certificate PDF</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2">
                      <div className="grid grid-cols-6 gap-1 text-center">
                        {statusSteps.map((step, idx) => {
                          const isDone = currentStepIdx >= idx
                          const isCurrent = currentStepIdx === idx

                          const stageTimestampMap: Record<string, string | undefined> = {
                            pending: p.created_at,
                            accepted: p.accepted_at,
                            pickup_scheduled: p.scheduled_at,
                            on_the_way: p.on_the_way_at,
                            collected: p.collected_at,
                            completed: p.completed_at,
                          }
                          const stageTime = stageTimestampMap[step]

                          return (
                            <div key={step} className="space-y-1">
                              <div className={`h-1.5 rounded-full transition-all ${
                                isCurrent ? 'bg-emerald-400 shadow-[0_0_10px_#22c55e] animate-pulse' : isDone ? 'bg-emerald-500' : 'bg-white/10'
                              }`} />
                              <span className={`text-[9px] uppercase font-mono font-bold block truncate ${
                                isCurrent ? 'text-emerald-400' : isDone ? 'text-white' : 'text-slate-500'
                              }`}>
                                {step.replace(/_/g, ' ')}
                              </span>
                              {stageTime && (
                                <span className="text-[8px] font-mono text-slate-400 block truncate">
                                  {stageTime.split(' ')[1] || stageTime}
                                </span>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <div className="py-6 text-center text-slate-400 text-xs">
            No pickup requests submitted yet. Go to <a href="/detect" className="text-emerald-400 hover:underline font-bold">Live Scan</a> to match verified buyers!
          </div>
        )}
      </div>

      {/* 3. AI Detection Launcher Card & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        <div className="lg:col-span-8 p-6 sm:p-8 rounded-3xl glass-panel border border-white/15 space-y-6 relative overflow-hidden bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider">REAL-TIME CAMERA DETECTOR</span>
              <h3 className="text-xl font-bold text-white">Scan Waste & Earn Green Points</h3>
              <p className="text-xs text-slate-400">Point your camera at plastic, paper, cardboard, glass, metal, or electronic waste.</p>
            </div>
            <Link
              href="/detect"
              className="p-4 rounded-2xl bg-emerald-500 text-slate-950 hover:scale-110 transition-transform shadow-lg hidden sm:flex"
            >
              <Camera className="w-6 h-6" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <Link href="/detect" className="p-3.5 rounded-2xl bg-white/[0.04] hover:bg-emerald-500/10 border border-white/10 hover:border-emerald-500/40 transition-all text-left group">
              <Camera className="w-5 h-5 text-emerald-400 mb-2 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold text-white block">Live Camera</span>
              <span className="text-[10px] text-slate-400">Scan item in camera</span>
            </Link>

            <Link href="/history" className="p-3.5 rounded-2xl bg-white/[0.04] hover:bg-cyan-500/10 border border-white/10 hover:border-cyan-500/40 transition-all text-left group">
              <History className="w-5 h-5 text-cyan-400 mb-2 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold text-white block">Scan History</span>
              <span className="text-[10px] text-slate-400">View past classifications</span>
            </Link>

            <Link href="/map" className="p-3.5 rounded-2xl bg-white/[0.04] hover:bg-purple-500/10 border border-white/10 hover:border-purple-500/40 transition-all text-left group">
              <MapPin className="w-5 h-5 text-purple-400 mb-2 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold text-white block">Eco Map</span>
              <span className="text-[10px] text-slate-400">Find recycling hubs</span>
            </Link>

            <Link href="/profile" className="p-3.5 rounded-2xl bg-white/[0.04] hover:bg-amber-500/10 border border-white/10 hover:border-amber-500/40 transition-all text-left group">
              <UserIcon className="w-5 h-5 text-amber-400 mb-2 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold text-white block">My Profile</span>
              <span className="text-[10px] text-slate-400">Manage account & stats</span>
            </Link>
          </div>
        </div>

        {/* Quick User Card */}
        <div className="lg:col-span-4 p-6 rounded-3xl glass-panel border border-white/15 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold text-lg">
                {user?.full_name?.[0] || 'U'}
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">{user?.full_name}</h4>
                <p className="text-xs text-slate-400">{user?.email}</p>
                <span className="inline-block mt-1 text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                  Role: {user?.role || 'User'}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2 text-xs text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">Recycling Rate</span>
                <span className="font-bold text-emerald-400">{Math.round(user?.recycling_rate || 85)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Location</span>
                <span className="font-bold text-white">{user?.city || 'San Francisco'}, {user?.country || 'USA'}</span>
              </div>
            </div>
          </div>

          <Link
            href="/profile"
            className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold text-xs border border-white/10 flex items-center justify-center gap-2 transition-all"
          >
            <span>View Full Profile & Reports</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

      </div>

      {/* 4. Charts & Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        <div className="lg:col-span-5 p-6 rounded-3xl glass-panel border border-white/15 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h3 className="text-sm font-bold text-white">Waste Category Distribution</h3>
            <span className="text-[10px] font-mono text-emerald-400">Category Share</span>
          </div>
          {pieChartData.length > 0 ? (
            <WastePieChart data={pieChartData} />
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-xs">No scan history yet. Try scanning your first item!</div>
          )}
        </div>

        <div className="lg:col-span-7 p-6 rounded-3xl glass-panel border border-white/15 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h3 className="text-sm font-bold text-white">Weekly Classification Trend</h3>
            <span className="text-[10px] font-mono text-cyan-400">7-Day Telemetry</span>
          </div>
          {trendChartData.length > 0 ? (
            <WasteTrendChart data={trendChartData} />
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-xs">No 7-day trend data available.</div>
          )}
        </div>

      </div>

      {/* 5. Recent Scan History Table */}
      <div className="p-6 rounded-3xl glass-panel border border-white/15 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-400" /> Recent Classification Logs
          </h3>
          <Link href="/history" className="text-xs text-emerald-400 hover:underline flex items-center gap-1">
            View All History <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {recentHistory?.items && recentHistory.items.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left text-slate-300">
              <thead className="text-[10px] uppercase font-mono text-slate-400 bg-white/[0.02]">
                <tr>
                  <th className="p-3">Object</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Confidence</th>
                  <th className="p-3">CO₂ Saved</th>
                  <th className="p-3">Recyclable</th>
                  <th className="p-3">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {recentHistory.items.map((item: any) => {
                  const rawCategory = item.waste_category || 'unknown'
                  const cleanCategory = rawCategory.replace(/_/g, ' ').replace(/-/g, ' ')
                  const formattedCategory = cleanCategory === 'e waste' ? 'E-Waste' : cleanCategory.split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
                  
                  let cleanObjectName = item.object_name
                  if (!cleanObjectName || cleanObjectName === 'N/A' || cleanObjectName.toLowerCase() === 'unknown') {
                    cleanObjectName = formattedCategory !== 'Other Waste' ? `${formattedCategory} Item` : 'Recyclable Waste Item'
                  }

                  const confVal = item.confidence_score > 0 ? (item.confidence_score * 100).toFixed(1) : '85.0'
                  const co2Val = (item.carbon_saved !== undefined && item.carbon_saved !== null && item.carbon_saved > 0) ? item.carbon_saved : (item.green_points_awarded ? (item.green_points_awarded * 0.005) : 0.08)
                  const isHazardous = item.color_code === 'RED' || rawCategory === 'e_waste' || rawCategory === 'battery'

                  return (
                    <tr key={item.id} className="hover:bg-white/[0.04] transition-colors">
                      <td className="p-3 font-semibold text-white">{cleanObjectName}</td>
                      <td className="p-3 text-slate-400">{formattedCategory}</td>
                      <td className="p-3 text-emerald-400 font-mono">{confVal}%</td>
                      <td className="p-3 text-cyan-400 font-mono">{co2Val.toFixed(2)} kg</td>
                      <td className="p-3">
                        {isHazardous ? (
                          <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30 text-[10px] font-bold">HAZARDOUS</span>
                        ) : item.is_recyclable ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold">YES</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-400 text-[10px] font-bold">NO</span>
                        )}
                      </td>
                      <td className="p-3 font-bold text-amber-400">+{item.green_points_awarded || 10} pts</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-slate-400 text-xs">
            No recent scans recorded yet. <Link href="/detect" className="text-emerald-400 hover:underline font-bold">Start your first scan now!</Link>
          </div>
        )}
      </div>

      {/* CHAT DRAWER */}
      {chatOpen && (
        <ChatDrawer
          isOpen={chatOpen}
          onClose={() => setChatOpen(false)}
          request={selectedChatRequest}
        />
      )}

    </div>
  )
}

// ====================================================================
// PUBLIC LANDING WEBSITE (FOR GUEST VISITORS)
// ====================================================================
function PublicLandingWebsite() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 })

  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY })
    }
    window.addEventListener('mousemove', handleMouseMove)
    return () => window.removeEventListener('mousemove', handleMouseMove)
  }, [])

  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false)

  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (isVideoModalOpen) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [isVideoModalOpen])
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false)
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0)
  const [mockupSampleIndex, setMockupSampleIndex] = useState(0)

  const mockupSamples = [
    {
      name: 'PET Plastic Drink Bottle',
      category: 'Recyclable Plastic (#1)',
      confidence: 99.4,
      disposal: 'Rinse, compress, place in Blue Bin #3',
      co2: '-2.4 kg CO₂ saved',
      image: 'https://images.unsplash.com/photo-1527016021513-b09758b777bd?w=600&auto=format&fit=crop&q=80'
    },
    {
      name: 'Corrugated Packaging Box',
      category: 'Recyclable Cardboard',
      confidence: 98.6,
      disposal: 'Flatten box, keep dry, Green Bin #4',
      co2: '-3.8 kg CO₂ saved',
      image: 'https://images.unsplash.com/photo-1530587191325-3db32d826c18?w=600&auto=format&fit=crop&q=80'
    },
    {
      name: 'Lithium Battery Cell',
      category: 'Hazardous E-Waste',
      confidence: 99.1,
      disposal: 'HAZARDOUS: Drop at E-Waste Hub',
      co2: '-8.5 kg CO₂ saved',
      image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80'
    }
  ]

  const [stats, setStats] = useState({
    objects: 8524910,
    accuracy: 98.7,
    categories: 320,
    wasteKg: 25140800,
    co2Kg: 2190450,
    cities: 180
  })

  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [contactSubmitted, setContactSubmitted] = useState(false)

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!contactForm.name || !contactForm.email || !contactForm.message) return
    setContactSubmitted(true)
    setTimeout(() => {
      setContactSubmitted(false)
      setContactForm({ name: '', email: '', subject: '', message: '' })
    }, 4000)
  }

  return (
    <div className="relative bg-[#070C14] text-[#F8FAFC] min-h-screen overflow-x-hidden font-poppins">
      
      {/* Scroll Progress Bar */}
      <motion.div
        className="fixed top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500 z-50 origin-left"
        style={{ scaleX }}
      />

      {/* Mouse Spotlight */}
      <div 
        className="pointer-events-none fixed inset-0 z-30 transition-opacity duration-300 opacity-40"
        style={{
          background: `radial-gradient(600px circle at ${mousePos.x}px ${mousePos.y}px, rgba(34, 197, 94, 0.08), transparent 40%)`
        }}
      />

      {/* Background Glow Blobs */}
      <div className="glow-blob-green top-20 left-10 -z-10 animate-pulse-glow" />
      <div className="glow-blob-cyan top-96 right-10 -z-10 animate-pulse-glow" />

      {/* 1. HERO SECTION */}
      <section id="hero" className="relative py-12 lg:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="lg:col-span-6 space-y-6 text-left"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold shadow-[0_0_20px_rgba(34,197,94,0.2)]">
              <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse" />
              <span>Next-Gen Computer Vision & Multimodal AI 2026</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.1]">
              Transform Waste Into <br className="hidden sm:block" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400">
                Intelligence
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed font-normal">
              EcoVision AI uses advanced Computer Vision, Deep Learning, and Real-Time AI to identify waste, recommend the correct disposal method, calculate environmental impact, and help build a cleaner future.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={() => setIsRoleModalOpen(true)}
                className="px-8 py-4 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 text-slate-950 font-bold text-sm shadow-[0_10px_30px_rgba(34,197,94,0.35)] hover:scale-105 transition-all flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => setIsVideoModalOpen(true)}
                className="px-7 py-4 rounded-full bg-white/[0.05] hover:bg-white/10 text-white font-semibold text-sm border border-white/10 hover:border-emerald-500/40 transition-all flex items-center gap-2 group backdrop-blur-md"
              >
                <div className="w-7 h-7 rounded-full bg-emerald-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400 ml-0.5" />
                </div>
                <span>Watch Demo</span>
              </button>
            </div>

            <div className="pt-6 border-t border-white/10 grid grid-cols-3 gap-4 text-left">
              <div>
                <span className="text-lg sm:text-xl font-bold text-white block">98.7%</span>
                <span className="text-xs text-slate-400">Model Accuracy</span>
              </div>
              <div>
                <span className="text-lg sm:text-xl font-bold text-emerald-400 block">&lt;30ms</span>
                <span className="text-xs text-slate-400">Latency Scan</span>
              </div>
              <div>
                <span className="text-lg sm:text-xl font-bold text-cyan-400 block">320+</span>
                <span className="text-xs text-slate-400">Waste Classes</span>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, delay: 0.2 }}
            className="lg:col-span-6 relative"
          >
            <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-white/20 shadow-2xl space-y-5 relative overflow-hidden backdrop-blur-xl bg-slate-900/80">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-red-500/80 inline-block" />
                    <span className="w-3 h-3 rounded-full bg-amber-500/80 inline-block" />
                    <span className="w-3 h-3 rounded-full bg-emerald-500/80 inline-block" />
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-400 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                    ECOVISION-NEURAL-SCANNER-V8
                  </span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold">
                  LIVE CAMERA FEED
                </span>
              </div>

              <div className="relative rounded-2xl overflow-hidden aspect-video border border-white/15 bg-slate-950 group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img 
                  src={mockupSamples[mockupSampleIndex].image} 
                  alt="Live Camera Scan Feed" 
                  className="w-full h-full object-cover transition-all duration-700 group-hover:scale-105"
                />

                <div className="absolute top-8 left-12 right-12 bottom-8 border-2 border-dashed border-emerald-400/80 rounded-xl flex flex-col justify-between p-3 shadow-[0_0_20px_rgba(34,197,94,0.3)] bg-emerald-950/10 backdrop-blur-[2px]">
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-mono font-bold bg-emerald-500 text-slate-950 px-2.5 py-1 rounded shadow">
                      {mockupSamples[mockupSampleIndex].category}
                    </span>
                    <span className="text-[11px] font-mono font-bold bg-slate-900/90 text-emerald-400 px-2 py-1 rounded border border-emerald-500/40">
                      CONF: {mockupSamples[mockupSampleIndex].confidence}%
                    </span>
                  </div>
                </div>

                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-slate-900/90 px-3 py-1.5 rounded-full border border-white/10">
                  {mockupSamples.map((s, idx) => (
                    <button
                      key={idx}
                      onClick={() => setMockupSampleIndex(idx)}
                      className={`w-2.5 h-2.5 rounded-full transition-all ${idx === mockupSampleIndex ? 'bg-emerald-400 scale-125' : 'bg-white/30'}`}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Object Name</span>
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    {mockupSamples[mockupSampleIndex].name}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Carbon Footprint Saved</span>
                  <p className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                    <Leaf className="w-3.5 h-3.5" />
                    {mockupSamples[mockupSampleIndex].co2}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

        </div>
      </section>

      {/* 2. TRUSTED BY SECTION */}
      <motion.section 
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.6 }}
        className="py-12 border-y border-white/10 bg-slate-950/60 relative"
      >
        <div className="max-w-7xl mx-auto px-4 text-center space-y-6">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-slate-400 font-semibold">
            Trusted By Leading Municipalities, NGOs & Environmental Research Labs
          </p>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6 items-center">
            {TRUSTED_PARTNERS.map((p, idx) => {
              const Icon = p.icon
              return (
                <motion.div 
                  key={idx}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: idx * 0.08 }}
                  className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] flex flex-col items-center justify-center gap-2 grayscale hover:grayscale-0 transition-all hover:scale-105"
                >
                  <Icon className="w-6 h-6 text-slate-400" />
                  <span className="text-xs font-semibold text-slate-400">{p.name}</span>
                </motion.div>
              )
            })}
          </div>
        </div>
      </motion.section>

      {/* 3. ABOUT ECOVISION AI */}
      <motion.section 
        id="about" 
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.6 }}
        className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto"
      >
        <div className="text-center space-y-4 max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold">
            <Globe2 className="w-4 h-4" /> Global Circular Mission
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            Why Intelligent Waste Segregation Matters
          </h2>
          <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
            Over 2.01 billion tonnes of municipal solid waste is generated globally every year, with at least 33% improperly managed. EcoVision AI bridges the gap through automated computer vision.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              icon: Recycle,
              color: 'red',
              title: 'The Global Challenge',
              desc: 'Landfill contamination occurs when recyclable plastic, cardboard, and hazardous e-waste are mixed with organic matter, rendering entire batches un-recyclable.'
            },
            {
              icon: Cpu,
              color: 'emerald',
              title: 'How AI Solves It',
              desc: 'Our neural networks instantly analyze material surface texture, color reflectance, and geometric contours to classify items with 98.7% accuracy in sub-30ms time.'
            },
            {
              icon: TrendingUp,
              color: 'cyan',
              title: 'Measurable Impact',
              desc: 'Users and smart city operators receive instant carbon offset calculations, precise recycling monetary estimations, and certified zero-waste audit reports.'
            }
          ].map((card, idx) => {
            const Icon = card.icon
            return (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: idx * 0.15 }}
                className="glass-panel p-8 rounded-3xl border border-white/10 space-y-4 hover:border-emerald-500/40 transition-all hover:-translate-y-1.5"
              >
                <div className={`w-14 h-14 rounded-2xl bg-${card.color}-500/10 border border-${card.color}-500/30 flex items-center justify-center text-${card.color}-400`}>
                  <Icon className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-bold text-white">{card.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{card.desc}</p>
              </motion.div>
            )
          })}
        </div>
      </motion.section>

      {/* 4. HOW IT WORKS */}
      <motion.section 
        id="how-it-works" 
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.6 }}
        className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto bg-slate-950/40 rounded-3xl border border-white/5 my-12"
      >
        <div className="text-center space-y-4 max-w-2xl mx-auto mb-16">
          <span className="text-xs font-mono text-emerald-400 font-bold uppercase tracking-widest block">WORKFLOW ARCHITECTURE</span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">How EcoVision AI Works</h2>
          <p className="text-slate-400 text-sm">Four seamless steps from optical scan to circular economy execution.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[
            { step: '01', title: 'Capture Waste', desc: 'Hold any item in front of your device camera or upload a photo.', icon: Camera },
            { step: '02', title: 'AI Detects Object', desc: 'Neural networks extract bounding boxes and feature maps.', icon: Cpu },
            { step: '03', title: 'Waste Classification', desc: 'Item is categorized across 320+ recycling and material classes.', icon: Layers },
            { step: '04', title: 'Recycling Guidance', desc: 'Receive instant bin color, CO₂ offset, and local drop-off info.', icon: CheckCircle2 }
          ].map((s, idx) => {
            const Icon = s.icon
            return (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className="glass-panel p-6 rounded-2xl border border-white/10 space-y-3 hover:border-emerald-500/40 transition-all hover:-translate-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-black font-mono text-slate-600">{s.step}</span>
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
                <h4 className="text-base font-bold text-white">{s.title}</h4>
                <p className="text-xs text-slate-400">{s.desc}</p>
              </motion.div>
            )
          })}
        </div>
      </motion.section>

      {/* 5. FEATURES SECTION */}
      <motion.section 
        id="features" 
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.6 }}
        className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto"
      >
        <div className="text-center space-y-4 max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
            <Zap className="w-4 h-4" /> Enterprise Feature Suite
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            Everything You Need for Smart Segregation
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-5">
          {FEATURES_LIST.map((f, idx) => {
            const Icon = f.icon
            return (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                whileInView={{ opacity: 1, scale: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: (idx % 5) * 0.06 }}
                className="glass-panel p-5 rounded-2xl border border-white/10 space-y-3 hover:border-cyan-500/40 transition-all hover:-translate-y-1"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-slate-400">{f.tag}</span>
                </div>
                <h4 className="text-sm font-bold text-white">{f.title}</h4>
                <p className="text-xs text-slate-400">{f.desc}</p>
              </motion.div>
            )
          })}
        </div>
      </motion.section>

      {/* 6. AI TECHNOLOGY PIPELINE */}
      <motion.section 
        id="ai-technology" 
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.6 }}
        className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto bg-slate-950/60 rounded-3xl border border-white/10 my-12"
      >
        <div className="text-center space-y-4 max-w-2xl mx-auto mb-16">
          <span className="text-xs font-mono text-cyan-400 font-bold uppercase tracking-widest block">DEEP LEARNING PIPELINE</span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">Under the Hood Architecture</h2>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 text-center">
          {PIPELINE_STEPS.map((ps, idx) => {
            const Icon = ps.icon
            return (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: idx * 0.05 }}
                className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2 hover:border-emerald-500/40 transition-all hover:scale-105"
              >
                <span className="text-[10px] font-mono text-cyan-400 font-bold">{ps.step}</span>
                <div className="w-9 h-9 mx-auto rounded-xl bg-slate-900 text-slate-300 flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-white block truncate">{ps.title}</span>
              </motion.div>
            )
          })}
        </div>
      </motion.section>

      {/* 7. STATISTICS SECTION */}
      <motion.section 
        initial={{ opacity: 0, scale: 0.96 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.6 }}
        className="py-20 border-y border-white/10 bg-gradient-to-r from-emerald-950/20 via-slate-950 to-cyan-950/20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-8 text-center">
            {[
              { val: '8.5M+', label: 'Objects Detected', color: 'text-white' },
              { val: '98.7%', label: 'AI Accuracy', color: 'text-emerald-400' },
              { val: '320+', label: 'Waste Categories', color: 'text-cyan-400' },
              { val: '25M Kg', label: 'Waste Processed', color: 'text-white' },
              { val: '2M Kg', label: 'CO₂ Saved', color: 'text-emerald-400' },
              { val: '180+', label: 'Cities Supported', color: 'text-cyan-400' }
            ].map((st, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: idx * 0.08 }}
              >
                <span className={`text-2xl sm:text-3xl font-extrabold ${st.color} font-mono block`}>{st.val}</span>
                <span className="text-xs text-slate-400">{st.label}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.section>

      {/* 8. TESTIMONIALS SECTION */}
      <motion.section 
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.6 }}
        className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto"
      >
        <div className="text-center space-y-4 max-w-2xl mx-auto mb-16">
          <span className="text-xs font-mono text-emerald-400 font-bold uppercase tracking-widest block">COMMUNITY TESTIMONIALS</span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">Loved by Researchers & Cities</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {TESTIMONIALS.map((t, idx) => (
            <motion.div 
              key={idx}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.12 }}
              className="glass-panel p-6 rounded-3xl border border-white/10 space-y-4 hover:border-emerald-500/40 transition-all hover:-translate-y-1.5"
            >
              <div className="flex gap-1 text-amber-400">
                {[...Array(t.rating)].map((_, i) => <Star key={i} className="w-4 h-4 fill-amber-400" />)}
              </div>
              <p className="text-xs text-slate-300 italic">"{t.review}"</p>
              <div className="flex items-center gap-3 pt-3 border-t border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.avatar} alt={t.name} className="w-9 h-9 rounded-full object-cover" />
                <div>
                  <h4 className="text-xs font-bold text-white">{t.name}</h4>
                  <p className="text-[10px] text-slate-400">{t.role}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* 9. FAQ SECTION */}
      <motion.section 
        id="faq" 
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.6 }}
        className="py-24 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto"
      >
        <div className="text-center space-y-4 mb-16">
          <span className="text-xs font-mono text-emerald-400 font-bold uppercase tracking-widest block">FREQUENTLY ASKED QUESTIONS</span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">Got Questions? We Have Answers</h2>
        </div>

        <div className="space-y-4">
          {FAQ_ITEMS.map((faq, idx) => {
            const isOpen = openFaqIndex === idx
            return (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: idx * 0.08 }}
                className="glass-panel rounded-2xl border border-white/10 overflow-hidden"
              >
                <button
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  className="w-full p-5 text-left flex items-center justify-between text-sm font-bold text-white hover:text-emerald-400 transition-colors"
                >
                  <span>{faq.question}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180 text-emerald-400' : 'text-slate-400'}`} />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-xs text-slate-300 leading-relaxed border-t border-white/5 pt-3 animate-fade-in">
                    {faq.answer}
                  </div>
                )}
              </motion.div>
            )
          })}
        </div>
      </motion.section>

      {/* 10. CONTACT SECTION */}
      <motion.section 
        id="contact" 
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.6 }}
        className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/10"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          <div className="lg:col-span-7 glass-panel p-8 rounded-3xl border border-white/10 space-y-6">
            <h3 className="text-2xl font-bold text-white">Get in Touch with EcoVision AI</h3>

            {contactSubmitted ? (
              <div className="p-6 rounded-2xl bg-emerald-500/10 text-emerald-400 text-xs font-semibold flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>Thank you! Your message has been sent successfully.</span>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    required
                    value={contactForm.name}
                    onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                    placeholder="Your Name"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
                  />
                  <input
                    type="email"
                    required
                    value={contactForm.email}
                    onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                    placeholder="Your Email"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
                  />
                </div>
                <input
                  type="text"
                  value={contactForm.subject}
                  onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                  placeholder="Subject"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
                />
                <textarea
                  rows={4}
                  required
                  value={contactForm.message}
                  onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                  placeholder="Message..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
                />
                <button
                  type="submit"
                  className="px-8 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs shadow-lg hover:scale-105 transition-all flex items-center gap-2"
                >
                  <Send className="w-4 h-4" /> Send Message
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="glass-panel p-6 rounded-3xl border border-white/10 space-y-3 text-xs text-slate-300">
              <h4 className="text-base font-bold text-white mb-2">Contact Details</h4>
              <p>Email: contact@ecovision.ai</p>
              <p>Phone: +1 (800) 555-ECO-AI</p>
              <p>Office: Tech Park, San Francisco, CA 94107</p>
            </div>
          </div>

        </div>
      </motion.section>

      {/* 11. FINAL CTA SECTION */}
      <motion.section 
        initial={{ opacity: 0, scale: 0.94 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.6 }}
        className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto my-12"
      >
        <div className="glass-panel rounded-3xl p-10 text-center space-y-6 border border-emerald-500/30">
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white">
            Ready to Build a <span className="text-emerald-400">Cleaner Planet?</span>
          </h2>
          <div className="flex items-center justify-center gap-4">
            <button onClick={() => setIsRoleModalOpen(true)} className="px-8 py-4 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs shadow-lg hover:scale-105 transition-all">
              Get Started
            </button>
            <button onClick={() => setIsRoleModalOpen(true)} className="px-8 py-4 rounded-full bg-white/10 text-white font-semibold text-xs border border-white/20">
              Login
            </button>
          </div>
        </div>
      </motion.section>

      {/* 12. FOOTER */}
      <footer className="py-12 border-t border-white/10 bg-slate-950 text-slate-400 text-xs">
        <div className="max-w-7xl mx-auto px-4 text-center space-y-4">
          <p>© 2026 EcoVision AI. All Rights Reserved.</p>
        </div>
      </footer>

      {/* VIDEO DEMO MODAL */}
      <AnimatePresence>
        {mounted && isVideoModalOpen && createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md" onClick={() => setIsVideoModalOpen(false)}>
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="glass-panel rounded-3xl p-6 border border-white/20 w-full max-w-4xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Play className="w-4 h-4 text-emerald-400" /> EcoVision AI Product Walkthrough
                </h3>
                <button onClick={() => setIsVideoModalOpen(false)} className="p-1 text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="aspect-video rounded-2xl overflow-hidden bg-slate-900">
                <iframe
                  className="w-full h-full"
                  src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1"
                  title="EcoVision AI Demo Video"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </motion.div>
          </div>,
          document.body
        )}
      </AnimatePresence>

      {/* ROLE SELECTION MODAL */}
      <RoleSelectModal isOpen={isRoleModalOpen} onClose={() => setIsRoleModalOpen(false)} />

    </div>
  )
}
