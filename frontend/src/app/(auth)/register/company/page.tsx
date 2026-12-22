'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { 
  Building2, 
  ShieldCheck, 
  FileText, 
  MapPin, 
  CheckCircle2, 
  Upload, 
  Sparkles, 
  ArrowRight, 
  Lock, 
  Mail, 
  Phone, 
  User, 
  Globe,
  CreditCard
} from 'lucide-react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import api, { extractErrorMessage } from '@/lib/api'

const ALL_WASTE_CATEGORIES = [
  'Plastic', 'Paper', 'Cardboard', 'Glass', 'Metal', 'Aluminium', 'Steel', 'Rubber', 
  'Wood', 'Food Waste', 'Organic Waste', 'Battery', 'E-Waste', 'Textile', 'Medical Waste', 
  'Tyres', 'Bottle Caps', 'Tetrapack', 'Electronic Components', 'General Waste'
]

export default function CompanyRegistrationPage() {
  const router = useRouter()
  const [submitting, setSubmitting] = useState(false)
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['Plastic', 'Paper', 'Cardboard', 'Metal'])

  const [form, setForm] = useState({
    company_name: '',
    gst_number: '',
    registration_number: '',
    owner_name: '',
    email: '',
    phone: '',
    address: '',
    state: 'Gujarat',
    city: '',
    pincode: '',
    company_logo: '',
    website: '',
    monthly_capacity_ton: 50,
    required_quantity_ton: 25,
    pickup_radius_km: 25,
    business_license_url: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&auto=format&fit=crop&q=80',
    pollution_certificate_url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=600&auto=format&fit=crop&q=80',
    bank_account: '',
    bank_ifsc: '',
    description: '',
    password: '',
    confirm_password: '',
  })

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) => 
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.password !== form.confirm_password) {
      toast.error('Passwords do not match')
      return
    }

    setSubmitting(true)
    try {
      const cleanUsername = (form.company_name || form.email.split('@')[0])
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '_')
        .slice(0, 30)

      const payload = {
        company_name: form.company_name,
        email: form.email,
        username: cleanUsername.length >= 3 ? cleanUsername : `comp_${Date.now()}`,
        password: form.password,
        phone: form.phone,
        city: form.city,
        state: form.state,
        country: 'India',
        full_name: form.owner_name,
        owner_name: form.owner_name,
        gst_number: form.gst_number,
        registration_number: form.registration_number,
        business_license_url: form.business_license_url,
        pollution_certificate_url: form.pollution_certificate_url,
        address: form.address,
        role: 'company',
        business_type: selectedCategories.join(', '),
      }

      await api.post('/auth/register', payload)
      toast.success('Company registration submitted! Pending super admin verification approval.', { duration: 5000 })
      router.push('/login?role=company')
    } catch (err: any) {
      if (!err?._toastShown) {
        const errorMsg = extractErrorMessage(err, 'Company registration failed. Email, GST number, or company name may already exist.')
        toast.error(errorMsg)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#070C14] text-[#F8FAFC] flex items-center justify-center px-4 py-12 relative overflow-hidden font-poppins">
      
      {/* Background Ambient Glow */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-[#22C55E]/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-3xl bg-[#0F172A]/90 backdrop-blur-2xl border border-white/10 rounded-[32px] p-8 sm:p-10 shadow-[0_20px_60px_rgba(0,0,0,0.6)] space-y-8 relative z-10"
      >
        {/* Top Header */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-[24px] bg-gradient-to-tr from-cyan-500 to-emerald-400 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(6,182,212,0.4)] group hover:scale-105 transition-transform duration-300">
            <Building2 className="w-8 h-8 text-slate-950 font-bold" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Register Recycling Company</h1>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Join EcoVision AI's verified network to buy recyclable waste directly from citizens and businesses.
          </p>
        </div>

        {/* Main Form */}
        <form onSubmit={handleSubmit} className="space-y-6 text-left">

          {/* SECTION 1: LEGAL PROFILE */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-2 border-b border-white/10 pb-2">
              <Building2 className="w-4 h-4" /> 1. Business Legal Profile
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Company Registered Name *</label>
                <input
                  type="text"
                  required
                  placeholder="Enter your company name"
                  value={form.company_name}
                  onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400/60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">GST Number *</label>
                <input
                  type="text"
                  required
                  placeholder="Enter GST number"
                  value={form.gst_number}
                  onChange={(e) => setForm({ ...form, gst_number: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400/60 font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Business Registration Number</label>
                <input
                  type="text"
                  placeholder="Enter your registration number"
                  value={form.registration_number}
                  onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400/60 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Owner / Authorized Representative Name *</label>
                <input
                  type="text"
                  required
                  placeholder="Enter owner or representative name"
                  value={form.owner_name}
                  onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400/60"
                />
              </div>
            </div>
          </div>

          {/* SECTION 2: CONTACT & LOCATION */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-2 border-b border-white/10 pb-2">
              <MapPin className="w-4 h-4" /> 2. Contact & Facility Location
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Official Email *</label>
                <input
                  type="email"
                  required
                  placeholder="Enter official email address"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400/60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  placeholder="Enter mobile or phone number"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400/60 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">State *</label>
                <select
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400/60"
                >
                  <option value="Gujarat">Gujarat</option>
                  <option value="Maharashtra">Maharashtra</option>
                  <option value="Karnataka">Karnataka</option>
                  <option value="Delhi">Delhi</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">City *</label>
                <input
                  type="text"
                  required
                  placeholder="Enter your city"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400/60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Address</label>
                <input
                  type="text"
                  placeholder="Enter your business address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400/60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">PIN Code</label>
                <input
                  type="text"
                  placeholder="Enter PIN code"
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400/60 font-mono"
                />
              </div>
            </div>
          </div>

          {/* SECTION 3: ACCEPTED WASTE CATEGORIES */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-2 border-b border-white/10 pb-2">
              <Sparkles className="w-4 h-4" /> 3. Accepted Waste Categories & Capabilities
            </h3>

            <div className="flex flex-wrap gap-2 pt-1">
              {ALL_WASTE_CATEGORIES.map((cat) => {
                const isSelected = selectedCategories.includes(cat)
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-cyan-500 text-slate-950 font-bold shadow-md'
                        : 'bg-white/5 hover:bg-white/10 text-slate-400 border border-white/10'
                    }`}
                  >
                    {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>{cat}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* SECTION 4: SECURITY & PASSWORD */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-2 border-b border-white/10 pb-2">
              <Lock className="w-4 h-4" /> 4. Portal Account Credentials
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Password *</label>
                <input
                  type="password"
                  required
                  placeholder="Create a strong password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400/60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Confirm Password *</label>
                <input
                  type="password"
                  required
                  placeholder="Confirm your password"
                  value={form.confirm_password}
                  onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400/60"
                />
              </div>
            </div>
          </div>

          {/* SUBMIT BUTTON */}
          <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-[11px] text-slate-400">
              By registering, you agree that your company details will remain <span className="text-amber-400 font-bold">Pending Verification</span> until Super Admin reviews compliance documents.
            </p>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-extrabold text-xs shadow-lg hover:scale-105 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>Submit Company Registration</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

        </form>
      </motion.div>
    </div>
  )
}
