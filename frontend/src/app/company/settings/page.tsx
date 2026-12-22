'use client'

import React, { useState } from 'react'
import { Settings, Bell, Lock, Palette, Globe, Shield, ToggleLeft, ToggleRight, Save } from 'lucide-react'
import toast from 'react-hot-toast'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import { useAuthStore } from '@/store/authStore'
import { useRouter } from 'next/navigation'

export default function CompanySettingsPage() {
  return (
    <ProtectedRoute allowedRoles={['company', 'admin']}>
      <SettingsContent />
    </ProtectedRoute>
  )
}

function Toggle({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className={`w-11 h-6 rounded-full transition-all relative shrink-0 ${enabled ? 'bg-cyan-500' : 'bg-white/10'}`}
    >
      <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all ${enabled ? 'left-6' : 'left-1'}`} />
    </button>
  )
}

function SettingsContent() {
  const { logout } = useAuthStore()
  const router = useRouter()

  const [notifications, setNotifications] = useState({
    newRequest: true,
    pickupReminders: true,
    adminMessages: true,
    weeklyReport: false,
    marketplaceOrders: true,
    documentAlerts: true,
  })

  const [privacy, setPrivacy] = useState({
    showOnMarketplace: true,
    allowCitizenReviews: true,
    shareAnalytics: false,
  })

  const [password, setPassword] = useState({ current: '', newPass: '', confirm: '' })

  const toggleNotif = (key: string) =>
    setNotifications(prev => ({ ...prev, [key]: !(prev as any)[key] }))

  const togglePrivacy = (key: string) =>
    setPrivacy(prev => ({ ...prev, [key]: !(prev as any)[key] }))
  const handleSaveNotifications = () => toast.success('Notification preferences saved!')
  const handleSavePrivacy = () => toast.success('Privacy settings saved!')
  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault()
    if (!password.current || !password.newPass) return toast.error('Please fill in all fields.')
    if (password.newPass !== password.confirm) return toast.error('New passwords do not match.')
    toast.success('Password updated successfully!')
    setPassword({ current: '', newPass: '', confirm: '' })
  }

  const handleLogout = () => { logout(); router.push('/login') }

  const NOTIFICATION_SETTINGS = [
    { key: 'newRequest', label: 'New Waste Requests', desc: 'Notify when a citizen submits a new pickup request' },
    { key: 'pickupReminders', label: 'Pickup Reminders', desc: 'Get alerts before scheduled pickups' },
    { key: 'adminMessages', label: 'Admin Messages', desc: 'Receive notifications for EcoVision Admin communications' },
    { key: 'marketplaceOrders', label: 'Marketplace Orders', desc: 'Notify when a new order is placed on your listing' },
    { key: 'documentAlerts', label: 'Document Expiry Alerts', desc: 'Get reminders before certificates expire' },
    { key: 'weeklyReport', label: 'Weekly Summary Report', desc: 'Receive a weekly PDF analytics report via email' },
  ]

  const PRIVACY_SETTINGS = [
    { key: 'showOnMarketplace', label: 'Visible on Public Marketplace', desc: 'Allows citizens to discover and contact your company' },
    { key: 'allowCitizenReviews', label: 'Allow Customer Reviews', desc: 'Citizens can leave ratings and reviews on your profile' },
    { key: 'shareAnalytics', label: 'Share Analytics with EcoVision', desc: 'Help improve the platform by sharing anonymized data' },
  ]

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in font-poppins">

      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 border border-white/10 shadow-2xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-500/10 border border-white/10 text-slate-400 text-xs font-semibold mb-2">
          <Settings className="w-3.5 h-3.5" /> Preferences
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Settings</h1>
        <p className="text-xs text-slate-400 mt-1">Manage your company notifications, privacy preferences, and account security.</p>
      </div>

      {/* Notification Settings */}
      <div className="glass-panel border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2"><Bell className="w-4 h-4 text-amber-400" /> Notification Preferences</h2>
        <div className="space-y-4">
          {NOTIFICATION_SETTINGS.map(item => (
            <div key={item.key} className="flex items-center justify-between gap-4">
              <div className="flex-1">
                <p className="text-xs font-semibold text-white">{item.label}</p>
                <p className="text-[11px] text-slate-400">{item.desc}</p>
              </div>
              <Toggle
                enabled={(notifications as any)[item.key]}
                onToggle={() => toggleNotif(item.key)}
              />
            </div>
          ))}
        </div>
        <button onClick={handleSaveNotifications} className="mt-2 px-5 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/30 text-xs font-bold flex items-center gap-2 transition-all">
          <Save className="w-3.5 h-3.5" /> Save Preferences
        </button>
      </div>

      {/* Privacy Settings */}
      <div className="glass-panel border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2"><Globe className="w-4 h-4 text-blue-400" /> Privacy & Visibility</h2>
        <div className="space-y-4">
          {PRIVACY_SETTINGS.map(item => (
            <div key={item.key} className="flex items-center justify-between gap-4">
              <div className="flex-1">
                <p className="text-xs font-semibold text-white">{item.label}</p>
                <p className="text-[11px] text-slate-400">{item.desc}</p>
              </div>
              <Toggle
                enabled={(privacy as any)[item.key]}
                onToggle={() => togglePrivacy(item.key)}
              />
            </div>
          ))}
        </div>
        <button onClick={handleSavePrivacy} className="mt-2 px-5 py-2.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 border border-blue-500/30 text-xs font-bold flex items-center gap-2 transition-all">
          <Save className="w-3.5 h-3.5" /> Save Settings
        </button>
      </div>

      {/* Change Password */}
      <div className="glass-panel border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2"><Lock className="w-4 h-4 text-purple-400" /> Change Password</h2>
        <form onSubmit={handleChangePassword} className="space-y-4">
          {[
            { label: 'Current Password', key: 'current', placeholder: '••••••••' },
            { label: 'New Password', key: 'newPass', placeholder: '••••••••' },
            { label: 'Confirm New Password', key: 'confirm', placeholder: '••••••••' },
          ].map(field => (
            <div key={field.key} className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-400 uppercase">{field.label}</label>
              <input
                type="password"
                placeholder={field.placeholder}
                value={(password as any)[field.key]}
                onChange={e => setPassword(prev => ({ ...prev, [field.key]: e.target.value }))}
                className="w-full bg-white/[0.04] border border-white/10 focus:border-purple-500 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-all"
              />
            </div>
          ))}
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-400 border border-purple-500/30 text-xs font-bold flex items-center gap-2 transition-all">
            <Lock className="w-3.5 h-3.5" /> Update Password
          </button>
        </form>
      </div>

      {/* Danger Zone */}
      <div className="glass-panel border border-red-500/20 rounded-3xl p-6 shadow-xl space-y-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2"><Shield className="w-4 h-4 text-red-400" /> Account Actions</h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={handleLogout}
            className="flex-1 py-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs font-bold flex items-center justify-center gap-2 transition-all"
          >
            Sign Out of Portal
          </button>
          <button
            onClick={() => toast.error('Please contact EcoVision Admin to deactivate your company account.')}
            className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 border border-white/10 text-xs font-bold flex items-center justify-center gap-2 transition-all"
          >
            Deactivate Company Account
          </button>
        </div>
      </div>
    </div>
  )
}
