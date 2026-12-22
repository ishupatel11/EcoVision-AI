'use client'

import React, { useState } from 'react'
import { 
  ShieldCheck, 
  User as UserIcon, 
  Key, 
  CheckCircle2, 
  Camera, 
  Building2, 
  Lock, 
  Sparkles,
  Database,
  Cpu,
  Mail,
  Phone,
  MapPin,
  Globe
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '@/store/authStore'
import api from '@/lib/api'
import ProtectedRoute from '@/components/layout/ProtectedRoute'

export default function AdminProfilePage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminProfileContent />
    </ProtectedRoute>
  )
}

function AdminProfileContent() {
  const { user, setUser } = useAuthStore()
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'privileges'>('profile')

  // Form States
  const [fullName, setFullName] = useState(user?.full_name || 'System Super Admin')
  const [phone, setPhone] = useState(user?.phone || '+91 98000 00000')
  const [city, setCity] = useState(user?.city || 'Ahmedabad')
  const [country, setCountry] = useState(user?.country || 'India')
  const [bio, setBio] = useState(user?.bio || 'EcoVision AI Lead Administrator managing circular economy telemetry, company verification compliance, and YOLO vision models.')
  const [isSaving, setIsSaving] = useState(false)

  // Password Change
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isChangingPass, setIsChangingPass] = useState(false)

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const formData = new FormData()
    formData.append('file', file)

    try {
      const res = await api.post('/user/avatar', formData)
      setUser(res.data)
      toast.success('Admin Profile photo updated!')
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
      toast.success('Admin profile saved successfully!')
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to update profile')
    } finally {
      setIsSaving(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match!')
      return
    }
    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters long')
      return
    }

    setIsChangingPass(true)
    try {
      await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      })
      toast.success('Admin password updated successfully!')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to change password')
    } finally {
      setIsChangingPass(false)
    }
  }

  return (
    <div className="pb-16 px-4 sm:px-6 lg:px-8 max-w-[1300px] mx-auto space-y-8 animate-fade-in font-poppins">
      
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-[28px] bg-slate-900/80 border border-white/[0.08] backdrop-blur-[24px] flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-[0_20px_60px_rgba(0,0,0,0.4)]">
        <div className="flex items-center gap-5">
          <div className="relative group">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-500 to-cyan-500 p-0.5 shadow-lg shadow-emerald-500/20">
              <div className="w-full h-full rounded-2xl bg-slate-950 flex items-center justify-center overflow-hidden">
                {user?.avatar_url ? (
                  <img src={user.avatar_url} alt="Admin Avatar" className="w-full h-full object-cover" />
                ) : (
                  <ShieldCheck className="w-10 h-10 text-emerald-400" />
                )}
              </div>
            </div>
            <label className="absolute bottom-0 right-0 p-1.5 rounded-lg bg-emerald-500 text-slate-950 cursor-pointer hover:scale-110 transition-all shadow-md">
              <Camera className="w-3.5 h-3.5" />
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
            </label>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold text-white">{user?.full_name || 'System Super Admin'}</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold tracking-wide uppercase">
                Super Admin
              </span>
            </div>
            <p className="text-xs text-slate-400 flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-slate-500" /> {user?.email}
            </p>
            <div className="flex items-center gap-4 text-[11px] text-slate-400 pt-1">
              <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-emerald-400" /> {user?.city || 'Ahmedabad'}, {user?.country || 'India'}</span>
              <span className="flex items-center gap-1"><ShieldCheck className="w-3 h-3 text-cyan-400" /> Master Security Clearance</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="px-4 py-2 rounded-2xl bg-white/5 border border-white/10 text-xs font-semibold text-slate-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Account Active & Root Verified</span>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-3 border-b border-white/10 pb-4">
        {[
          { id: 'profile', label: 'Admin Profile Information', icon: UserIcon },
          { id: 'security', label: 'Master Password & Security', icon: Key },
          { id: 'privileges', label: 'System Authorities & Audit', icon: ShieldCheck },
        ].map((tab) => {
          const Icon = tab.icon
          const isSelected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-5 py-2.5 rounded-2xl text-xs font-semibold transition-all flex items-center gap-2 ${
                isSelected
                  ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-white shadow-lg shadow-emerald-500/20'
                  : 'bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Tab 1: Admin Profile Details Form */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="glass-panel p-8 rounded-3xl border border-white/10 space-y-6">
          <h2 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-4">
            <UserIcon className="w-5 h-5 text-emerald-400" /> Edit Admin Profile Details
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Admin Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Contact Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Headquarters City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-300 mb-2">Admin Bio / Responsibility Overview</label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-white/10">
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-500 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20 hover:opacity-95 transition-all disabled:opacity-50"
            >
              {isSaving ? 'Saving Changes...' : 'Save Admin Profile'}
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Security & Password */}
      {activeTab === 'security' && (
        <form onSubmit={handleChangePassword} className="glass-panel p-8 rounded-3xl border border-white/10 space-y-6">
          <h2 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-4">
            <Key className="w-5 h-5 text-cyan-400" /> Master Admin Password & Security Controls
          </h2>

          <div className="space-y-4 max-w-md">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Current Admin Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">New Admin Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                required
              />
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex justify-end">
            <button
              type="submit"
              disabled={isChangingPass}
              className="px-6 py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all disabled:opacity-50"
            >
              {isChangingPass ? 'Updating Password...' : 'Update Admin Password'}
            </button>
          </div>
        </form>
      )}

      {/* Tab 3: System Privileges */}
      {activeTab === 'privileges' && (
        <div className="glass-panel p-8 rounded-3xl border border-white/10 space-y-6">
          <h2 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-4">
            <ShieldCheck className="w-5 h-5 text-purple-400" /> Admin Root Authorities & System Privileges
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
              <Building2 className="w-6 h-6 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">Company Audit Authority</h3>
              <p className="text-xs text-slate-400">Full rights to approve, reject, or suspend Indian recycling company compliance applicants.</p>
            </div>

            <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
              <Cpu className="w-6 h-6 text-cyan-400" />
              <h3 className="text-sm font-bold text-white">YOLO AI Vision Control</h3>
              <p className="text-xs text-slate-400">Ability to trigger fine-tuning, inspect inferences, and adjust detection threshold parameters.</p>
            </div>

            <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
              <Database className="w-6 h-6 text-purple-400" />
              <h3 className="text-sm font-bold text-white">Platform Telemetry Access</h3>
              <p className="text-xs text-slate-400">Unrestricted read/write access to user directories, marketplace orders, and analytics logs.</p>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
