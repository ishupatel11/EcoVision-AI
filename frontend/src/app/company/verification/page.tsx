'use client'

import React, { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { 
  ShieldCheck, 
  FileCheck, 
  AlertTriangle, 
  XCircle, 
  FileQuestion, 
  CheckCircle2, 
  Upload, 
  ExternalLink, 
  Building2, 
  FileText, 
  Send,
  Clock,
  Sparkles
} from 'lucide-react'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import { authApi } from '@/lib/api/auth'
import { useAuthStore } from '@/store/authStore'
import toast from 'react-hot-toast'

export default function CompanyVerificationPage() {
  return (
    <ProtectedRoute allowedRoles={['company', 'admin']}>
      <VerificationContent />
    </ProtectedRoute>
  )
}

function VerificationContent() {
  const queryClient = useQueryClient()
  const { user: localUser, setUser } = useAuthStore()

  // Fetch real-time fresh profile data from backend
  const { data: user, isLoading } = useQuery({
    queryKey: ['current-user-me'],
    queryFn: async () => {
      const freshUser = await authApi.getMe()
      setUser(freshUser)
      return freshUser
    },
    initialData: localUser || undefined,
    refetchInterval: 5000, // Refetch every 5 seconds for live status sync!
  })

  const [companyName, setCompanyName] = useState(user?.company_name || '')
  const [gstNumber, setGstNumber] = useState(user?.gst_number || '')
  const [businessType, setBusinessType] = useState(user?.business_type || 'Plastic Recycling Manufacturer')
  const [licenseUrl, setLicenseUrl] = useState(user?.business_license_url || '')
  const [pollutionUrl, setPollutionUrl] = useState(user?.pollution_certificate_url || '')
  const [submitting, setSubmitting] = useState(false)

  const status = user?.verification_status || 'approved'
  const suspensionReason = user?.suspension_reason || 'Compliance document audit required by Super Admin.'
  const rejectionReason = user?.rejection_reason || 'GST registration or legal license documents failed compliance audit.'
  const adminNotes = user?.verification_notes || 'Please upload updated State Pollution Control Board Certificate.'

  const handleSubmitDocs = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const res = await authApi.updateCompanyDocs({
        company_name: companyName,
        gst_number: gstNumber,
        business_type: businessType,
        business_license_url: licenseUrl,
        pollution_certificate_url: pollutionUrl,
      })

      toast.success(res.message || 'Verification documents submitted successfully!')
      if (res?.user) {
        setUser(res.user)
      }
      await queryClient.invalidateQueries({ queryKey: ['current-user-me'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-companies'] })
      await queryClient.invalidateQueries({ queryKey: ['notifications'] })
    } catch {
      toast.error('Failed to submit documents. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-poppins pb-12">
      
      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-950 to-emerald-950/60 border border-emerald-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xl">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" /> Enterprise Legal Compliance
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Document Verification</h1>
          <p className="text-xs text-slate-400">View real-time compliance status, audit details, and re-submit legal documents to Super Admin.</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-4 py-2 rounded-2xl bg-white/5 border border-white/10 text-right">
            <p className="text-[10px] text-slate-400 uppercase font-mono">Current Audit Status</p>
            <p className={`text-sm font-extrabold capitalize ${
              status === 'approved' ? 'text-emerald-400' :
              status === 'suspended' ? 'text-red-400 animate-pulse' :
              status === 'rejected' ? 'text-red-400' : 'text-amber-400'
            }`}>
              {status.replace('_', ' ')}
            </p>
          </div>
        </div>
      </div>

      {/* Main Verification Message & Status Alert Banner */}
      {status === 'suspended' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-red-950/90 via-slate-900 to-red-950/90 border-2 border-red-500/60 shadow-[0_0_50px_rgba(239,68,68,0.3)] animate-fade-in space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-red-500/20 text-red-400 border border-red-500/40 flex items-center justify-center shrink-0 shadow-lg mt-1">
              <AlertTriangle className="w-6 h-6 animate-bounce text-red-400" />
            </div>
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">⚠️ COMPANY ACCOUNT SUSPENDED BY SUPER ADMIN</h2>
                <span className="px-3 py-1 rounded-full bg-red-500/20 border border-red-500/50 text-red-400 text-xs font-mono font-extrabold uppercase">
                  STATUS: SUSPENDED
                </span>
              </div>
              
              {/* Prominent Suspension Reason Message Box */}
              <div className="p-4 rounded-2xl bg-red-950/80 border border-red-500/40 text-xs text-red-100 leading-relaxed font-mono">
                <span className="font-bold text-red-300 uppercase block mb-1">Official Suspension Message / Reason:</span>
                <p className="text-sm font-bold text-white italic">"{suspensionReason}"</p>
              </div>

              <p className="text-xs text-slate-300">
                Your enterprise marketplace listings and incoming waste request matching are temporarily restricted. Please re-upload updated compliance documents below to request reactivation from Super Admin.
              </p>
            </div>
          </div>
        </div>
      )}

      {status === 'rejected' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-red-950/80 via-slate-900 to-red-950/80 border border-red-500/50 shadow-2xl animate-fade-in space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-red-500/20 text-red-400 border border-red-500/40 flex items-center justify-center shrink-0 shadow-lg mt-1">
              <XCircle className="w-6 h-6 text-red-400" />
            </div>
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">❌ VERIFICATION REJECTED BY SUPER ADMIN</h2>
                <span className="px-3 py-1 rounded-full bg-red-500/20 border border-red-500/50 text-red-400 text-xs font-mono font-extrabold uppercase">
                  STATUS: REJECTED
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-red-950/70 border border-red-500/40 text-xs text-red-100 font-mono">
                <span className="font-bold text-red-300 uppercase block mb-1">Rejection Reason:</span>
                <p className="text-sm font-bold text-white italic">"{rejectionReason}"</p>
              </div>

              <p className="text-xs text-slate-300">
                Your submitted GST or License documents failed the compliance audit. Please correct the details below and re-submit.
              </p>
            </div>
          </div>
        </div>
      )}

      {status === 'documents_requested' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-amber-950/80 via-slate-900 to-amber-950/80 border border-amber-500/50 shadow-2xl animate-fade-in space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center shrink-0 shadow-lg mt-1">
              <FileQuestion className="w-6 h-6 text-amber-400" />
            </div>
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">📋 ADDITIONAL DOCUMENTS REQUESTED</h2>
                <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/50 text-amber-400 text-xs font-mono font-extrabold uppercase">
                  ACTION REQUIRED
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-amber-950/70 border border-amber-500/40 text-xs text-amber-100 font-mono">
                <span className="font-bold text-amber-300 uppercase block mb-1">Admin Audit Notes:</span>
                <p className="text-sm font-bold text-white italic">"{adminNotes}"</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {status === 'approved' && (
        <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-950/60 via-slate-900 to-teal-950/60 border border-emerald-500/40 shadow-xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              VERIFIED RECYCLING ENTERPRISE <Sparkles className="w-4 h-4 text-emerald-400" />
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              All compliance documents verified by Super Admin ({(user as any)?.verified_by || 'Super Admin'}). Full marketplace trading & waste request privileges active.
            </p>
          </div>
        </div>
      )}

      {status === 'pending_verification' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-cyan-950/90 via-slate-900 to-cyan-950/90 border-2 border-cyan-500/60 shadow-[0_0_50px_rgba(6,182,212,0.25)] animate-fade-in space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 flex items-center justify-center shrink-0 shadow-lg mt-1">
              <Clock className="w-6 h-6 animate-spin text-cyan-400" />
            </div>
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">⏳ UPDATED COMPLIANCE DOCUMENTS SUBMITTED FOR RE-AUDIT</h2>
                <span className="px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-500/50 text-cyan-400 text-xs font-mono font-extrabold uppercase">
                  STATUS: PENDING SUPER ADMIN AUDIT
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-cyan-950/80 border border-cyan-500/40 text-xs text-cyan-100 font-mono">
                <span className="font-bold text-cyan-300 uppercase block mb-1">Audit Status Note:</span>
                <p className="text-sm font-bold text-white italic">"{user?.verification_notes || 'Updated compliance documents submitted by enterprise. Pending Super Admin audit.'}"</p>
              </div>

              <p className="text-xs text-slate-300">
                Super Admin has been notified in real-time. Your updated GST registration and business license certificates are currently under active compliance audit. Once approved, your full marketplace privileges will automatically activate.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Uploaded Documents Grid Preview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Card 1: GST */}
        <div className="p-5 rounded-3xl bg-slate-900/80 border border-white/10 space-y-3 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400 uppercase">Document #1</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              GST Certificate
            </span>
          </div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-400" /> GST Registration
          </h3>
          <p className="text-xs font-mono text-emerald-300 bg-slate-950 p-2.5 rounded-xl border border-white/5">
            {user?.gst_number || '24AAACS1234F1Z5'}
          </p>
        </div>

        {/* Card 2: Factory License */}
        <div className="p-5 rounded-3xl bg-slate-900/80 border border-white/10 space-y-3 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400 uppercase">Document #2</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
              Business License
            </span>
          </div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-cyan-400" /> Factory Registration
          </h3>
          <a
            href={user?.business_license_url || '#'}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:underline font-bold bg-slate-950 p-2.5 rounded-xl border border-white/5 w-full justify-between"
          >
            <span>View License Certificate</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Card 3: Pollution Certificate */}
        <div className="p-5 rounded-3xl bg-slate-900/80 border border-white/10 space-y-3 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400 uppercase">Document #3</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-teal-500/10 text-teal-400 border border-teal-500/30">
              SPCB Clearance
            </span>
          </div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-teal-400" /> Pollution Clearance
          </h3>
          <a
            href={user?.pollution_certificate_url || '#'}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-teal-400 hover:underline font-bold bg-slate-950 p-2.5 rounded-xl border border-white/5 w-full justify-between"
          >
            <span>View SPCB Certificate</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

      </div>

      {/* Bottom Status / Form Section */}
      {status === 'approved' ? (
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-emerald-950/70 via-slate-900 to-teal-950/70 border border-emerald-500/40 space-y-3 shadow-2xl text-center font-poppins animate-fade-in">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto shadow-lg">
            <CheckCircle2 className="w-7 h-7 text-emerald-400" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-white flex items-center justify-center gap-2">
              VERIFIED & COMPLIANT RECYCLING ENTERPRISE <Sparkles className="w-4 h-4 text-emerald-400" />
            </h3>
            <p className="text-xs text-emerald-400 font-mono font-bold">Status: Officially Verified by Super Admin</p>
            <p className="text-xs text-slate-400 max-w-xl mx-auto mt-2 leading-relaxed">
              Your GST registration and factory license documents are fully verified and active. No document re-submission is required. Full marketplace trading and waste pickup privileges are enabled.
            </p>
          </div>
        </div>
      ) : status === 'pending_verification' ? (
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-cyan-950/80 via-slate-900 to-slate-950 border border-cyan-500/40 space-y-4 shadow-2xl text-center font-poppins animate-fade-in">
          <div className="w-14 h-14 rounded-2xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 flex items-center justify-center mx-auto shadow-lg">
            <Clock className="w-7 h-7 animate-spin text-cyan-400" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-white">UNDER AUDIT PROCESS</h3>
            <p className="text-xs text-cyan-300 font-mono font-bold">Status: Pending Compliance Review by Super Admin</p>
            <p className="text-xs text-slate-400 max-w-xl mx-auto mt-2 leading-relaxed">
              Your updated compliance documents have been submitted to Super Admin. The form is locked while the audit is under process. You will receive an immediate notification once the audit completes.
            </p>
          </div>
        </div>
      ) : (
        <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/90 border border-white/10 space-y-6 shadow-2xl">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Upload className="w-5 h-5 text-emerald-400" /> Re-submit Verification Documents
            </h2>
            <p className="text-xs text-slate-400">Update your company details and legal certificate URLs to request Super Admin compliance re-audit.</p>
          </div>

          <form onSubmit={handleSubmitDocs} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Company / Enterprise Name</label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. EcoRecycle Solutions Pvt Ltd"
                  className="w-full bg-slate-950 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none transition-all"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">GST Registration Number</label>
                <input
                  type="text"
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value)}
                  placeholder="e.g. 24AAACS1234F1Z5"
                  className="w-full bg-slate-950 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none font-mono transition-all"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Business License Document URL</label>
                <input
                  type="url"
                  value={licenseUrl}
                  onChange={(e) => setLicenseUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/photo-..."
                  className="w-full bg-slate-950 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none transition-all"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Pollution Certificate Document URL</label>
                <input
                  type="url"
                  value={pollutionUrl}
                  onChange={(e) => setPollutionUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/photo-..."
                  className="w-full bg-slate-950 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none transition-all"
                  required
                />
              </div>

            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold text-xs hover:scale-105 active:scale-95 transition-all disabled:opacity-50 shadow-lg flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Clock className="w-4 h-4 animate-spin" /> Submitting for Audit...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" /> Submit Updated Compliance Documents
                </>
              )}
            </button>
          </form>
        </div>
      )}

    </div>
  )
}
