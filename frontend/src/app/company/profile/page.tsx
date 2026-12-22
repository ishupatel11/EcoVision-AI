'use client'

import React, { useState, useEffect } from 'react'
import { useAuthStore } from '@/store/authStore'
import {
  Building2, User, Mail, Phone, MapPin, Clock, Package,
  Edit3, Save, X, ShieldCheck, Star, Camera
} from 'lucide-react'
import toast from 'react-hot-toast'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import api from '@/lib/api'

const ACCEPTED_WASTE_TYPES = [
  'PET Plastic Bottles', 'HDPE Containers', 'LDPE Film',
  'Mixed Plastic (PP/PS)', 'E-Waste', 'Cardboard & Paper',
  'Glass Bottles', 'Metal Scrap',
]

export default function CompanyProfilePage() {
  return (
    <ProtectedRoute allowedRoles={['company', 'admin']}>
      <ProfileContent />
    </ProtectedRoute>
  )
}

function ProfileContent() {
  const { user, setUser } = useAuthStore()
  const [editing, setEditing] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [form, setForm] = useState({
    companyName: user?.company_name || user?.full_name || '',
    ownerName: user?.full_name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: [user?.address, user?.city, user?.state].filter(Boolean).join(', ') || user?.city || '',
    workingHours: 'Mon–Sat, 8:00 AM – 6:00 PM',
    gstNumber: user?.gst_number || '',
    website: user?.website || '',
    acceptedWaste: user?.accepted_categories || ['PET Plastic Bottles', 'HDPE Containers', 'LDPE Film', 'Mixed Plastic (PP/PS)'],
  })

  useEffect(() => {
    if (user) {
      setForm(prev => ({
        ...prev,
        companyName: user.company_name || user.full_name || prev.companyName,
        ownerName: user.full_name || prev.ownerName,
        email: user.email || prev.email,
        phone: user.phone || prev.phone,
        address: [user.address, user.city, user.state].filter(Boolean).join(', ') || prev.address,
        gstNumber: user.gst_number || prev.gstNumber,
        website: user.website || prev.website,
        acceptedWaste: user.accepted_categories && user.accepted_categories.length > 0
          ? user.accepted_categories
          : prev.acceptedWaste
      }))
    }
  }, [user])

  const toggleWaste = (type: string) => {
    setForm(prev => ({
      ...prev,
      acceptedWaste: prev.acceptedWaste.includes(type)
        ? prev.acceptedWaste.filter((w: string) => w !== type)
        : [...prev.acceptedWaste, type],
    }))
  }

  const handleSave = async () => {
    setIsSubmitting(true)
    try {
      const payload = {
        company_name: form.companyName,
        full_name: form.ownerName,
        phone: form.phone,
        address: form.address,
        gst_number: form.gstNumber,
        website: form.website,
        accepted_categories: form.acceptedWaste,
      }
      const res = await api.put('/auth/me', payload)
      setUser(res.data)
      toast.success('Company profile updated successfully!')
      setEditing(false)
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to update company profile')
    } finally {
      setIsSubmitting(false)
    }
  }

  const initials = (form.companyName || 'Company').split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase()

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in font-poppins">

      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-950 to-cyan-950/60 border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xl">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold">
            <Building2 className="w-3.5 h-3.5" /> Company Profile
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Company Profile</h1>
          <p className="text-xs text-slate-400">Manage your company identity, contact information, and accepted waste types.</p>
        </div>
        {!editing ? (
          <button
            onClick={() => setEditing(true)}
            className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-bold text-xs shadow-lg hover:scale-105 transition-all flex items-center gap-2 shrink-0"
          >
            <Edit3 className="w-4 h-4" /> Edit Profile
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleSave}
              disabled={isSubmitting}
              className="px-5 py-3 rounded-2xl bg-emerald-500 text-slate-950 font-bold text-xs hover:scale-105 transition-all flex items-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> {isSubmitting ? 'Saving...' : 'Save'}
            </button>
            <button
              onClick={() => setEditing(false)}
              disabled={isSubmitting}
              className="px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-slate-400 text-xs hover:text-white transition-all flex items-center gap-2"
            >
              <X className="w-4 h-4" /> Cancel
            </button>
          </div>
        )}
      </div>

      {/* Company Logo + Name Banner */}
      <div className="glass-panel border border-white/10 rounded-3xl p-6 shadow-xl">
        <div className="flex items-center gap-6">
          <div className="relative group">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-cyan-500 to-teal-500 text-slate-950 font-extrabold text-2xl flex items-center justify-center shadow-xl shadow-cyan-500/20">
              {initials}
            </div>
          </div>
          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-extrabold text-white">{form.companyName || 'Registered Recycling Company'}</h2>
              <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                user?.verification_status === 'approved'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
              }`}>
                <ShieldCheck className="w-3 h-3" /> {user?.verification_status === 'approved' ? 'Verified Partner' : 'Verification Pending'}
              </div>
            </div>
            <p className="text-xs text-slate-400">{form.email}</p>
          </div>
        </div>
      </div>

      {/* Info Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

        {/* Basic Info */}
        <div className="glass-panel border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2"><Building2 className="w-4 h-4 text-cyan-400" /> Basic Information</h3>
          {[
            { label: 'Company Name', key: 'companyName', icon: Building2, iconColor: 'text-cyan-400' },
            { label: 'Owner Name', key: 'ownerName', icon: User, iconColor: 'text-purple-400' },
            { label: 'Email Address', key: 'email', icon: Mail, iconColor: 'text-emerald-400', readOnly: true },
            { label: 'Phone Number', key: 'phone', icon: Phone, iconColor: 'text-teal-400' },
            { label: 'GST Number', key: 'gstNumber', icon: ShieldCheck, iconColor: 'text-amber-400' },
            { label: 'Website', key: 'website', icon: Building2, iconColor: 'text-blue-400' },
          ].map(({ label, key, icon: Icon, iconColor, readOnly }) => (
            <div key={key} className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-500 uppercase flex items-center gap-1.5">
                <Icon className={`w-3 h-3 ${iconColor}`} /> {label}
              </label>
              {editing && !readOnly ? (
                <input
                  type="text"
                  value={(form as any)[key]}
                  onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))}
                  className="w-full bg-white/[0.04] border border-white/10 focus:border-cyan-500 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none transition-all"
                />
              ) : (
                <p className="text-xs text-white font-semibold">{(form as any)[key] || 'Not specified'}</p>
              )}
            </div>
          ))}
        </div>

        {/* Address + Hours + Waste Types */}
        <div className="space-y-5">
          <div className="glass-panel border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2"><MapPin className="w-4 h-4 text-red-400" /> Location & Hours</h3>
            {[
              { label: 'Company Address', key: 'address', icon: MapPin, iconColor: 'text-red-400' },
              { label: 'Working Hours', key: 'workingHours', icon: Clock, iconColor: 'text-amber-400' },
            ].map(({ label, key, icon: Icon, iconColor }) => (
              <div key={key} className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-500 uppercase flex items-center gap-1.5">
                  <Icon className={`w-3 h-3 ${iconColor}`} /> {label}
                </label>
                {editing ? (
                  <input
                    type="text"
                    value={(form as any)[key]}
                    onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))}
                    className="w-full bg-white/[0.04] border border-white/10 focus:border-cyan-500 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none transition-all"
                  />
                ) : (
                  <p className="text-xs text-white font-semibold leading-relaxed">{(form as any)[key] || 'Not specified'}</p>
                )}
              </div>
            ))}
          </div>

          <div className="glass-panel border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2"><Package className="w-4 h-4 text-purple-400" /> Accepted Waste Types</h3>
            <div className="flex flex-wrap gap-2">
              {ACCEPTED_WASTE_TYPES.map(type => {
                const isSelected = form.acceptedWaste.includes(type)
                return (
                  <button
                    key={type}
                    disabled={!editing}
                    onClick={() => editing && toggleWaste(type)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-all ${
                      isSelected
                        ? 'bg-cyan-500/15 text-cyan-400 border-cyan-500/40'
                        : 'bg-white/[0.03] text-slate-500 border-white/10'
                    } ${editing ? 'cursor-pointer hover:scale-105' : 'cursor-default'}`}
                  >
                    {type}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
