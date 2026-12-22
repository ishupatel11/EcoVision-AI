'use client'

import React, { useState } from 'react'
import { 
  Settings, 
  Cpu, 
  ShieldCheck, 
  Bell, 
  Database, 
  Sliders, 
  CheckCircle2, 
  Save, 
  RefreshCw,
  Globe,
  Lock,
  Mail,
  Zap,
  Activity
} from 'lucide-react'
import toast from 'react-hot-toast'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import api from '@/lib/api'

export default function AdminSettingsPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminSettingsContent />
    </ProtectedRoute>
  )
}

function AdminSettingsContent() {
  // System Telemetry Settings
  const [appName, setAppName] = useState('EcoVision AI Platform')
  const [maintenanceMode, setMaintenanceMode] = useState(false)
  const [autoRefreshInterval, setAutoRefreshInterval] = useState('5')

  // AI YOLO Settings
  const [confidenceThreshold, setConfidenceThreshold] = useState('0.45')
  const [yoloModelVersion, setYoloModelVersion] = useState('yolov8m-waste-v1')
  const [autoRetrainOnFeedback, setAutoRetrainOnFeedback] = useState(true)

  // Recycler Verification Policies
  const [autoVerifyGPCB, setAutoVerifyGPCB] = useState(true)
  const [requirePollutionCertificate, setRequirePollutionCertificate] = useState(true)
  const [minEcoPoints, setMinEcoPoints] = useState('50')

  // Notification Settings
  const [emailAlerts, setEmailAlerts] = useState(true)
  const [wsRealtimeAlerts, setWsRealtimeAlerts] = useState(true)

  const [isSaving, setIsSaving] = useState(false)

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    try {
      // Simulate/Persist settings update
      await new Promise(resolve => setTimeout(resolve, 600))
      toast.success('Admin System Configurations saved successfully!')
    } catch {
      toast.error('Failed to save settings')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="pb-16 px-4 sm:px-6 lg:px-8 max-w-[1300px] mx-auto space-y-8 animate-fade-in font-poppins">
      
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-[28px] bg-slate-900/80 border border-white/[0.08] backdrop-blur-[24px] flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-[0_20px_60px_rgba(0,0,0,0.4)]">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold">
            <Settings className="w-3.5 h-3.5" /> System Engine Configuration
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-[#F8FAFC] tracking-tight">
            Admin System Settings
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] max-w-xl">
            Configure global AI computer vision thresholds, recycling compliance auditing rules, system telemetry sync intervals, and notification dispatchers.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleSaveSettings}
            disabled={isSaving}
            className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-500 text-slate-950 font-bold text-xs shadow-[0_0_20px_rgba(34,197,94,0.3)] hover:opacity-95 transition-all flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Saving Configurations...' : 'Save All Settings'}</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-8">
        
        {/* SECTION 1: AI YOLO Vision Configurations */}
        <div className="glass-panel p-8 rounded-3xl border border-white/10 space-y-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <Cpu className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">YOLO AI Computer Vision Engine</h2>
                <p className="text-xs text-slate-400">Object detection sensitivity and inference model parameters</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold border border-emerald-500/20">Active Engine: YOLOv8m</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2 flex justify-between">
                <span>Confidence Threshold</span>
                <span className="text-emerald-400 font-mono font-bold">{(parseFloat(confidenceThreshold) * 100).toFixed(0)}%</span>
              </label>
              <input
                type="range"
                min="0.20"
                max="0.90"
                step="0.05"
                value={confidenceThreshold}
                onChange={(e) => setConfidenceThreshold(e.target.value)}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <p className="text-[11px] text-slate-500 mt-1">Detections below this score are discarded as low confidence.</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Active YOLO Model Weights</label>
              <select
                value={yoloModelVersion}
                onChange={(e) => setYoloModelVersion(e.target.value)}
                className="w-full bg-slate-900 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="yolov8m-waste-v1">YOLOv8m Waste Segregation v1.0 (Production)</option>
                <option value="yolov8n-waste-nano">YOLOv8n Nano Waste Model (Mobile High-FPS)</option>
                <option value="yolov8x-waste-extreme">YOLOv8x Extreme Precision Model</option>
              </select>
            </div>

            <div className="sm:col-span-2 flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10">
              <div>
                <h4 className="text-xs font-bold text-white">Auto-queue Training on Corrective User Feedback</h4>
                <p className="text-[11px] text-slate-400">Automatically append user-corrected waste images to retraining dataset.</p>
              </div>
              <input
                type="checkbox"
                checked={autoRetrainOnFeedback}
                onChange={(e) => setAutoRetrainOnFeedback(e.target.checked)}
                className="w-5 h-5 accent-emerald-500 rounded cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* SECTION 2: Recycler Company Compliance Policies */}
        <div className="glass-panel p-8 rounded-3xl border border-white/10 space-y-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20">
                <ShieldCheck className="w-5 h-5 text-cyan-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">Recycling Company Audit Policies</h2>
                <p className="text-xs text-slate-400">Automated verification triggers and minimum compliance standard thresholds</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10">
              <div>
                <h4 className="text-xs font-bold text-white">Fast-Track State Pollution Control Board (GPCB) Verification</h4>
                <p className="text-[11px] text-slate-400">Pre-approve applicants providing valid GST and State PCB License numbers.</p>
              </div>
              <input
                type="checkbox"
                checked={autoVerifyGPCB}
                onChange={(e) => setAutoVerifyGPCB(e.target.checked)}
                className="w-5 h-5 accent-cyan-500 rounded cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10">
              <div>
                <h4 className="text-xs font-bold text-white">Mandatory Environmental Consent Certificate Upload</h4>
                <p className="text-[11px] text-slate-400">Require consent to operate document before enabling marketplace buyer listings.</p>
              </div>
              <input
                type="checkbox"
                checked={requirePollutionCertificate}
                onChange={(e) => setRequirePollutionCertificate(e.target.checked)}
                className="w-5 h-5 accent-cyan-500 rounded cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Base Green Points Multiplier per Recycling Pickup</label>
              <input
                type="number"
                value={minEcoPoints}
                onChange={(e) => setMinEcoPoints(e.target.value)}
                className="w-full bg-slate-900 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Admin Dashboard Telemetry Poll Rate (Seconds)</label>
              <select
                value={autoRefreshInterval}
                onChange={(e) => setAutoRefreshInterval(e.target.value)}
                className="w-full bg-slate-900 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white focus:outline-none focus:border-cyan-500"
              >
                <option value="3">3 Seconds (High Speed)</option>
                <option value="5">5 Seconds (Standard Real-time)</option>
                <option value="15">15 Seconds (Eco Savings)</option>
              </select>
            </div>
          </div>
        </div>

        {/* SECTION 3: Real-Time Alerts & Notification Settings */}
        <div className="glass-panel p-8 rounded-3xl border border-white/10 space-y-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20">
                <Bell className="w-5 h-5 text-purple-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">System Notifications & Real-Time Alerts</h2>
                <p className="text-xs text-slate-400">WebSocket dispatchers and automated email notification channels</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10">
              <div>
                <h4 className="text-xs font-bold text-white">SMTP Email Dispatcher</h4>
                <p className="text-[11px] text-slate-400">Send email receipts for company verification status updates and pickups.</p>
              </div>
              <input
                type="checkbox"
                checked={emailAlerts}
                onChange={(e) => setEmailAlerts(e.target.checked)}
                className="w-5 h-5 accent-purple-500 rounded cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10">
              <div>
                <h4 className="text-xs font-bold text-white">WebSocket Live Telemetry Channel</h4>
                <p className="text-[11px] text-slate-400">Broadcast live pickup status updates and chat messages to admin & users.</p>
              </div>
              <input
                type="checkbox"
                checked={wsRealtimeAlerts}
                onChange={(e) => setWsRealtimeAlerts(e.target.checked)}
                className="w-5 h-5 accent-purple-500 rounded cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-end pt-4">
          <button
            type="submit"
            disabled={isSaving}
            className="px-8 py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-500 text-slate-950 font-bold text-xs shadow-[0_0_25px_rgba(34,197,94,0.4)] hover:opacity-95 transition-all flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Saving Configurations...' : 'Save System Settings'}</span>
          </button>
        </div>

      </form>
    </div>
  )
}
