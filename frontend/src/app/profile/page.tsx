'use client'

import React, { useState } from 'react'
import { useTheme } from 'next-themes'
import { 
  User as UserIcon, 
  Award, 
  Settings, 
  Sun, 
  Moon, 
  ShieldCheck, 
  CheckCircle2, 
  Key, 
  Download, 
  Camera,
  Trash2,
  Lock,
  FileText,
  FileSpreadsheet
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '@/store/authStore'
import api, { downloadCsvReport } from '@/lib/api'

import ProtectedRoute from '@/components/layout/ProtectedRoute'

export default function ProfilePage() {
  return (
    <ProtectedRoute>
      <ProfilePageContent />
    </ProtectedRoute>
  )
}

function ProfilePageContent() {
  const { theme, setTheme } = useTheme()
  const { user, setUser, logout } = useAuthStore()
  const [activeTab, setActiveTab] = useState<'badges' | 'profile' | 'settings'>('badges')

  // Profile Edit State
  const [fullName, setFullName] = useState(user?.full_name || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [city, setCity] = useState(user?.city || '')
  const [country, setCountry] = useState(user?.country || 'India')
  const [bio, setBio] = useState(user?.bio || '')
  const [isSaving, setIsSaving] = useState(false)

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [isChangingPass, setIsChangingPass] = useState(false)

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <p className="text-slate-400">Please sign in to view your profile.</p>
      </div>
    )
  }

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const formData = new FormData()
    formData.append('file', file)

    try {
      const res = await api.post('/user/avatar', formData)
      setUser(res.data)
      toast.success('Profile photo updated!')
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to upload photo')
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    try {
      const res = await api.put('/auth/me', {
        full_name: fullName,
        phone,
        city,
        country,
        bio,
      })
      setUser(res.data)
      toast.success('Profile updated successfully!')
    } catch (err: any) {
      const detail = err.response?.data?.detail
      const errorMsg = typeof detail === 'string' ? detail : (Array.isArray(detail) ? detail.map((d: any) => d.msg || String(d)).join(', ') : 'Failed to update profile')
      toast.error(errorMsg)
    } finally {
      setIsSaving(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPassword || !newPassword) {
      toast.error('Please enter both current and new password')
      return
    }
    setIsChangingPass(true)
    try {
      await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      })
      toast.success('Password changed successfully!')
      setCurrentPassword('')
      setNewPassword('')
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to change password')
    } finally {
      setIsChangingPass(false)
    }
  }

  const handleDownloadCsv = async () => {
    try {
      await downloadCsvReport('/user/report/csv', 'ecovision_report.csv')
      toast.success('CSV Report downloaded!')
    } catch {
      toast.error('Failed to download CSV report')
    }
  }

  const handleDownloadSummary = async () => {
    try {
      const res = await api.get('/user/report/pdf', { responseType: 'blob' })
      const blob = new Blob([res.data], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `ecovision_personal_sustainability_report.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Personal Sustainability PDF Report downloaded!')
    } catch {
      toast.error('Failed to download PDF report')
    }
  }

  const handleDeleteAccount = async () => {
    if (confirm('Are you sure you want to permanently delete your account? This action cannot be undone.')) {
      try {
        await api.delete('/user/account')
        toast.success('Account deleted.')
        logout()
        window.location.href = '/'
      } catch (err: any) {
        toast.error('Failed to delete account')
      }
    }
  }

  const userBadges = user.badges || [
    { slug: 'first_scan', name: 'Eco Pioneer', description: 'Scanned your first waste item', icon: '🌱' },
    { slug: 'co2_hero', name: 'Carbon Hero', description: 'Saved over 10kg CO2 emissions', icon: '⚡' },
    { slug: 'points_master', name: 'Points Master', description: 'Earned over 100 Green Points', icon: '🏆' }
  ]

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in font-poppins">
      
      {/* Profile Banner Header */}
      <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-white/10 relative overflow-hidden shadow-2xl">
        <div className="flex flex-col sm:flex-row items-center gap-6 relative z-10">
          
          {/* Avatar Upload */}
          <div className="relative group">
            <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-emerald-500 to-cyan-500 p-0.5 shadow-xl shadow-emerald-500/20">
              <div className="w-full h-full rounded-2xl bg-slate-950 flex items-center justify-center overflow-hidden">
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt={user.full_name} className="w-full h-full object-cover" />
                ) : (
                  <UserIcon className="w-12 h-12 text-emerald-400" />
                )}
              </div>
            </div>
            <label className="absolute bottom-0 right-0 p-1.5 rounded-xl bg-emerald-500 text-slate-950 cursor-pointer hover:scale-110 transition-all shadow-lg">
              <Camera className="w-4 h-4" />
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
            </label>
          </div>

          <div className="flex-1 text-center sm:text-left space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold text-white flex items-center justify-center sm:justify-start gap-2">
                  {user.full_name}
                  {user.is_verified && <CheckCircle2 className="w-5 h-5 text-emerald-400 fill-emerald-400/20" />}
                </h1>
                <p className="text-xs text-slate-400 font-mono">@{user.username} • {user.email}</p>
              </div>

              <div className="flex items-center gap-2 justify-center">
                <button onClick={handleDownloadSummary} className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 hover:opacity-95 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-emerald-500/20">
                  <FileText className="w-3.5 h-3.5" /> Download PDF Report
                </button>
                <button onClick={handleDownloadCsv} className="btn-glass text-xs !py-1.5 !px-3 flex items-center gap-1">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" /> Export CSV
                </button>
              </div>
            </div>

            {/* Level XP Progress Bar */}
            <div className="space-y-1.5 pt-2">
              <div className="flex justify-between text-[11px] font-semibold">
                <span className="text-slate-300">Eco Score: {user.eco_score || 0} / 100</span>
                <span className="text-emerald-400 font-mono">{user.green_points || 0} Green Points</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-emerald-500 to-cyan-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${Math.min(100, user.eco_score || 0)}%` }}
                />
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-white/10 gap-2">
        <button
          onClick={() => setActiveTab('badges')}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-poppins font-semibold border-b-2 transition-all ${
            activeTab === 'badges'
              ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Award className="w-4 h-4" /> Eco Badges & Achievements ({userBadges.length})
        </button>

        <button
          onClick={() => setActiveTab('profile')}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-poppins font-semibold border-b-2 transition-all ${
            activeTab === 'profile'
              ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <UserIcon className="w-4 h-4" /> Edit Profile
        </button>

        <button
          onClick={() => setActiveTab('settings')}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-poppins font-semibold border-b-2 transition-all ${
            activeTab === 'settings'
              ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Settings className="w-4 h-4" /> Security & Settings
        </button>
      </div>

      {/* TAB 1: BADGES */}
      {activeTab === 'badges' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
          {userBadges.map((badge: any, index: number) => (
            <div
              key={index}
              className="p-6 rounded-3xl glass-card relative overflow-hidden group hover:-translate-y-1.5 transition-all border border-white/15 shadow-xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-3xl shadow-inner group-hover:scale-110 transition-transform">
                  {badge.icon || '🏆'}
                </div>
                <span className="px-3 py-1 rounded-full text-[10px] font-poppins font-bold text-white bg-gradient-to-r from-emerald-500 to-cyan-500">
                  Unlocked
                </span>
              </div>
              <h3 className="text-lg font-poppins font-bold text-white">{badge.name}</h3>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">{badge.description}</p>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: EDIT PROFILE */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="max-w-2xl p-6 rounded-3xl glass-panel border border-white/15 space-y-6 shadow-2xl animate-fade-in">
          <h3 className="text-lg font-poppins font-bold text-white pb-3 border-b border-white/10">
            Personal Information
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-slate-900/80 border border-white/15 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Phone Number</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full bg-slate-900/80 border border-white/15 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full bg-slate-900/80 border border-white/15 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full bg-slate-900/80 border border-white/15 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Bio</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              placeholder="Tell us about your recycling journey..."
              className="w-full bg-slate-900/80 border border-white/15 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="btn-primary text-xs w-full py-3"
          >
            {isSaving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>
      )}

      {/* TAB 3: SETTINGS & SECURITY */}
      {activeTab === 'settings' && (
        <div className="max-w-2xl space-y-6 animate-fade-in">
          
          <form onSubmit={handleChangePassword} className="p-6 rounded-3xl glass-panel border border-white/15 space-y-6 shadow-2xl">
            <h3 className="text-lg font-poppins font-bold text-white pb-3 border-b border-white/10 flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-400" /> Change Password
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full bg-slate-900/80 border border-white/15 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full bg-slate-900/80 border border-white/15 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={isChangingPass}
              className="btn-glass text-xs w-full py-3"
            >
              {isChangingPass ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>

          {/* Delete Account */}
          <div className="p-6 rounded-3xl glass-panel border border-red-500/20 bg-red-950/10 space-y-4">
            <h3 className="text-sm font-poppins font-bold text-red-400 flex items-center gap-2">
              <Trash2 className="w-4 h-4" /> Danger Zone
            </h3>
            <p className="text-xs text-slate-400">
              Permanently delete your EcoVision AI account and all associated scan history.
            </p>
            <button
              onClick={handleDeleteAccount}
              className="px-4 py-2.5 rounded-xl bg-red-600/20 border border-red-500/30 text-red-400 text-xs font-bold hover:bg-red-600/30 transition-colors"
            >
              Delete Account
            </button>
          </div>

        </div>
      )}

    </div>
  )
}
